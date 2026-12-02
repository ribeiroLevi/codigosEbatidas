# Códigos e Batidas — contexto do projeto

App web para a **parte prática da apresentação "Códigos e Batidas"** (UFC – Conectando).
Substitui o compartilhamento de um link cru do strudel.cc por um editor Strudel em **tela dividida**
com uma **visualização rítmica simplificada**. Cada aluno usa no próprio computador; o professor usa no projetor.

## Linguagem visual (vem dos slides)

- Fundo creme `#FFFDF7`, amarelo mostarda `#E5AE07`, preto `#0B0B0B`; números em fonte condensada (Bebas Neue).
- Blocos alternam amarelo/preto por tempo (tempo 1 e 3 amarelos, 2 e 4 pretos).
- Conceitos dos slides: **4 tempos → 16 passos** (4 por tempo); onda de um sample **fatiada** em pedaços coloridos;
  sampling = **reordenar fatias** (1 2 3 4 → 1 3 2 4).
- Direção de estilo atual: claro (creme/branco + mostarda) em tudo, inclusive o editor; traços finos de 1px; controles compactos.
  As telas do modo Synth são pretas com traço amarelo.

## Decisões

- **Contagem a partir de 1 em todo o app** (diferente do strudel.cc, que começa em 0):
  `s("kick:1")` = primeiro arquivo; `.beat("2,4", 4)` = tempos 2 e 4; `.slice(8, "1 2 … 8")`.
  Os projetos usam `.beat(…, 4)` (números = tempos contados em voz alta; frações ficam entre os tempos).
  Implementado em `src/strudel-ext.js`. Código trazido do strudel.cc precisa ser convertido
  (índices de som +1, posições do `.beat` +1) para soar igual.
- **Projetos** (`src/projects.js`): "Projeto vazio" (base da aula com camadas desativadas por `_$:`),
  "Projetos de aula" (passo a passo), "Projetos padrão" e "Experimentais" (trazidos do strudel.cc).
  Manter o estilo do código da aula: comentários em português e dicas `//… (Disponíveis: kick:1, kick:2, kick:3)`.
- **Visualização** com dois modos: **Ritmo** (`src/viz.js`: contagem 1 2 3 4, grade 4×16, uma linha por som,
  painel de samples fatiados) e **Synth** (`src/synth-viz.js`: osciloscópio, espectro e XY da saída, cartões por camada
  com forma de onda calculada, ADSR e medidores). Experimentais abrem no modo Synth.
- **Metrônomo** liga/desliga durante o play; é somado ao padrão na hora de tocar, fora do código do aluno.
- **Samples** em `samples/<som>/<arquivo>`: a pasta é o nome do som, descoberta automática via `import.meta.glob`
  (`src/samples.js`). O `strudel.json` da raiz é gerado a partir dessa pasta (plugin em `vite.config.js`) para o
  strudel.cc usar `samples('github:ribeiroLevi/codigosEbatidas')`.
- **Licença AGPL-3.0** (derivado do Strudel): o código precisa continuar público.
- **Hospedagem**: GitHub Pages via Actions (`.github/workflows/deploy.yml`, publica a `main`;
  ativar em Settings → Pages → Source: GitHub Actions).

## Cuidados técnicos

- Pacotes `@strudel/*` fixados (core/draw/mini/transpiler/tonal 1.2.6; codemirror/webaudio/soundfonts 1.3.0).
- `src/widget-fix.js` corrige o `BlockWidget` do `@strudel/codemirror`: os widgets inline `_scope()`/`_punchcard()`
  corrompiam o DOM do CodeMirror durante a execução (linhas sumiam). **Ao atualizar o Strudel, testar de novo.**
- `.beat()` limita o fim do evento ao fim do compasso (senão `"4.5", 4` é descartado pelo Strudel).
- A tela de desenho global do Strudel (`#test-canvas`, usada por `.scope()`/`.pianoroll()` sem `_`) é recortada
  para ficar só sobre o editor.
- A pasta `exemplos/` (slides em PDF, com imagens de terceiros) fica fora do git.

## Como testar

`npm run dev` (http://localhost:5173) ou `npm run build && npx vite preview`. Para conferir visualmente, tocar
"Batida completa", "6 · Sampling: reordenando" e os dois experimentais; no console do navegador,
`window.__cb` expõe `editor`, `viz`.
