import { StrudelMirror, codemirrorSettings } from '@strudel/codemirror';
import { evalScope, silence, stack } from '@strudel/core';
import { installOneBasedCounting, metronome, soundIndexToZeroBased } from './strudel-ext.js';
import * as core from '@strudel/core';
import * as codemirror from '@strudel/codemirror';
import * as draw from '@strudel/draw';
import * as mini from '@strudel/mini';
import * as tonal from '@strudel/tonal';
import * as webaudio from '@strudel/webaudio';
import { getDrawContext } from '@strudel/draw';
import { transpiler } from '@strudel/transpiler';
import {
  getAudioContext,
  initAudioOnFirstClick,
  registerSynthSounds,
  aliasBank,
  registerZZFXSounds,
  samples,
  webaudioOutput,
} from '@strudel/webaudio';

import './widget-fix.js';
import { projects, groups } from './projects.js';
import { sampleMap } from './samples.js';
import { applyEditorTheme } from './editor-theme.js';
import { RhythmViz } from './viz.js';
import { SynthViz } from './synth-viz.js';

// ------------------------------------------------------------------ helpers
const $ = (sel) => document.querySelector(sel);
const store = {
  get(k, fallback = null) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? fallback : v;
    } catch {
      return fallback;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch {}
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
const enc = (s) => btoa(unescape(encodeURIComponent(s)));
const dec = (s) => decodeURIComponent(escape(atob(s)));

const statusEl = $('#status');
function setStatus(msg, kind = '') {
  statusEl.textContent = msg || '';
  statusEl.className = `status ${kind}`;
}

// ------------------------------------------------------------------ sons
// Os samples da pasta samples/ vêm de src/samples.js (URLs já resolvidas pelo Vite).
const DS = 'https://raw.githubusercontent.com/felixroos/dough-samples/main';
const UZU = 'https://raw.githubusercontent.com/tidalcycles/uzu-drumkit/main';
const TS = 'https://raw.githubusercontent.com/todepond/samples/main';

async function prebake() {
  const modules = evalScope(core, draw, mini, tonal, webaudio, codemirror);
  await Promise.all([
    // contagem a partir de 1 em .beat()/.slice() (precisa vir depois de carregar o core)
    modules.then(installOneBasedCounting),
    registerSynthSounds(),
    registerZZFXSounds(),
    samples(sampleMap, ''),
    // bancos padrão do Strudel (bd, sd, hh, RolandTR808...) — só o índice, os
    // arquivos são baixados quando usados
    samples(`${DS}/tidal-drum-machines.json`).catch(() => {}),
    samples(`${DS}/Dirt-Samples.json`).catch(() => {}),
    samples(`${UZU}/strudel.json`).catch(() => {}), // sbd, ... (igual ao strudel.cc)
  ]);
  // apelidos de bancos de bateria: bank("9000"), bank("808")... (igual ao strudel.cc)
  await Promise.resolve(aliasBank(`${TS}/tidal-drum-machines-alias.json`)).catch(() => {});
}

// ------------------------------------------------------------------ projeto
function findProject(id) {
  return projects.find((p) => p.id === id) || projects[0];
}
function savedCodeKey(id) {
  // v2: contagem a partir de 1 (códigos salvos na contagem antiga são ignorados)
  return `cb:v2:code:${id}`;
}

function readHash() {
  const h = new URLSearchParams(window.location.hash.slice(1));
  let code = null;
  try {
    code = h.get('c') ? dec(h.get('c')) : null;
  } catch {}
  return { project: h.get('p'), code };
}

const fromHash = readHash();
let currentId = findProject(fromHash.project || store.get('cb:project', 'vazio')).id;
if (fromHash.code) store.set(savedCodeKey(currentId), fromHash.code);
if (fromHash.code || fromHash.project) history.replaceState(null, '', window.location.pathname);

function initialCodeFor(id) {
  return store.get(savedCodeKey(id)) ?? findProject(id).code;
}

// ------------------------------------------------------------------ viz + editor
const viz = new RhythmViz($('#viz'));
const synthViz = new SynthViz($('#synth'), { loadPeaks: (v) => viz.loadPeaks(v) });

// modo da visualização: 'rhythm' (grade) ou 'synth' (osciloscópio/camadas)
let vizMode = 'rhythm';
function setVizMode(mode) {
  vizMode = mode;
  $('#viz').classList.toggle('mode-synth', mode === 'synth');
  document.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
}
const defaultModeFor = (id) => (findProject(id).group === 'experimental' ? 'synth' : 'rhythm');
initAudioOnFirstClick();
const THEME = applyEditorTheme(); // registra o tema creme/amarelo antes de criar o editor

let running = false;

// metrônomo: somado ao padrão do aluno na hora de tocar; liga/desliga sem reavaliar
let userPattern = null;
let metroOn = store.get('cb:metro', '0') === '1';
function applyMetronome() {
  if (!userPattern) return;
  // s("kick:1") = 1º arquivo: converte para o índice 0 que o motor de áudio usa
  const playable = soundIndexToZeroBased(userPattern);
  editor.repl.scheduler.setPattern(metroOn ? stack(playable, metronome) : playable);
}
function setMetronome(on) {
  metroOn = on;
  store.set('cb:metro', on ? '1' : '0');
  const btn = $('#btn-metro');
  btn.classList.toggle('is-on', on);
  btn.setAttribute('aria-pressed', String(on));
  applyMetronome();
}
const editor = new StrudelMirror({
  defaultOutput: webaudioOutput,
  getTime: () => getAudioContext().currentTime,
  transpiler,
  root: $('#editor'),
  initialCode: initialCodeFor(currentId),
  pattern: silence,
  drawTime: [-2, 2],
  drawContext: getDrawContext(),
  prebake,
  solo: true,
  afterEval: ({ pattern }) => {
    userPattern = pattern;
    applyMetronome();
    viz.setPattern(pattern);
    synthViz.setPattern(pattern);
    viz.setCps(editor.repl.scheduler.cps);
    if (!running) viz.frame(0, editor.repl.scheduler.cps);
  },
  onToggle: (started) => {
    running = started;
    viz.setRunning(started);
    synthViz.setRunning(started);
    $('#btn-play').classList.toggle('is-playing', started);
  },
  onUpdateState: (state) => {
    const err = state.evalError || state.schedulerError;
    if (err) setStatus(`⚠ ${err.message || err}`, 'error');
    else if (state.pending) setStatus('avaliando…');
    else if (state.started) setStatus(state.isDirty ? 'código alterado — Ctrl+Enter para atualizar' : 'tocando', state.isDirty ? 'dirty' : 'ok');
    else setStatus('parado — aperte ▶ Tocar ou Ctrl+Enter');
  },
});

window.__cb = { editor, viz }; // para depuração no console

// fonte e tema
const FONT_KEY = 'cb:font';
let fontSize = Number(store.get(FONT_KEY, 18)) || 18;
editor.updateSettings({
  ...codemirrorSettings.get(),
  fontSize,
  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
  theme: THEME,
});

function changeFont(d) {
  fontSize = Math.min(40, Math.max(11, fontSize + d));
  editor.setFontSize(fontSize);
  store.set(FONT_KEY, String(fontSize));
}

// autosave do código por projeto
let saveTimer;
function saveNow() {
  const code = editor.code;
  if (code === findProject(currentId).code) store.del(savedCodeKey(currentId));
  else store.set(savedCodeKey(currentId), code);
}
for (const ev of ['keyup', 'input', 'paste', 'cut', 'drop']) {
  editor.editor.dom.addEventListener(ev, () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  });
}
window.addEventListener('beforeunload', saveNow);

