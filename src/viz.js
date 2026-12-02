// Visualização rítmica simplificada, no estilo dos slides "Códigos e Batidas":
//  - contagem grande 1 2 3 4
//  - 4 tempos (blocos) e 16 passos
//  - uma linha por som, acendendo nos passos em que toca
//  - samples fatiados: onda original dividida em fatias + ordem em que tocam
//
// Convenção: 1 ciclo do Strudel = 1 compasso = 4 tempos = 16 passos
// (é o que setCps(BPM/60/4) produz).

import { getSound, getSampleBuffer } from '@strudel/webaudio';

const STEPS = 16;
const BEATS = 4;
const EPS = 1e-6;

const frac = (x) => x - Math.floor(x);
const beatColor = (beatIdx) => (beatIdx % 2 === 0 ? 'y' : 'k'); // 1 e 3 amarelo, 2 e 4 preto
const sliceColor = (i) => (i % 2 === 0 ? 'y' : 'k'); // i a partir de 0: fatia 1 amarela, 2 preta...

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function isSampleHap(hap) {
  const v = hap.value || {};
  return v.unit === 'c' || v.begin !== undefined || v.end !== undefined;
}

function soundKey(v) {
  if (!v || typeof v !== 'object') return String(v);
  const s = v.s ?? (v.note !== undefined ? 'nota' : '?');
  return v.n !== undefined ? `${s}:${v.n}` : s;
}

export class RhythmViz {
  constructor(root) {
    this.root = root;
    this.els = {
      count: root.querySelector('#count'),
      beats: root.querySelector('#beats'),
      steps: root.querySelector('#steps'),
      tracks: root.querySelector('#tracks'),
      playhead: root.querySelector('#playhead'),
      samples: root.querySelector('#samples'),
      empty: root.querySelector('#viz-empty'),
      bpm: root.querySelector('#viz-bpm'),
      bar: root.querySelector('#viz-bar'),
    };
    this.pattern = null;
    this.rows = new Map(); // key -> { el, cells[] }
    this.samplePanels = new Map(); // key -> panel
    this.peaksCache = new Map(); // url-ish key -> Promise<{peaks, duration}>
    this.currentBar = null;
    this.lastStep = -1;
    this.lastBeat = -1;
    this.running = false;
    this.buildStatic();
  }

  buildStatic() {
    const { count, beats, steps } = this.els;
    this.countEls = [];
    for (let b = 0; b < BEATS; b++) {
      const n = el('div', `count-n c-${beatColor(b)}`, String(b + 1));
      count.append(n);
      this.countEls.push(n);
    }
    beats.append(el('div', 'label', 'tempos'));
    this.beatEls = [];
    for (let b = 0; b < BEATS; b++) {
      const blk = el('div', `beat c-${beatColor(b)}`);
      blk.append(el('span', null, String(b + 1)));
      beats.append(blk);
      this.beatEls.push(blk);
    }
    steps.append(el('div', 'label', 'passos'));
    this.stepEls = [];
    for (let i = 0; i < STEPS; i++) {
      const s = el('div', `step c-${beatColor(Math.floor(i / 4))}`);
      s.append(el('span', null, String(i + 1)));
      steps.append(s);
      this.stepEls.push(s);
    }
  }

  // chamado depois de cada avaliação do código
  setPattern(pattern) {
    this.pattern = pattern;
    this.currentBar = null; // força recalcular
    // linhas: recomeçam a cada avaliação (camadas desativadas com _$: somem)
    this.rows.clear();
    this.els.tracks.replaceChildren();
    this.sampleSeen = new Set();
  }

  setCps(cps) {
    if (!cps) return;
    const bpm = Math.round(cps * 60 * 4 * 10) / 10;
    this.els.bpm.textContent = `${bpm} BPM`;
  }

  setRunning(on) {
    this.running = on;
    this.root.classList.toggle('is-running', on);
    if (!on) {
      this.lastStep = this.lastBeat = -1;
      this.stepEls.forEach((e) => e.classList.remove('on'));
      this.beatEls.forEach((e) => e.classList.remove('on'));
      this.countEls.forEach((e) => e.classList.remove('on'));
      this.rows.forEach((r) => r.cells.forEach((c) => c.classList.remove('now')));
    }
  }

