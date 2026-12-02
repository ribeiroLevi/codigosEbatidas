// Correção para os widgets inline do Strudel (._scope(), ._punchcard() ...).
//
// No @strudel/codemirror 1.3.0, BlockWidget.eq() sempre devolve true e toDOM()
// devolve o MESMO <canvas> que já está no documento. Quando o CodeMirror
// recria um widget, o canvas é arrancado de onde o editor espera que ele
// esteja e a árvore do editor corrompe: as linhas abaixo do primeiro widget
// somem durante a execução.
//
// Aqui cada widget ganha seu próprio contêiner (o canvas é só movido para
// dentro dele) e eq() compara de verdade o id do widget.
import { BlockWidget } from '@strudel/codemirror';
import { getWidgetID } from '@strudel/transpiler';

const originalToDOM = BlockWidget.prototype.toDOM;

BlockWidget.prototype.eq = function (other) {
  return (
    other instanceof BlockWidget && getWidgetID(other.widgetConfig) === getWidgetID(this.widgetConfig)
  );
};

BlockWidget.prototype.toDOM = function () {
  const wrap = document.createElement('div');
  wrap.className = 'cb-widget';
  const el = originalToDOM.call(this);
  if (el) wrap.append(el);
  return wrap;
};

// o canvas pode ter sido recriado numa nova avaliação: garante que o
// contêiner existente receba o canvas atual
BlockWidget.prototype.updateDOM = function (dom) {
  const el = originalToDOM.call(this);
  if (el && el.parentNode !== dom) {
    dom.replaceChildren(el);
  }
  return true;
};