// mostra a grade do compasso 1 sem tocar
async function preview() {
  try {
    await editor.prebaked;
    await editor.repl.evaluate(editor.code, false);
  } catch (err) {
    console.warn('preview falhou', err);
  }
}

setStatus('carregando sons…');
editor.prebaked
  .then(() => {
    setStatus('pronto — aperte ▶ Tocar ou Ctrl+Enter');
    return preview();
  })
  .catch((err) => setStatus(`⚠ erro ao carregar sons: ${err.message || err}`, 'error'));

// ------------------------------------------------------------------ loop de animação
let lastCycle = 0;
function tick() {
  const sch = editor.repl.scheduler;
  if (running && sch.started) {
    lastCycle = sch.now();
    viz.frame(lastCycle, sch.cps);
  }
  if (vizMode === 'synth') synthViz.frame(lastCycle, sch.cps);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ------------------------------------------------------------------ UI
const select = $('#project-select');
for (const g of groups) {
  const og = document.createElement('optgroup');
  og.label = g.label;
  for (const p of projects.filter((p) => p.group === g.id)) {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.title;
    og.append(o);
  }
  select.append(og);
}
select.value = currentId;
setVizMode(defaultModeFor(currentId));
select.addEventListener('change', async () => {
  await editor.stop();
  currentId = select.value;
  store.set('cb:project', currentId);
  editor.setCode(initialCodeFor(currentId));
  setVizMode(defaultModeFor(currentId));
  lastCycle = 0;
  preview();
});
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setVizMode(b.dataset.mode)));

