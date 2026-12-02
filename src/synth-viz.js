// Visualização "synth" (projetos experimentais): osciloscópio, espectro,
// goniômetro XY e um cartão por camada com a forma de onda calculada a partir
// dos parâmetros (fm, lpf, distort, pw, detune...), envelope ADSR e medidores.
//
// O áudio é lido direto da saída final do Strudel (sem alterar o som).

import { getAudioContext, getSuperdoughAudioController } from '@strudel/webaudio';

const TAU = Math.PI * 2;
const frac = (x) => x - Math.floor(x);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const SYNTHS = new Set(['sine', 'sawtooth', 'square', 'triangle', 'supersaw', 'pulse', 'user', 'one']);
const NOISES = new Set(['white', 'pink', 'brown', 'crackle']);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function colors(root) {
  const cs = getComputedStyle(root);
  const v = (n, f) => cs.getPropertyValue(n).trim() || f;
  return {
    y: v('--cb-yellow', '#e5ae07'),
    k: v('--cb-black', '#0b0b0b'),
    bg: v('--cb-bg', '#fffdf7'),
    paper: v('--cb-paper', '#f6f1e3'),
    muted: v('--cb-muted', '#cfc8b5'),
    soft: v('--cb-ink-soft', '#6d675a'),
    red: v('--cb-red', '#d6402b'),
    screen: v('--cb-screen', '#0d0c0a'),
    grid: v('--cb-screen-grid', '#2a2720'),
  };
}

