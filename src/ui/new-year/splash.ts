// Снежок в экран. Влетает, разбивается, секунду держится, сползает и тает. В снегу отпечаталось лицо Together, и сквозь
// него видно кино. Видео не останавливается, нажатия проходят насквозь.
//
// От панели он живёт отдельно. Плеер на весь экран часто лежит во фрейме чужого сайта, внутрь панель не попадёт, а
// popover браузер рисует поверх всего, что уже развёрнуто.
import { FRIEND, ME, MOUTH } from '../components/face';
import { words } from '../../words';

const NS = 'http://www.w3.org/2000/svg';
const TURN = Math.PI * 2;
// Больше разом не рисуем, видеокарта занята фильмом.
const AT_ONCE = 5;
const FLIGHT_MS = 320;
const MELT_AFTER_MS = 1700;
const MELT_MS = 900;

const CSS = `
  :host { all: initial; position: fixed; inset: 0; width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
  .hit { position: absolute; }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .from {
    position: absolute; left: 50%; top: 94%; translate: -50% 0; padding: 9px 16px; border-radius: 19px;
    background: rgba(38, 26, 66, .93); box-shadow: inset 0 .5px 0 rgba(255, 255, 255, .4), 0 6px 20px rgba(0, 0, 0, .25);
    color: #fff; font: 500 14px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', Roboto, sans-serif;
    white-space: nowrap; max-width: 90vw; overflow: hidden; text-overflow: ellipsis; -webkit-font-smoothing: antialiased;
  }
`;

// Прозрачный лист поверх страницы. Есть, только пока на нём лежит снег.
let sheet: { host: HTMLElement; root: ShadowRoot } | null = null;
let made = 0;

const between = (from: number, to: number): number => from + Math.random() * (to - from);

function svg(tag: string, attributes: Record<string, string | number>, ...children: Node[]): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

// Комочки вокруг середины, у каждого свой угол, расстояние и размер.
function specks(count: number, distance: () => number, radius: () => number, more: () => Record<string, number> = () => ({})): SVGElement[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + between(-0.4, 0.4)) / count) * TURN;
    const far = distance();
    return svg('circle', { cx: Math.cos(angle) * far, cy: Math.sin(angle) * far, r: radius(), ...more() });
  });
}

// Сам ком, радиус примерно сто. Лицо вырезано насквозь, у выреза видна синеватая толща снега.
function ball(): SVGElement {
  // Снежков на экране бывает несколько, и у каждого свои вырезы.
  made += 1;
  const id = (name: string): string => `${name}-${made}`;
  const lumps = [svg('circle', { r: 92 }), ...specks(21, () => between(85, 94), () => between(13, 26))];
  const face = (x: number, y: number): SVGElement => svg('g', { transform: `translate(${x} ${y}) rotate(-9) scale(1.12) translate(-50 -47)` },
    ...[ME, FRIEND, MOUTH].map((d) => svg('path', { d })));
  const around = { x: -200, y: -200, width: 400, height: 400, maskUnits: 'userSpaceOnUse' };
  const all = { x: -200, y: -200, width: 400, height: 400, fill: '#fff' };
  const snow = svg('radialGradient', { id: id('light'), gradientUnits: 'userSpaceOnUse', cx: -26, cy: -34, r: 150 },
    ...[['.3', '#fff'], ['.78', '#e4eefb'], ['1', '#c9dbf4']].map(([offset, color]) => svg('stop', { offset: offset!, 'stop-color': color! })));
  return svg('svg', { viewBox: '-150 -150 300 300' },
    svg('defs', {},
      snow,
      svg('filter', { id: id('shade'), x: '-20%', y: '-20%', width: '140%', height: '150%' },
        svg('feDropShadow', { dx: 0, dy: 5, stdDeviation: 7, 'flood-color': '#160f3a', 'flood-opacity': 0.34 })),
      svg('clipPath', { id: id('lump') }, ...lumps.map((lump) => lump.cloneNode() as SVGElement)),
      svg('mask', { id: id('deep'), ...around }, svg('rect', all), face(0, 0)),
      svg('mask', { id: id('top'), ...around }, svg('rect', all), face(1.6, 4.5))),
    svg('g', { filter: `url(#${id('shade')})` },
      svg('g', { mask: `url(#${id('deep')})` }, svg('g', { fill: '#b4c9ea', transform: 'translate(1.5 5)' }, ...lumps.map((lump) => lump.cloneNode()))),
      svg('g', { mask: `url(#${id('top')})` },
        svg('g', { fill: `url(#${id('light')})` }, ...lumps),
        svg('g', { fill: '#cddef6', 'clip-path': `url(#${id('lump')})` },
          ...specks(30, () => Math.sqrt(Math.random()) * 92, () => between(2, 8), () => ({ opacity: between(0.25, 0.65) }))))));
}

