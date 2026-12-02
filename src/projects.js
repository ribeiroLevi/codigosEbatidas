// Projetos que aparecem no menu.
// grupos: 'vazio' (base parcialmente pronta para a aula ao vivo),
//         'aula'  (passo a passo da parte prática),
//         'padrao' (exemplos prontos).
//
// Os samples da pasta samples/ (kick, snare, hh, oh, perc, atm, sample, bass...)
// já são carregados pelo app — não é preciso chamar samples() no código.
//
// CONTAGEM: neste app tudo começa em 1 (ver src/strudel-ext.js)
//   s("kick:1")                    → primeiro arquivo da pasta kick
//   .beat("2,4", 4)                → tempos 2 e 4 do compasso
//   .slice(8, "1 2 3 4 5 6 7 8")   → fatias 1 a 8

const GLOSSARIO = `/*
==================== GLOSSÁRIO ====================

CONTAGEM
  Neste projeto tudo começa em 1: o primeiro som, o primeiro tempo
  e a primeira fatia são sempre o número 1.

BPM (Batidas por Minuto)
  Velocidade da música. Quanto maior o BPM, mais rápida a batida.

setCps()
  Define a velocidade do projeto em ciclos por segundo.
  Ex.: setCps(96/60/4) configura o projeto para trabalhar em 96 BPM.
  1 ciclo = 1 compasso = 4 tempos.

s()
  Define o som/sample que será tocado.
  Ex.: s("kick:2") seleciona a segunda variação do bumbo.

kick
  Bumbo. Som grave que geralmente marca a pulsação e dá peso à batida.

snare
  Caixa. Som usado principalmente para marcar os tempos fortes do ritmo.

hh (Hi-Hat)
  Chimbal fechado. Prato curto e seco usado para criar a subdivisão rítmica.

oh (Open Hi-Hat)
  Chimbal aberto. Possui som mais longo e aberto que o hi-hat fechado.

perc
  Percussão. Sons adicionais usados para criar detalhes e variações rítmicas.

atm (Atmosfera)
  Sample ambiente usado para criar textura e preencher o fundo da música.

sample
  Trecho de áudio pré-gravado que pode ser reutilizado e manipulado.

.beat()
  Define em quais tempos do compasso o som será tocado.
  Ex.: .beat("2,4", 4) toca nos tempos 2 e 4.
  Números quebrados ficam entre os tempos:
  .beat("1.5", 4) toca no meio do caminho entre o tempo 1 e o 2.

! (Repetição)
  Repete um som uma determinada quantidade de vezes.
  Ex.: "hh:3!8" repete o hi-hat 8 vezes durante o ciclo.

.gain()
  Controla o volume do som.
  Ex.: .gain(0.4) reduz o volume para 40% do nível original.

.slice()
  Divide um sample em partes e permite escolher a ordem em que serão tocadas.
  Ex.: .slice(8, "5 6 7 8 5 6 7 8") divide em 8 partes (1 a 8)
  e toca a segunda metade duas vezes.

.loopAt()
  Ajusta a duração/velocidade do sample para que ele se encaixe no loop.
  Ex.: .loopAt(8) adapta o sample ao ciclo definido.

.legato()
  Controla por quanto tempo cada som permanece tocando.
  Ex.: .legato(1) mantém a duração normal de cada evento.

._scope()
  Exibe uma visualização da forma de onda do som.

._punchcard()
  Exibe visualmente as posições em que os eventos acontecem no padrão.

$:
  Cria e executa uma camada/padrão musical.

_$:
  Mantém a camada desativada. Útil para deixar uma parte preparada
  no código e ativá-la posteriormente.

===================================================
*/`;