  query(begin, end, cps) {
    if (!this.pattern) return [];
    try {
      return this.pattern.queryArc(begin, end, { _cps: cps });
    } catch (err) {
      console.warn('[viz] query falhou', err);
      return [];
    }
  }

  // ------------------------------------------------------------ por compasso
  loadBar(bar, cps) {
    this.currentBar = bar;
    this.els.bar.textContent = `compasso ${bar + 1}`;
    const haps = this.query(bar, bar + 1, cps);

    // ---- linhas de bateria
    const hits = new Map(); // key -> Map(step -> {count, gain})
    for (const hap of haps) {
      if (isSampleHap(hap) || !hap.hasOnset()) continue;
      const key = soundKey(hap.value);
      const step = Math.min(STEPS - 1, Math.floor(frac(hap.whole.begin.valueOf()) * STEPS + EPS));
      if (!hits.has(key)) hits.set(key, new Map());
      const m = hits.get(key);
      const prev = m.get(step);
      const gain = Math.min(1, hap.value?.gain ?? 1);
      m.set(step, { count: (prev?.count || 0) + 1, gain: Math.max(prev?.gain || 0, gain) });
    }
    for (const key of hits.keys()) if (!this.rows.has(key)) this.addRow(key);
    for (const [key, row] of this.rows) {
      const m = hits.get(key) || new Map();
      row.cells.forEach((cell, i) => {
        const h = m.get(i);
        cell.classList.toggle('hit', !!h);
        cell.style.setProperty('--g', h ? 0.35 + 0.65 * h.gain : 1);
        cell.dataset.count = h && h.count > 1 ? `×${h.count}` : '';
      });
      row.el.classList.toggle('silent', !hits.has(key));
    }

    // ---- samples
    const seen = new Set();
    for (const hap of haps) {
      if (!isSampleHap(hap)) continue;
      const key = soundKey(hap.value);
      if (seen.has(key)) continue;
      seen.add(key);
      this.ensureSamplePanel(key, hap, bar, cps);
    }
    for (const [key, p] of this.samplePanels) {
      const active = seen.has(key);
      p.el.classList.toggle('silent', !active);
      if (!active && !this.sampleSeen.has(key)) {
        p.el.remove();
        this.samplePanels.delete(key);
      }
    }
    seen.forEach((k) => this.sampleSeen.add(k));

    const empty = this.rows.size === 0 && this.samplePanels.size === 0;
    this.els.empty.hidden = !empty;
  }

  addRow(key) {
    const row = el('div', 'track');
    row.append(el('div', 'label', key));
    const cells = [];
    for (let i = 0; i < STEPS; i++) {
      const c = el('div', `cell c-${beatColor(Math.floor(i / 4))}`);
      if (i % 4 === 0) c.classList.add('beat-start');
      row.append(c);
      cells.push(c);
    }
    this.els.tracks.append(row);
    this.rows.set(key, { el: row, cells });
  }

  // ------------------------------------------------------------ samples
  ensureSamplePanel(key, hap, bar, cps) {
    const v = hap.value;
    const sliceLen = v.begin !== undefined && v.end !== undefined ? v.end - v.begin : 1;
    const nSlices = Math.max(1, Math.round(1 / Math.max(sliceLen, 1e-3)));
    const hapDur = hap.whole ? hap.whole.end.valueOf() - hap.whole.begin.valueOf() : 1;
    const loopLen = Math.min(32, Math.max(1, Math.round(hapDur * nSlices)));
    const loopStart = Math.floor(bar / loopLen) * loopLen;

    let p = this.samplePanels.get(key);
    if (!p) {
      p = this.createSamplePanel(key);
      this.samplePanels.set(key, p);
      this.loadPeaks(v).then((data) => {
        p.peaks = data;
      });
    }
    if (p.loopStart !== loopStart || p.loopLen !== loopLen || p.nSlices !== nSlices || p.pattern !== this.pattern) {
      p.loopStart = loopStart;
      p.loopLen = loopLen;
      p.nSlices = nSlices;
      p.pattern = this.pattern;
      // todos os pedaços do loop atual, na ordem em que tocam
      const all = this.query(loopStart, loopStart + loopLen, cps).filter(
        (h) => isSampleHap(h) && soundKey(h.value) === key && h.whole,
      );
      const byBegin = new Map();
      for (const h of all) byBegin.set(h.whole.begin.valueOf(), h);
      p.segments = [...byBegin.values()]
        .sort((a, b) => a.whole.begin - b.whole.begin)
        .map((h) => {
          const b = h.value.begin ?? 0;
          const e = h.value.end ?? 1;
          return {
            t0: h.whole.begin.valueOf(),
            t1: h.whole.end.valueOf(),
            begin: b,
            end: e,
            slice: Math.round(b * nSlices) + 1, // numeração a partir de 1, como no código
          };
        });
      p.title.textContent =
        nSlices > 1 ? `${key} · ${nSlices} fatias · loop de ${loopLen} compasso${loopLen > 1 ? 's' : ''}` : `${key}`;
      p.order.textContent =
        nSlices > 1 ? `ordem: ${p.segments.map((s) => s.slice).join(' ')}` : '';
    }
  }

