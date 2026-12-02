// Extensões do Strudel usadas na aula.
//
// Neste app TODA contagem começa em 1 (no strudel.cc começa em 0):
//   s("kick:1")                       → primeiro arquivo da pasta samples/kick
//   .beat("1,3", 4)                   → tempos 1 e 3 do compasso
//   .slice(8, "1 2 3 4 5 6 7 8")      → fatias 1 a 8, em ordem
import { Fraction, evalScope, pure, register, seq, slice as slice0, splice as splice0 } from '@strudel/core';
import { getSound } from '@strudel/webaudio';

// ------------------------------------------------------------------ .beat()
// .beat("1,3", 4): divide o compasso em 4 e toca na 1ª e na 3ª parte.
// Frações valem (1.5 = metade do caminho entre o tempo 1 e o 2).
const beat = register('beat', (t, div, pat) => {
  div = Fraction(div);
  let pos = Fraction(t).sub(1).mod(div);
  if (pos.valueOf() < 0) pos = pos.add(div);
  const begin = pos.div(div);
  // o evento dura uma divisão, mas não pode passar do fim do compasso
  // (senão "4.5" de 4 seria descartado pelo Strudel)
  let end = pos.add(1).div(div);
  if (end.valueOf() > 1) end = Fraction(1);
  return pat.fmap((x) => pure(x)._compress(begin, end)).innerJoin();
});

// ------------------------------------------------------------------ .slice() / .splice()
const minusOne = (ipat) => ipat.fmap((i) => (typeof i === 'number' ? i - 1 : i));
const slice = register('slice', (npat, ipat, opat) => slice0(npat, minusOne(ipat), opat), false);
const splice = register('splice', (npat, ipat, opat) => splice0(npat, minusOne(ipat), opat), false);

export function installOneBasedCounting() {
  return evalScope({ beat, slice, splice });
}

// ------------------------------------------------------------------ variações de som
// s("kick:1") chega aqui como { s: 'kick', n: 1 }. Para samples, o motor de
// áudio espera o índice a partir de 0, então subtraímos 1 na hora de tocar.
// Sintetizadores (sine, sawtooth...) não são afetados: neles n é altura.
export function isSampleSound(name) {
  return getSound(name)?.data?.type === 'sample';
}

export function soundIndexToZeroBased(pattern) {
  return pattern.fmap((v) => {
    if (v && typeof v === 'object' && typeof v.n === 'number' && v.s && isSampleSound(v.s)) {
      return { ...v, n: v.n - 1 };
    }
    return v;
  });
}

// ------------------------------------------------------------------ metrônomo
// Um clique por tempo (4 por compasso), com o tempo 1 mais agudo.
// Fica fora do código do aluno: é somado ao padrão na hora de tocar.
export const metronome = seq(1760, 880, 880, 880).fmap((freq) => ({
  s: 'sine',
  freq,
  attack: 0.001,
  decay: 0.05,
  sustain: 0,
  release: 0.01,
  gain: freq > 1000 ? 0.55 : 0.4,
}));
