# Códigos e Batidas

Editor de batidas feito com o [Strudel](https://strudel.cc), em tela dividida:

- **à esquerda**, o editor do Strudel (o mesmo motor do strudel.cc, com `$:`, `_$:`, `._punchcard()`, `._scope()`...);
- **à direita**, uma visualização rítmica simplificada no estilo dos slides da apresentação:
  - contagem grande **1 2 3 4**;
  - **4 tempos → 16 passos**, com cursor;
  - **uma linha por som** (kick, snare, hh...), acendendo nos passos em que toca;
  - **samples fatiados**: a onda original dividida em fatias e a ordem em que elas tocam (`.slice(8, "4 5 6 7 ...")`).

O painel da direita tem dois modos (botões **Ritmo | Synth**):

- **Ritmo**: a grade acima, para os projetos de aula.
- **Synth** (padrão nos projetos experimentais): osciloscópio e espectro da saída de áudio, goniômetro estéreo (XY)
  e um cartão por camada com a forma de onda calculada a partir dos parâmetros (`fm`, `lpf`, `distort`, `pw`, `detune`...),
  o envelope ADSR com o ponto andando e medidores dos parâmetros. Código em [`src/synth-viz.js`](src/synth-viz.js).

Convenção: com `setCps(BPM/60/4)`, **1 ciclo = 1 compasso = 4 tempos = 16 passos**.

**Diferença do Strudel original: aqui toda contagem começa em 1** (no strudel.cc começa em 0):

| | Este app | strudel.cc |
|---|---|---|
| primeiro arquivo de `samples/kick` | `s("kick:1")` | `s("kick:0")` |
| caixa nos tempos 2 e 4 | `.beat("2,4", 4)` | `.beat("1,3", 4)` |
| 8 fatias em ordem | `.slice(8, "1 2 3 4 5 6 7 8")` | `.slice(8, "0 1 2 3 4 5 6 7")` |

Os projetos usam `.beat(..., 4)`: os números são os tempos contados em voz alta, e números quebrados ficam entre eles (`1.5`).
A conversão fica em [`src/strudel-ext.js`](src/strudel-ext.js).

## Projetos

O menu no topo tem três grupos (definidos em [`src/projects.js`](src/projects.js)):

| Grupo | Para quê |
|---|---|
| **Projeto vazio** | base da aula, com as camadas preparadas e desativadas (`_$:`) para ir ativando ao vivo |
| **Projetos de aula** | passo a passo: pulso → caixa → chimbal → groove → sampling em ordem → sampling reordenado |
| **Projetos padrão** | exemplos prontos (batida completa, em branco) |

- O código de cada projeto fica salvo no navegador de cada aluno. **↺ Original** volta ao código inicial.
- **🔗 Link** copia um link com o código atual (para mandar para a turma).
- Os samples da pasta [`samples/`](samples/) (`kick`, `snare`, `hh`, `oh`, `perc`, `atm`, `sample`, `bass`) já vêm carregados: não precisa chamar `samples()`. Os bancos padrão do Strudel (`bd`, `sd`, `RolandTR808`...) também funcionam.

## Adicionar sons

Cada pasta em `samples/` é um som e cada arquivo é uma variação: `samples/kick/kick2.wav` → `s("kick:2")`.
Basta soltar o arquivo na pasta (ou criar uma pasta nova). Detalhes em [samples/README.md](samples/README.md).

## Atalhos

| | |
|---|---|
| `Ctrl+Enter` | tocar / atualizar |
| `Ctrl+.` | parar |
| Metrônomo | liga/desliga o clique de cada tempo (dá para usar com a música tocando) |
| ◧ ⌨ ◼ | tela dividida / só código / só visualização (projetor) |
| A− A+ | tamanho da fonte do editor |

## Desenvolvimento

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ (inclui os sons de samples/)
```

O `strudel.json` da raiz é gerado a partir de `samples/` a cada `dev`/`build`. No strudel.cc, use
`samples('github:ribeiroLevi/codigosEbatidas')` para carregar os mesmos sons.

Arquivos do app: [`src/projects.js`](src/projects.js) (projetos), [`src/viz.js`](src/viz.js) (visualização),
[`src/editor-theme.js`](src/editor-theme.js) (cores do editor), [`src/style.css`](src/style.css) (cores e layout).

A publicação no GitHub Pages é automática a cada push na `main` ([workflow](.github/workflows/deploy.yml)).
Na primeira vez é preciso ativar em **Settings → Pages → Source: GitHub Actions**.

## Licença

[AGPL-3.0](LICENSE), a mesma do Strudel, da qual este projeto deriva.
