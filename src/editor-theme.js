// Tema do editor no estilo dos slides: fundo creme, texto preto, destaques em
// amarelo mostarda. Registrado na lista de temas do Strudel como 'codigosEBatidas'.
import { themes, settings, codemirrorSettings } from '@strudel/codemirror';
import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

export const THEME_NAME = 'codigosEBatidas';

// mesmas cores de src/style.css
const C = {
  bg: '#fffdf7',
  paper: '#f6f1e3',
  ink: '#0b0b0b',
  inkSoft: '#6d675a',
  muted: '#a39b86',
  yellow: '#e5ae07',
  yellowDeep: '#ad7d00', // mostarda um pouco mais escuro, legível sobre o creme
  yellowWash: '#f7e2a3',
  red: '#c2391f',
};

// variáveis CSS que o Strudel usa (cursor, --foreground dos _scope/_punchcard...)
const themeSettings = {
  light: true,
  background: C.bg,
  lineBackground: `${C.bg}cc`,
  foreground: C.ink,
  caret: C.ink,
  selection: C.yellowWash,
  selectionMatch: C.yellowWash,
  lineHighlight: '#f8f1dd',
  gutterBackground: C.bg,
  gutterForeground: C.muted,
};

const view = EditorView.theme(
  {
    '&': { color: C.ink, backgroundColor: C.bg },
    '.cm-content': { caretColor: C.ink, padding: '10px 0' },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: C.ink, borderLeftWidth: '2px' },
    '.cm-gutters': {
      backgroundColor: C.bg,
      color: C.muted,
      border: 'none',
      borderRight: `1px solid ${C.paper}`,
    },
    '.cm-lineNumbers .cm-gutterElement': { padding: '0 10px 0 12px' },
    '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#f8f1dd' },
    '&.cm-focused .cm-selectionBackground, & .cm-line::selection, & .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection':
      { background: `${C.yellowWash} !important` },
    '& .cm-selectionMatch': { backgroundColor: C.yellowWash },
    '.cm-matchingBracket': { backgroundColor: C.yellowWash, outline: 'none' },
  },
  { dark: false },
);

const highlight = HighlightStyle.define([
  { tag: [t.comment, t.lineComment, t.blockComment], color: C.muted, fontStyle: 'italic' },
  // strings = mini-notação ("kick:1", "0,2,4,6")
  { tag: [t.string, t.special(t.string), t.regexp], color: C.yellowDeep, fontWeight: '600' },
  // funções e métodos: s(), .beat(), .slice()
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.propertyName], color: C.ink, fontWeight: '600' },
  { tag: [t.variableName, t.definition(t.variableName)], color: C.ink },
  { tag: [t.number, t.bool, t.atom, t.null], color: C.red },
  { tag: [t.keyword, t.operator, t.labelName, t.special(t.variableName)], color: C.inkSoft },
  { tag: [t.bracket, t.paren, t.squareBracket, t.brace, t.punctuation, t.separator], color: C.muted },
  { tag: t.invalid, color: C.red },
]);

export function applyEditorTheme() {
  themes[THEME_NAME] = [view, syntaxHighlighting(highlight)];
  settings[THEME_NAME] = themeSettings;
  // o editor lê o tema salvo no momento em que é criado: já deixa o nosso
  codemirrorSettings.set({ ...codemirrorSettings.get(), theme: THEME_NAME });
  return THEME_NAME;
}