  createSamplePanel(key) {
    const wrap = el('div', 'sample-panel');
    const head = el('div', 'sample-head');
    const title = el('div', 'sample-title', key);
    const order = el('div', 'sample-order', '');
    head.append(title, order);
    const labA = el('div', 'sample-sub', 'sample original');
    const canA = el('canvas', 'wave wave-src');
    const labB = el('div', 'sample-sub', 'tocando');
    const canB = el('canvas', 'wave wave-play');
    wrap.append(head, labA, canA, labB, canB);
    this.els.samples.append(wrap);
    return { el: wrap, title, order, canA, canB, segments: [], peaks: null };
  }

  async loadPeaks(value) {
    const key = soundKey(value);
    if (this.peaksCache.has(key)) return this.peaksCache.get(key);
    const job = (async () => {
      const sound = getSound(value.s);
      const bank = sound?.data?.samples;
      if (!bank) return null;
      // no código a contagem começa em 1 (kick:1 = primeiro arquivo)
      const n = typeof value.n === 'number' ? value.n - 1 : 0;
      const { buffer } = await getSampleBuffer({ s: value.s, n }, bank);
      const ch = buffer.getChannelData(0);
      const N = 2000;
      const block = Math.max(1, Math.floor(ch.length / N));
      const peaks = new Float32Array(N);
      let max = 1e-6;
      for (let i = 0; i < N; i++) {
        let m = 0;
        const start = i * block;
        for (let j = 0; j < block && start + j < ch.length; j += 4) {
          const a = Math.abs(ch[start + j]);
          if (a > m) m = a;
        }
        peaks[i] = m;
        if (m > max) max = m;
      }
      for (let i = 0; i < N; i++) peaks[i] /= max;
      return { peaks, duration: buffer.duration };
    })().catch((err) => {
      console.warn('[viz] não foi possível carregar a onda de', key, err);
      return null;
    });
    this.peaksCache.set(key, job);
    return job;
  }

  drawSamplePanel(p, cycle, colors) {
    const pos = (cycle - p.loopStart) / p.loopLen;
    const cur = p.segments.find((s) => cycle >= s.t0 && cycle < s.t1);
    drawSource(p.canA, p.peaks, p.nSlices, cur && this.running ? cur.slice - 1 : -1, colors);
    drawPlayback(p.canB, p.peaks, p, this.running ? pos : -1, cur, colors);
  }

  // ------------------------------------------------------------ a cada frame
  frame(cycle, cps) {
    if (!this.pattern) return;
    const bar = Math.floor(cycle);
    if (bar !== this.currentBar) this.loadBar(bar, cps);

    const f = frac(cycle);
    const step = Math.floor(f * STEPS);
    const beat = Math.floor(f * BEATS);
    this.els.playhead.style.setProperty('--p', f);

    if (this.running && step !== this.lastStep) {
      this.stepEls[this.lastStep]?.classList.remove('on');
      this.stepEls[step]?.classList.add('on');
      for (const r of this.rows.values()) {
        r.cells[this.lastStep]?.classList.remove('now');
        r.cells[step]?.classList.add('now');
      }
      this.lastStep = step;
    }
    if (this.running && beat !== this.lastBeat) {
      this.beatEls[this.lastBeat]?.classList.remove('on');
      this.countEls[this.lastBeat]?.classList.remove('on');
      this.beatEls[beat]?.classList.add('on');
      const n = this.countEls[beat];
      if (n) {
        n.classList.remove('on');
        void n.offsetWidth; // reinicia a animação
        n.classList.add('on');
      }
      this.lastBeat = beat;
    }

    const colors = readColors(this.root);
    for (const p of this.samplePanels.values()) this.drawSamplePanel(p, cycle, colors);
  }
}

