// Линза: SVG-фильтр для backdrop-filter. Умеет это только Chromium, остальным достаётся простое размытие
// из styles.ts.
//
// Тон и сдвиг считает видеокарта, страница в этом не участвует. От нас нужна карта сдвигов, картинка
// размером с панель: красный говорит, куда взять точку по горизонтали, зелёный по вертикали, середина
// значит «на месте». Пересчитываем её, только когда у панели сменился размер.
import { BEND, BEND_STEP } from './numbers';
import type { Material } from './numbers';

const SVG = 'http://www.w3.org/2000/svg';
const STILL = 127.5;
const LUMA = '0.2126 0.7152 0.0722 0 0';

function bendAt(depth: number, limit: number): number {
  const at = Math.max(0, depth / BEND_STEP - 0.5);
  const i = Math.floor(at);
  const [near, far] = [BEND[i], BEND[i + 1]];
  if (near === undefined || far === undefined) return 0;
  return Math.min(limit, near + (far - near) * (at - i));
}

// Карта сдвигов скруглённого прямоугольника. Середина ровная, считаем только полосы вдоль краёв. У панели
// карта вдвое мельче её самой: сдвиг меняется плавно, а копию карты браузер отдаёт видеокарте на каждый кадр.
function bendMap(width: number, height: number, radius: number, limit: number): string {
  const shrink = Math.min(width, height) > 100 ? 2 : 1;
  const [cols, rows] = [Math.ceil(width / shrink), Math.ceil(height / shrink)];
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return '';
  ctx.fillStyle = 'rgb(128, 128, 128)';
  ctx.fillRect(0, 0, cols, rows);
  const strip = Math.min(Math.ceil(radius / shrink), Math.floor(cols / 2), Math.floor(rows / 2));

  const fill = (left: number, top: number, w: number, h: number): void => {
    if (w <= 0 || h <= 0) return;
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const fromX = ((left + x + 0.5) * width) / cols - width / 2;
        const fromY = ((top + y + 0.5) * height) / rows - height / 2;
        // Насколько точка зашла за центры угловых скруглений.
        const overX = Math.abs(fromX) - (width / 2 - radius);
        const overY = Math.abs(fromY) - (height / 2 - radius);
        const inCorner = overX > 0 && overY > 0;
        const reach = inCorner ? Math.hypot(overX, overY) : Math.max(overX, overY);
        const share = bendAt(Math.max(0, radius - reach), limit) / limit;
        const [normX, normY] = inCorner ? [overX / reach, overY / reach] : overX > overY ? [1, 0] : [0, 1];
        const i = (y * w + x) * 4;
        image.data[i] = STILL - STILL * share * normX * Math.sign(fromX);
        image.data[i + 1] = STILL - STILL * share * normY * Math.sign(fromY);
        image.data[i + 2] = 128;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, left, top);
  };
  fill(0, 0, cols, strip);
  fill(0, rows - strip, cols, strip);
  fill(0, strip, strip, rows - 2 * strip);
  fill(cols - strip, strip, strip, rows - 2 * strip);
  return canvas.toDataURL();
}

function node(name: string, attrs: Record<string, string | number>, children: Node[] = []): SVGElement {
  const el = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  el.append(...children);
  return el;
}

// Яркость ведём по снятой кривой, цвет сохраняем: итог = цвет * chroma + (кривая(яркость) - яркость * chroma).
// Половина добавлена и снята, чтобы промежуточная картинка не ушла ниже нуля.
function toneSteps({ tone, chroma }: Material): SVGElement[] {
  const table = tone.map((v, i) => (v / 255 - (chroma * i) / (tone.length - 1) + 0.5).toFixed(4)).join(' ');
  const curves = ['feFuncR', 'feFuncG', 'feFuncB'].map((name) => node(name, { type: 'table', tableValues: table }));
  return [
    node('feColorMatrix', { in: 'SourceGraphic', type: 'matrix', values: `${LUMA} ${LUMA} ${LUMA} 0 0 0 1 0`, result: 'luma' }),
    node('feComponentTransfer', { in: 'luma', result: 'shift' }, curves),
    node('feComposite', {
      in: 'SourceGraphic', in2: 'shift', operator: 'arithmetic', k1: 0, k2: chroma, k3: 1, k4: -0.5, result: 'toned'
    })
  ];
}

export function lens(id: string, width: number, height: number, radius: number, material: Material): SVGElement {
  const area = { x: 0, y: 0, width, height };
  return node('filter', {
    id, ...area, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB'
  }, [
    ...toneSteps(material),
    node('feImage', { ...area, href: bendMap(width, height, radius, material.bend), preserveAspectRatio: 'none', result: 'bend' }),
    node('feDisplacementMap', { in: 'toned', in2: 'bend', scale: 2 * material.bend, xChannelSelector: 'R', yChannelSelector: 'G' })
  ]);
}