$('#btn-play').addEventListener('click', () => editor.evaluate());
$('#btn-stop').addEventListener('click', () => editor.stop());
$('#btn-metro').addEventListener('click', () => setMetronome(!metroOn));
setMetronome(metroOn);
$('#btn-reset').addEventListener('click', () => {
  if (!confirm('Voltar este projeto ao código original? Suas alterações serão perdidas.')) return;
  store.del(savedCodeKey(currentId));
  editor.setCode(findProject(currentId).code);
  if (!running) preview();
});
$('#btn-share').addEventListener('click', async () => {
  const url = `${window.location.origin}${window.location.pathname}#p=${currentId}&c=${enc(editor.code)}`;
  try {
    await navigator.clipboard.writeText(url);
    setStatus('link copiado! cole para compartilhar este código', 'ok');
  } catch {
    prompt('Copie o link:', url);
  }
});
$('#btn-font-up').addEventListener('click', () => changeFont(+2));
$('#btn-font-down').addEventListener('click', () => changeFont(-2));

// layout: dividida / só código / só visualização
const ws = $('#workspace');
function setLayout(mode) {
  ws.classList.remove('layout-split', 'layout-code', 'layout-viz');
  document.documentElement.dataset.layout = mode; // usado pelo CSS da tela de desenho do Strudel
  ws.classList.add(`layout-${mode}`);
  document.querySelectorAll('[data-layout]').forEach((b) => b.classList.toggle('is-on', b.dataset.layout === mode));
  store.set('cb:layout', mode);
}
document.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => setLayout(b.dataset.layout)));
setLayout(store.get('cb:layout', 'split'));

// divisória arrastável
const divider = $('#divider');
const savedSplit = Number(store.get('cb:split', 50));
document.documentElement.style.setProperty('--split', `${savedSplit}%`);
divider.addEventListener('pointerdown', (e) => {
  divider.setPointerCapture(e.pointerId);
  const rect = ws.getBoundingClientRect();
  const move = (ev) => {
    const pct = Math.min(80, Math.max(20, ((ev.clientX - rect.left) / rect.width) * 100));
    document.documentElement.style.setProperty('--split', `${pct}%`);
    store.set('cb:split', String(Math.round(pct)));
  };
  const up = () => {
    divider.removeEventListener('pointermove', move);
    divider.removeEventListener('pointerup', up);
  };
  divider.addEventListener('pointermove', move);
  divider.addEventListener('pointerup', up);
});

// atalho de parar mesmo fora do editor
window.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.altKey) && e.key === '.') {
    e.preventDefault();
    editor.stop();
  }
  if ((e.ctrlKey || e.altKey) && e.key === 'Enter' && !editor.editor.hasFocus) {
    e.preventDefault();
    editor.evaluate();
  }
});