// ------------------------------------------------------------ desenho das ondas

function readColors(root) {
  const cs = getComputedStyle(root);
  return {
    y: cs.getPropertyValue('--cb-yellow').trim() || '#e5ae07',
    k: cs.getPropertyValue('--cb-black').trim() || '#0b0b0b',
    bg: cs.getPropertyValue('--cb-bg').trim() || '#fffdf7',
    muted: cs.getPropertyValue('--cb-muted').trim() || '#b9b3a3',
    line: cs.getPropertyValue('--cb-red').trim() || '#d6402b',
  };
}

function fitCanvas(c) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(10, Math.round(c.clientWidth * dpr));
  const h = Math.max(10, Math.round(c.clientHeight * dpr));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const ctx = c.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h, dpr };
}

// barras verticais arredondadas (como nos slides)
function drawBars(ctx, peaks, from, to, x0, x1, h, color, dpr, alpha = 1) {
  if (x1 - x0 < 1) return;
  const gap = 7 * dpr;
  const n = Math.max(1, Math.floor((x1 - x0) / gap));
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(2, 2.6 * dpr);
  ctx.lineCap = 'round';
  const mid = h / 2;
  for (let i = 0; i < n; i++) {
    const t = from + ((i + 0.5) / n) * (to - from);
    let a = 0.25;
    if (peaks) {
      const idx = Math.min(peaks.length - 1, Math.max(0, Math.floor(t * peaks.length)));
      a = Math.max(0.06, peaks[idx]);
    }
    const x = x0 + (i + 0.5) * ((x1 - x0) / n);
    const half = a * (h * 0.42);
    ctx.beginPath();
    ctx.moveTo(x, mid - half);
    ctx.lineTo(x, mid + half);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSource(c, data, nSlices, activeSlice, colors) {
  const { ctx, w, h, dpr } = fitCanvas(c);
  const peaks = data?.peaks;
  const pad = 4 * dpr;
  for (let i = 0; i < nSlices; i++) {
    const x0 = (i / nSlices) * w;
    const x1 = ((i + 1) / nSlices) * w;
    const color = colors[sliceColor(i)];
    if (i === activeSlice) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(x0 + 1, 0, x1 - x0 - 2, h);
      ctx.globalAlpha = 1;
    }
    drawBars(ctx, peaks, i / nSlices, (i + 1) / nSlices, x0 + pad, x1 - pad, h, color, dpr, activeSlice < 0 || i === activeSlice ? 1 : 0.45);
    if (nSlices > 1) {
      ctx.fillStyle = colors.k;
      ctx.font = `${Math.round(14 * dpr)}px "Bebas Neue", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(String(i + 1), (x0 + x1) / 2, 2 * dpr);
    }
  }
}

function drawPlayback(c, data, p, pos, cur, colors) {
  const { ctx, w, h, dpr } = fitCanvas(c);
  const peaks = data?.peaks;
  const L = p.loopLen;
  const pad = 3 * dpr;
  const labelH = 16 * dpr;
  const waveH = h - labelH;
  // divisões de compasso (ou de tempo quando o loop é de 1 compasso)
  const divs = L === 1 ? BEATS : L;
  ctx.strokeStyle = colors.muted;
  ctx.lineWidth = 1 * dpr;
  for (let i = 1; i < divs; i++) {
    const x = (i / divs) * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, waveH);
    ctx.stroke();
  }
  for (const s of p.segments) {
    const x0 = ((s.t0 - p.loopStart) / L) * w;
    const x1 = ((s.t1 - p.loopStart) / L) * w;
    const color = p.nSlices > 1 ? colors[sliceColor(s.slice - 1)] : colors.k;
    const isCur = cur && cur.t0 === s.t0;
    drawBars(ctx, peaks, s.begin, s.end, x0 + pad, x1 - pad, waveH, color, dpr, !cur || isCur ? 1 : 0.55);
    if (p.nSlices > 1) {
      ctx.fillStyle = colors.k;
      ctx.font = `${Math.round((isCur ? 16 : 13) * dpr)}px "Bebas Neue", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(s.slice), (x0 + x1) / 2, h - 1 * dpr);
    }
  }
  if (pos >= 0) {
    const x = pos * w;
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 2 * dpr;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, waveH);
    ctx.stroke();
  }
}