function fit(c) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(10, Math.round(c.clientWidth * dpr));
  const h = Math.max(10, Math.round(c.clientHeight * dpr));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { ctx, w, h, dpr };
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function noteToMidi(n) {
  if (typeof n === 'number') return n;
  const m = /^([a-gA-G])([#bs]*)(-?\d+)?$/.exec(String(n));
  if (!m) return null;
  const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()];
  const acc = [...m[2]].reduce((a, ch) => a + (ch === 'b' ? -1 : 1), 0);
  const oct = m[3] !== undefined ? Number(m[3]) : 3;
  return (oct + 1) * 12 + base + acc;
}
const midiToName = (m) => `${NOTE_NAMES[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;
const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

function freqOf(v) {
  if (typeof v.freq === 'number') return v.freq;
  const m = v.note !== undefined ? noteToMidi(v.note) : null;
  if (m != null) return midiToFreq(m);
  return null;
}

// mesmo cálculo do superdough (helpers.mjs → getADSRValues)
function adsr(v) {
  const { attack: a, decay: d, sustain: s, release: r } = v;
  if (a == null && d == null && s == null && r == null) return [0.001, 0.001, 1, 0.01];
  const sus = s != null ? s : (a != null && d == null) || (a == null && d == null) ? 1 : 0.001;
  return [Math.max(a ?? 0, 0.001), Math.max(d ?? 0, 0.001), Math.min(sus, 1), Math.max(r ?? 0, 0.01)];
}

// ------------------------------------------------------------------ forma de onda calculada
function baseShape(type, p, v, seed) {
  switch (type) {
    case 'sine':
      return Math.sin(TAU * p);
    case 'square':
      return frac(p) < 0.5 ? 1 : -1;
    case 'triangle':
      return 2 * Math.abs(2 * (p - Math.floor(p + 0.5))) - 1;
    case 'pulse':
      return frac(p) < clamp(v.pw ?? 0.5, 0.02, 0.98) ? 1 : -1;
    case 'supersaw': {
      const det = (v.detune ?? 0.18) * 0.04;
      let s = 0;
      for (let k = -3; k <= 3; k++) {
        const q = p * (1 + k * det) + k * 0.13;
        s += 2 * (q - Math.floor(q + 0.5));
      }
      return s / 4;
    }
    case 'noise': {
      const x = Math.sin((p * 9973.1 + seed) * 12.9898) * 43758.5453;
      return (frac(x) * 2 - 1) * 0.9;
    }
    case 'sawtooth':
    default:
      return 2 * (p - Math.floor(p + 0.5));
  }
}

function renderWave(type, v, periods, n, seed) {
  const out = new Float32Array(n);
  const fmi = v.fmi ?? 0;
  const fmh = v.fmh ?? 1;
  const f0 = freqOf(v) ?? 220;
  const cutoff = v.cutoff;
  const dist = v.distort ?? 0;
  // um período extra antes para o filtro "assentar"
  const warm = Math.floor(n / periods);
  let y = 0;
  const dt = periods / (n * f0); // segundos por amostra desenhada
  const alpha = cutoff ? 1 - Math.exp(-TAU * cutoff * dt) : 1;
  for (let i = -warm; i < n; i++) {
    const p = (i / n) * periods;
    // FM: modulação de fase com índice fmi (o Strudel usa profundidade = fmi × frequência)
    const pm = fmi ? (fmi / Math.max(fmh, 0.01)) * Math.sin(TAU * fmh * p) / TAU : 0;
    let x = baseShape(type, p + pm, v, seed);
    if (dist) {
      const k = 1 + dist * 2.5;
      x = Math.tanh(x * k) / Math.tanh(k);
    }
    y += alpha * (x - y); // passa-baixa de 1 polo (lpf)
    if (i >= 0) out[i] = y;
  }
  return out;
}

// ------------------------------------------------------------------ classe principal
export class SynthViz {
  constructor(root, { loadPeaks }) {
    this.root = root;
    this.loadPeaks = loadPeaks;
    this.pattern = null;
    this.running = false;
    this.cards = new Map();
    this.peaks = new Map();
    this.tapNode = null;
    this.build();
  }

  build() {
    const r = this.root;
    r.replaceChildren();
    const top = el('div', 'syn-top');
    this.scope = el('canvas', 'syn-screen syn-scope');
    top.append(this.labeled('osciloscópio · saída', this.scope, 'syn-scope-wrap'));
    const row = el('div', 'syn-row');
    this.spec = el('canvas', 'syn-screen syn-spec');
    this.xy = el('canvas', 'syn-screen syn-xy');
    row.append(this.labeled('espectro', this.spec, 'syn-spec-wrap'), this.labeled('estéreo (XY)', this.xy, 'syn-xy-wrap'));
    this.cardsEl = el('div', 'syn-cards');
    this.empty = el('p', 'viz-empty', 'Aperte ▶ Tocar para ver as camadas do synth.');
    r.append(top, row, this.cardsEl, this.empty);
  }

  labeled(label, canvas, cls) {
    const w = el('div', `syn-panel ${cls}`);
    w.append(el('div', 'syn-label', label), canvas);
    return w;
  }

  setPattern(pattern) {
    this.pattern = pattern;
    this.cards.forEach((c) => c.el.remove());
    this.cards.clear();
    this.lastScan = null;
  }

  setRunning(on) {
    this.running = on;
    if (!on) this.cards.forEach((c) => c.el.classList.remove('on'));
  }

  // ---------------------------------------------------------------- áudio
  ensureTap() {
    let node;
    try {
      node = getSuperdoughAudioController().output.destinationGain;
    } catch {
      return false;
    }
    if (!node) return false;
    if (node === this.tapNode) return true;
    const ac = getAudioContext();
    this.mono = ac.createAnalyser();
    this.mono.fftSize = 4096;
    this.mono.smoothingTimeConstant = 0.75;
    this.left = ac.createAnalyser();
    this.right = ac.createAnalyser();
    this.left.fftSize = this.right.fftSize = 1024;
    const split = ac.createChannelSplitter(2);
    node.connect(this.mono);
    node.connect(split);
    split.connect(this.left, 0);
    split.connect(this.right, 1);
    this.timeBuf = new Float32Array(this.mono.fftSize);
    this.freqBuf = new Float32Array(this.mono.frequencyBinCount);
    this.lBuf = new Float32Array(this.left.fftSize);
    this.rBuf = new Float32Array(this.right.fftSize);
    this.peakHold = new Float32Array(64).fill(-120);
    this.tapNode = node;
    return true;
  }

  // ---------------------------------------------------------------- camadas
  layerKey(v) {
    if (!v || typeof v !== 'object') return String(v);
    const s = v.s ?? (v.note !== undefined || v.freq !== undefined ? 'triangle' : '?');
    return v.bank ? `${v.bank} · ${s}` : s;
  }

  shapeType(v) {
    const s = v.s ?? 'triangle';
    if (SYNTHS.has(s)) return s === 'user' || s === 'one' ? 'sine' : s;
    if (NOISES.has(s)) return 'noise';
    return null; // sample
  }

  scan(cycle, cps) {
    // camadas que aparecem no compasso atual
    const bar = Math.floor(cycle);
    if (this.lastScan === bar) return;
    this.lastScan = bar;
    let haps = [];
    try {
      haps = this.pattern.queryArc(bar, bar + 1, { _cps: cps });
    } catch {}
    for (const h of haps) {
      const key = this.layerKey(h.value);
      if (!this.cards.has(key)) this.addCard(key, h.value);
    }
    this.empty.hidden = this.cards.size > 0;
  }

  addCard(key, v) {
    const card = el('div', 'syn-card');
    const head = el('div', 'syn-card-head');
    const led = el('span', 'syn-led');
    const title = el('span', 'syn-card-title', key);
    const note = el('span', 'syn-card-note', '');
    head.append(led, title, note);
    const wave = el('canvas', 'syn-wave');
    const env = el('canvas', 'syn-env');
    const meters = el('div', 'syn-meters');
    card.append(head, wave, env, meters);
    this.cardsEl.append(card);
    const c = { el: card, led, note, wave, env, meters, meterEls: {}, value: v, lastOnset: null, onsetCycle: null, dur: 0.25, kind: this.shapeType(v) };
    this.cards.set(key, c);
    if (!c.kind && v.s) {
      this.loadPeaks(v).then((d) => (c.peaks = d));
    }
  }

  setMeter(c, name, label, value, norm, text) {
    let m = c.meterEls[name];
    if (!m) {
      m = el('div', 'syn-meter');
      const l = el('span', 'syn-meter-label', label);
      const bar = el('span', 'syn-meter-bar');
      const fill = el('span', 'syn-meter-fill');
      bar.append(fill);
      const val = el('span', 'syn-meter-val');
      m.append(l, bar, val);
      c.meters.append(m);
      c.meterEls[name] = m;
      m._fill = fill;
      m._val = val;
    }
    m._fill.style.width = `${clamp(norm, 0, 1) * 100}%`;
    m._val.textContent = text;
  }

  updateCards(cycle, cps, col) {
    // eventos ativos agora
    let haps = [];
    try {
      haps = this.pattern.queryArc(cycle - 0.0001, cycle + 0.0001, { _cps: cps });
    } catch {}
    const active = new Map();
    for (const h of haps) {
      if (!h.whole) continue;
      const key = this.layerKey(h.value);
      const prev = active.get(key);
      if (!prev || h.whole.begin > prev.whole.begin) active.set(key, h);
    }
    for (const [key, c] of this.cards) {
      const h = active.get(key);
      const on = !!h && this.running;
      if (h) {
        c.value = h.value;
        const b = h.whole.begin.valueOf();
        if (c.lastOnset !== b) {
          c.lastOnset = b;
          c.onsetCycle = b;
          c.dur = (h.whole.end - h.whole.begin) / cps;
          c.el.classList.remove('hit');
          void c.el.offsetWidth;
          c.el.classList.add('hit');
        }
      }
      c.el.classList.toggle('on', on);
      const v = c.value || {};
      const f = freqOf(v);
      c.note.textContent = v.note !== undefined ? (typeof v.note === 'number' ? midiToName(v.note) : String(v.note)) : f ? `${Math.round(f)} Hz` : '';
      // medidores (só os parâmetros usados)
      const g = v.gain ?? 1;
      this.setMeter(c, 'gain', 'gain', g, g / Math.max(1, g > 1 ? 10 : 1), g.toFixed(2));
      if (v.cutoff != null) this.setMeter(c, 'cutoff', 'lpf', v.cutoff, Math.log(v.cutoff / 20) / Math.log(1000), `${Math.round(v.cutoff)} Hz`);
      if (v.fmi != null) this.setMeter(c, 'fmi', 'fm', v.fmi, v.fmi / 8, Number(v.fmi).toFixed(2));
      if (v.fmh != null) this.setMeter(c, 'fmh', 'fmh', v.fmh, v.fmh / 8, Number(v.fmh).toFixed(2));
      if (v.distort != null) this.setMeter(c, 'distort', 'dist', v.distort, v.distort / 5, Number(v.distort).toFixed(2));
      if (v.room != null) this.setMeter(c, 'room', 'room', v.room, v.room, Number(v.room).toFixed(2));
      if (v.detune != null) this.setMeter(c, 'detune', 'detune', v.detune, v.detune, Number(v.detune).toFixed(2));
      if (v.pw != null) this.setMeter(c, 'pw', 'pw', v.pw, v.pw, Number(v.pw).toFixed(2));
      if (v.orbit != null) this.setMeter(c, 'orbit', 'orbit', v.orbit, v.orbit / 8, String(v.orbit));

      const elapsed = c.onsetCycle != null ? (cycle - c.onsetCycle) / cps : -1;
      this.drawWave(c, v, col, on);
      this.drawEnv(c, v, col, on ? elapsed : -1);
    }
  }

  // ---------------------------------------------------------------- desenho
  drawWave(c, v, col, on) {
    const { ctx, w, h, dpr } = fit(c.wave);
    ctx.fillStyle = col.screen;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = col.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    const amp = h * 0.38;
    if (c.kind) {
      const data = renderWave(c.kind, v, 2, Math.max(64, Math.floor(w / dpr)), performance.now() / 120);
      ctx.strokeStyle = on ? col.y : col.soft;
      ctx.lineWidth = 2 * dpr;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      data.forEach((y, i) => {
        const x = (i / (data.length - 1)) * w;
        const yy = h / 2 - y * amp;
        i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
      });
      ctx.stroke();
      ctx.fillStyle = col.soft;
      ctx.font = `${11 * dpr}px Inter, sans-serif`;
      ctx.fillText(c.kind === 'noise' ? v.s : c.kind, 6 * dpr, 14 * dpr);
    } else {
      // sample: onda real, com a região tocada (begin/end) em destaque
      const peaks = c.peaks?.peaks;
      const b = v.begin ?? 0;
      const e = v.end ?? 1;
      const n = Math.floor(w / (3 * dpr));
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const a = peaks ? peaks[Math.floor(t * (peaks.length - 1))] : 0.2;
        const inside = t >= b && t <= e;
        ctx.fillStyle = inside && on ? col.y : col.soft;
        const x = (i / n) * w;
        ctx.fillRect(x, h / 2 - a * amp, Math.max(1, 1.6 * dpr), a * amp * 2);
      }
      ctx.fillStyle = col.soft;
      ctx.font = `${11 * dpr}px Inter, sans-serif`;
      ctx.fillText('sample', 6 * dpr, 14 * dpr);
    }
  }

  drawEnv(c, v, col, elapsed) {
    const { ctx, w, h, dpr } = fit(c.env);
    ctx.clearRect(0, 0, w, h);
    const [a, d, s, r] = adsr(v);
    const hold = Math.max(c.dur - a - d, 0.02);
    const total = a + d + hold + r;
    const X = (t) => (t / total) * (w - 8 * dpr) + 4 * dpr;
    const Y = (g) => h - 4 * dpr - g * (h - 22 * dpr); // topo livre para o texto A D S R
    const pts = [
      [0, 0],
      [a, 1],
      [a + d, s],
      [a + d + hold, s],
      [total, 0],
    ];
    ctx.beginPath();
    pts.forEach(([t, g], i) => (i ? ctx.lineTo(X(t), Y(g)) : ctx.moveTo(X(t), Y(g))));
    ctx.lineTo(X(total), Y(0));
    ctx.closePath();
    ctx.fillStyle = `${col.y}33`;
    ctx.fill();
    ctx.beginPath();
    pts.forEach(([t, g], i) => (i ? ctx.lineTo(X(t), Y(g)) : ctx.moveTo(X(t), Y(g))));
    ctx.strokeStyle = col.k;
    ctx.lineWidth = 1.5 * dpr;
    ctx.stroke();
    ctx.fillStyle = col.soft;
    ctx.font = `${10 * dpr}px Inter, sans-serif`;
    ctx.fillText(`A ${a.toFixed(2)}  D ${d.toFixed(2)}  S ${s.toFixed(2)}  R ${r.toFixed(2)}`, 6 * dpr, 12 * dpr);
    if (elapsed >= 0 && elapsed <= total) {
      let g;
      if (elapsed < a) g = elapsed / a;
      else if (elapsed < a + d) g = 1 - (1 - s) * ((elapsed - a) / d);
      else if (elapsed < a + d + hold) g = s;
      else g = s * (1 - (elapsed - a - d - hold) / r);
      ctx.fillStyle = col.red;
      ctx.beginPath();
      ctx.arc(X(elapsed), Y(clamp(g, 0, 1)), 4 * dpr, 0, TAU);
      ctx.fill();
    }
  }

  drawScope(col) {
    const { ctx, w, h, dpr } = fit(this.scope);
    ctx.fillStyle = col.screen;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = col.grid;
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const x = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const y = (i / 4) * h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    if (!this.mono) return;
    const buf = this.timeBuf;
    this.mono.getFloatTimeDomainData(buf);
    // trigger: primeiro cruzamento de zero subindo, para a onda "parar" na tela
    let start = 0;
    for (let i = 1; i < buf.length / 2; i++) {
      if (buf[i - 1] < 0 && buf[i] >= 0) {
        start = i;
        break;
      }
    }
    const len = Math.floor(buf.length / 2);
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(buf[start + i]));
    const scale = (h * 0.42) / Math.max(0.25, peak);
    ctx.strokeStyle = col.y;
    ctx.lineWidth = 2 * dpr;
    ctx.shadowColor = col.y;
    ctx.shadowBlur = 8 * dpr;
    ctx.beginPath();
    for (let i = 0; i < len; i++) {
      const x = (i / (len - 1)) * w;
      const y = h / 2 - buf[start + i] * scale;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  drawSpectrum(col) {
    const { ctx, w, h, dpr } = fit(this.spec);
    ctx.fillStyle = col.screen;
    ctx.fillRect(0, 0, w, h);
    if (!this.mono) return;
    const ac = getAudioContext();
    this.mono.getFloatFrequencyData(this.freqBuf);
    const bins = this.freqBuf.length;
    const nyq = ac.sampleRate / 2;
    const N = 64;
    const gap = 2 * dpr;
    const bw = (w - gap * (N - 1)) / N;
    for (let i = 0; i < N; i++) {
      // escala logarítmica de 30 Hz a 16 kHz
      const f0 = 30 * Math.pow(16000 / 30, i / N);
      const f1 = 30 * Math.pow(16000 / 30, (i + 1) / N);
      const b0 = Math.floor((f0 / nyq) * bins);
      const b1 = Math.max(b0 + 1, Math.floor((f1 / nyq) * bins));
      let m = -140;
      for (let b = b0; b < b1 && b < bins; b++) m = Math.max(m, this.freqBuf[b]);
      const norm = clamp((m + 100) / 80, 0, 1);
      this.peakHold[i] = Math.max(this.peakHold[i] - 0.6, m);
      const ph = clamp((this.peakHold[i] + 100) / 80, 0, 1);
      const x = i * (bw + gap);
      ctx.fillStyle = i % 8 < 4 ? col.y : '#f3e6c0';
      ctx.fillRect(x, h - norm * h, bw, norm * h);
      ctx.fillStyle = col.red;
      ctx.fillRect(x, h - ph * h, bw, 2 * dpr);
    }
    ctx.fillStyle = col.soft;
    ctx.font = `${10 * dpr}px Inter, sans-serif`;
    for (const f of [100, 1000, 10000]) {
      const x = (Math.log(f / 30) / Math.log(16000 / 30)) * w;
      ctx.fillText(f >= 1000 ? `${f / 1000}k` : String(f), x + 2 * dpr, 12 * dpr);
    }
  }

  drawXY(col) {
    const { ctx, w, h, dpr } = fit(this.xy);
    // rastro: escurece o quadro anterior em vez de limpar
    ctx.fillStyle = 'rgba(13,12,10,0.28)';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = col.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    if (!this.left) return;
    this.left.getFloatTimeDomainData(this.lBuf);
    this.right.getFloatTimeDomainData(this.rBuf);
    const s = Math.min(w, h) * 0.45;
    ctx.strokeStyle = col.y;
    ctx.lineWidth = 1.2 * dpr;
    ctx.beginPath();
    for (let i = 0; i < this.lBuf.length; i++) {
      const L = this.lBuf[i];
      const R = this.rBuf[i];
      // goniômetro: mono = linha vertical, estéreo = abre para os lados
      const x = w / 2 + ((R - L) / Math.SQRT2) * s;
      const y = h / 2 - ((L + R) / Math.SQRT2) * s;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  frame(cycle, cps) {
    if (!this.pattern) return;
    const col = colors(this.root);
    if (this.running) this.ensureTap();
    this.scan(cycle, cps);
    this.drawScope(col);
    this.drawSpectrum(col);
    this.drawXY(col);
    this.updateCards(cycle, cps, col);
  }
}