// То, что отлетело при ударе.
function crumbs(): SVGElement {
  return svg('svg', { viewBox: '-150 -150 300 300' },
    svg('g', { fill: '#eef5ff' }, ...specks(90, () => between(98, 118) + Math.random() ** 2 * 62, () => between(0.6, 3.4), () => ({ opacity: between(0.45, 1) }))),
    ...specks(9, () => between(118, 150), () => between(3.5, 8.5)).flatMap((lump) => {
      const [x, y, r] = ['cx', 'cy', 'r'].map((name) => Number(lump.getAttribute(name))) as [number, number, number];
      lump.setAttribute('fill', '#dbe8fa');
      return [lump, svg('circle', { cx: x + r * between(0.5, 0.9), cy: y + r * between(-0.8, 0.8), r: r * between(0.5, 0.9), fill: '#dbe8fa' })];
    }));
}

function unfold(): ShadowRoot {
  if (sheet === null) {
    const host = document.createElement('div');
    host.popover = 'manual';
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;
    root.append(style);
    document.documentElement.append(host);
    sheet = { host, root };
  } else {
    // Плеер могли развернуть уже после прошлого снежка, а выше всех лежит открытое последним.
    sheet.host.hidePopover();
  }
  sheet.host.showPopover();
  return sheet.root;
}

export function splash(name: string): void {
  if (document.hidden || (sheet !== null && sheet.root.querySelectorAll('.hit').length >= AT_ONCE)) return;
  const root = unfold();
  const [width, height] = [innerWidth, innerHeight];
  const size = Math.min(Math.max(Math.min(width, height) * 0.56, 190), 460);
  const [x, y] = [width * between(0.3, 0.7), height * between(0.3, 0.52)];

  const hit = document.createElement('div');
  hit.className = 'hit';
  hit.style.cssText = `left: ${x - size / 2}px; top: ${y - size / 2}px; width: ${size}px; height: ${size}px;`;
  const from = document.createElement('div');
  from.className = 'from';
  from.textContent = words.newYear.hit(name || words.guest);
  const [lump, dust] = [ball(), crumbs()];
  hit.append(dust, lump, from);
  root.append(hit);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hit.animate({ opacity: [0, 1] }, 200);
  } else {
    const flight = { duration: FLIGHT_MS, fill: 'backwards' } as const;
    const side = Math.random() < 0.5 ? -1 : 1;
    lump.animate({ translate: [`${side * width * 0.3}px ${height * 0.34}px`, '0 0'] }, { ...flight, easing: 'cubic-bezier(.3, .5, .6, 1)' });
    lump.animate({ scale: [0.06, 1.12], rotate: [`${side * 200}deg`, '0deg'] }, { ...flight, easing: 'cubic-bezier(.5, .1, .9, .6)' });
    const landed = { delay: FLIGHT_MS, fill: 'backwards' } as const;
    lump.animate({ scale: ['1.12', '1.07 .92', '1'] }, { delay: FLIGHT_MS, duration: 220, easing: 'ease-out' });
    dust.animate({ scale: [0.5, 1], opacity: [0, 1, 1] }, { ...landed, duration: 340, easing: 'cubic-bezier(.1, .8, .3, 1)' });
    from.animate({ opacity: [0, 1], transform: ['translateY(-8px)', 'none'] }, { ...landed, duration: 240, easing: 'ease-out' });
    dust.animate({ translate: ['0 0', `0 ${size * 0.16}px`] }, { delay: MELT_AFTER_MS, duration: MELT_MS, easing: 'ease-in' });
    // Подпись уходит первой, иначе снег сполз бы на неё.
    from.animate({ opacity: [1, 0] }, { delay: MELT_AFTER_MS - 200, duration: 250, fill: 'forwards' });
    lump.animate({ transform: ['none', `translateY(${size * 0.13}px) scale(.97, 1.09)`] }, { delay: MELT_AFTER_MS, duration: MELT_MS, easing: 'ease-in' });
  }
  hit.animate({ opacity: [1, 1, 0] }, { delay: MELT_AFTER_MS, duration: MELT_MS, fill: 'forwards' }).onfinish = () => {
    hit.remove();
    if (root.querySelector('.hit') !== null) return;
    sheet?.host.remove();
    sheet = null;
  };
}
