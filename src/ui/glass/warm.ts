// Первая встреча со стеклом. Под каждый новый вид размытия видеокарта собирает программу, до двух десятых
// секунды, и всё это время стоит вся картинка вместе с видео. Вид зависит от размера стекла и от того, далеко ли
// край окна, так что без подготовки панель запиналась бы, вылетая из кнопки и там, где её впервые ведут к плееру.
// Поэтому сразу после загрузки страницы, пока видео ещё нет, на пару кадров ставим почти невидимые стёкла в
// разные места окна, во все размеры полёта, и такую же панель с вопросом поверх. Всё собирается разом, и
// браузер помнит это дальше сам.
import { PANEL_CSS, SMALLEST } from '../styles';
import { lens } from './lens';
import { LARGE, SMALL } from './numbers';
import { canBend } from './use-glass';

const SURFACES = [
  { width: 330, height: 384, radius: 26, material: LARGE },
  { width: 52, height: 52, radius: 26, material: SMALL }
];
const PLACES = [[1, 1], [0.5, 0.5], [0, 0], [0.5, 1], [1, 0.5], [0, 0.5], [0.5, 0]] as const;
// Размеры на пути из кнопки и обратно. Соседние отличаются на пятую часть, программы у них общие.
const STEPS = 16;
const FLIGHT = Array.from({ length: STEPS }, (_, i) => SMALLEST ** ((i + 1) / STEPS));

function box(className: string, css: string, ...children: Array<Node | string>): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  el.style.cssText = css;
  el.append(...children);
  return el;
}

export function warmUp(root: ShadowRoot): void {
  if (!canBend()) return;
  const style = document.createElement('style');
  style.textContent = PANEL_CSS;
  const lenses = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lenses.setAttribute('class', 'lenses');
  const stage = box('', '', style, lenses);
  for (const { width, height, radius, material } of SURFACES) {
    const filter = lens(`mirix-warm-${width}`, width, height, radius, material);
    lenses.append(filter);
    const glass = `--lens: blur(${material.blur}px) url(#${filter.id}); width: ${width}px; height: ${height}px; border-radius: ${radius}px;`;
    for (const [x, y] of PLACES) {
      const left = Math.round((innerWidth - width) * x);
      const top = Math.round((innerHeight - height) * y);
      stage.append(box('glass copy', `${glass} left: ${left}px; top: ${top}px;`));
      // Летает только панель. Край и середина окна дают все виды размытия, остальные места их повторяют.
      if (material !== LARGE || x !== y || x === 0) continue;
      for (const scale of FLIGHT) {
        stage.append(box('glass copy', `${glass} left: ${left}px; top: ${top}px; transform: scale(${scale});`));
      }
    }
    if (material === LARGE) {
      stage.append(box('panel glass warm', `${glass} right: 24px; bottom: 88px;`, box('panel-body', '', 'Mirix'), box('dialog', '', 'Mirix')));
    }
  }
  root.append(stage);
  requestAnimationFrame(() => requestAnimationFrame(() => stage.remove()));
}