export const projects = [
  // ---------------------------------------------------------------- VAZIO
  {
    id: 'vazio',
    group: 'vazio',
    title: 'Projeto da aula (base)',
    code: `//Define o BPM (Batidas/Minuto/Intervalo)
setCps (96/60/4)


///////////// DIGITE ABAIXO /////////////


///////////////////// Percussão /////////////////////

//Prato Aberto (Disponíveis: oh:1, oh:2, oh:3)
_$: s("oh:1").beat("1,3.5",4)._punchcard()
//Percusão (Disponíveis: perc:1, perc:2, perc:3)
_$: s("perc:3").beat("2.25,2.75",4)._punchcard()

///////////////////// Sampling /////////////////////

//Sample (Disponíveis: sample:1, sample:2, sample:3, sample:4, sample:5)
_$: s("sample:5").slice(8, "5 6 7 8 5 6 7 8").loopAt(8).legato(1)._scope()
//Atmosfera (Disponíveis: atm:1)
_$: s("atm:1").loopAt(8).gain(0.5)._scope()


${GLOSSARIO}
`,
  },

  // ---------------------------------------------------------------- AULA
  {
    id: 'aula-1',
    group: 'aula',
    title: '1 · Pulso: 1 2 3 4',
    code: `// 1 compasso = 4 tempos. O bumbo marca cada tempo.
setCps (96/60/4)

//Bumbo (Disponíveis: kick:1, kick:2, kick:3)
$: s("kick:2").beat("1,2,3,4",4)
`,
  },
  {
    id: 'aula-2',
    group: 'aula',
    title: '2 · Caixa nos tempos 2 e 4',
    code: `setCps (96/60/4)

//Bumbo nos tempos 1 e 3
$: s("kick:2").beat("1,3",4)
//Caixa nos tempos 2 e 4 (Disponíveis: snare:1, snare:2, snare:3)
$: s("snare:3").beat("2,4",4)
`,
  },
  {
    id: 'aula-3',
    group: 'aula',
    title: '3 · Chimbal: dividindo o tempo',
    code: `setCps (96/60/4)

//Bumbo
$: s("kick:2").beat("1,3",4)
//Caixa
$: s("snare:3").beat("2,4",4)
//Prato (Disponíveis: hh:1, hh:2, hh:3)
// troque !8 por !16 para ver os 16 passos
$: s("hh:3!8").gain(0.4)
`,
  },
  {
    id: 'aula-4',
    group: 'aula',
    title: '4 · Groove',
    code: `setCps (96/60/4)

//Bumbo (números quebrados = entre os tempos)
$: s("kick:2").beat("1,1.5,2.5,2.75,3.25,4.5",4)
//Caixa
$: s("snare:3").beat("2,4",4)
//Prato
$: s("hh:3!8").gain(0.4)
//Prato Aberto (Disponíveis: oh:1, oh:2, oh:3)
$: s("oh:1").beat("3.5",4)
//Percusão (Disponíveis: perc:1, perc:2, perc:3)
$: s("perc:3").beat("2.25,2.75",4)
`,
  },
  {
    id: 'aula-5',
    group: 'aula',
    title: '5 · Sampling: fatias em ordem',
    code: `setCps (96/60/4)

// O sample é cortado em 8 fatias (1 a 8), tocadas em ordem.
// Cada fatia dura 1 compasso (loopAt(8)).
$: s("sample:5").slice(8, "1 2 3 4 5 6 7 8").loopAt(8).legato(1)

$: s("kick:2").beat("1,3",4)
$: s("snare:3").beat("2,4",4)
`,
  },
  {
    id: 'aula-6',
    group: 'aula',
    title: '6 · Sampling: reordenando',
    code: `setCps (96/60/4)

// Mesmo sample, outra ordem: as fatias viram peças de lego.
$: s("sample:5").slice(8, "5 6 7 8 5 6 7 8").loopAt(8).legato(1)

$: s("kick:2").beat("1,1.5,2.5,2.75,3.25,4.5",4)
$: s("snare:3").beat("2,4",4)
$: s("hh:3!8").gain(0.4)
`,
  },

  // ---------------------------------------------------------------- PADRÃO
  {
    id: 'batida-completa',
    group: 'padrao',
    title: 'Batida completa',
    code: `//Define o BPM (Batidas/Minuto/Intervalo)
setCps (100/60/4)

//Bumbo (Disponíveis: kick:1, kick:2, kick:3)
$: s("kick:2").beat("1,1.5,2.5,2.75,3.25,4.5",4)._scope()
//Caixa (Disponíveis: snare:1, snare:2, snare:3)
$: s("snare:3").beat("2,4",4)._punchcard()
//Prato (Disponíveis: hh:1, hh:2, hh:3)
$: s("hh:3!8").gain(0.4)

//Prato Aberto (Disponíveis: oh:1, oh:2, oh:3)
$: s("oh:1").beat("1,3.5",4)._punchcard()
//Percusão (Disponíveis: perc:1, perc:2, perc:3)
$: s("perc:3").beat("2",4)._punchcard()
//Sample (Disponíveis: sample:1, sample:2, sample:3 (Difícil), sample:4 (Difícil), sample:5)
$: s("sample:2").slice(8, "1 2 3 4 5 6 7 8").loopAt(8).legato(1)._scope()
//Atmosfera (Disponíveis: atm:1)
$: s("atm:1").loopAt(8).gain(0.5)._scope()
`,
  },
  {
    id: 'livre',
    group: 'padrao',
    title: 'Em branco',
    code: `setCps (96/60/4)

$: s("kick:1").beat("1,3",4)
`,
  },
];

// ---------------------------------------------------------------- EXPERIMENTAIS
// Trazidos do strudel.cc. Números convertidos para a contagem a partir de 1
// (ex.: swpad:3 → swpad:4, .n(1) → .n(2), .beat(2,32) → .beat(3,32)),
// para soarem igual ao original.
projects.push(
  {
    id: 'exp-breaks',
    group: 'experimental',
    title: 'Breaks + pad (170 BPM)',
    code: `// Experimental — breakbeat picotado com pad e pulso FM
setGainCurve (x => Math.pow(x,2))

samples('github:switchangel/breaks')
samples('github:switchangel/pad')
//samples('github:switchangel/uzu-drumkit')

setCps(170/60/4)

$: s("breaks/2").fit().scrub(irand(8).div(16).seg(8).rib("<4 22>",1))
  .almostNever(ply("2 | 4")).scope().gain(slider(1,0.1,1)).n(2)

$: s("swpad:4")

$: s("pulse").orbit(4).seg(slider(1,1,32)).dec(.1).fm(time).fmh(time)._scope().gain(0.6)
`,
  },
  {
    id: 'exp-supersaw',
    group: 'experimental',
    title: 'Baixo + supersaw (140 BPM)',
    code: `// Experimental — bumbo com ducking, baixo em escala menor e supersaw
setCps(140/60/4)

$: s("sbd!4")._scope().duck("2:3:4").duckattack(.2).duckdepth(0.9)

//snare four on the floor
_$: s("sd").gain(0.8).beat("1,3",4).bank("9000")

//contra tempo
$: s("[~ hh]!4").bank("YamahaRy30").gain(0.6)

// //bass
$bass: n(irand(12).sub(7).seg(16)).scale("c:minor").s("sawtooth").lpf(300).lpenv(slider(1,1,5)).distort("2.2:.3")
  .lpq(12).orbit(2).rib(32,1)._pianoroll().gain(10)
//brass
$: s("supersaw").detune(1).rel(5).beat(3,32).slow(2).orbit(2).fmh(2.04).room(1).roomsize(6).gain(0.5)

$: s("pulse").orbit(4).seg(16).dec(.1).fm(time).fmh(time)._scope().gain(0.6)
`,
  },
);

export const groups = [
  { id: 'vazio', label: 'Projeto vazio' },
  { id: 'aula', label: 'Projetos de aula' },
  { id: 'padrao', label: 'Projetos padrão' },
  { id: 'experimental', label: 'Experimentais' },
];
