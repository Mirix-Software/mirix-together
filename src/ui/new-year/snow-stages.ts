// Как выглядит снег, пока его мало. Сначала тонкий слой вдоль края, потом неровные холмики, последними отрастают
// подтёки. Всё это тот же контур из shapes.ts, только сжатый к краю, на котором снег лежит. Стадии как в Phencord.

type Point = readonly [number, number];

// Край, на котором лежит снег. Место на нём это сколько точек пройдено вдоль и сколько отступили вниз, внутрь панели.
export interface Edge {
  // Контур полного снега.
  d: string;
  along(point: Point): Point;
  back(place: Point): Point;
  // Где сам край, если считать от прямой.
  ground(along: number): number;
}

// Столбиков на точку.
export const PLACES = 2;
// Насколько вершины неровные и с какой глубины появляются подтёки.
const UNEVEN = 0.3;
const DRIPS = 0.2;
// Снег чуть заходит на край, иначе между ними видна щель.
const OVERLAP = 0.4;
// На столько отрезков делим каждую кривую контура.
const PARTS = 24;

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);

// Верх панели со скруглёнными углами.
export const flat = (d: string, width: number, radius: number): Edge => ({
  d,
  along: (point) => point,
  back: (place) => place,
  ground: (along) => radius - Math.sqrt(radius ** 2 - Math.max(radius - along, radius - (width - along), 0) ** 2)
});

// Круглая кнопка с серединой в нуле. Снег на ней растёт от середины наружу.
export const round = (d: string, radius: number): Edge => ({
  d,
  along: ([x, y]) => [Math.atan2(y, x) * radius, radius - Math.hypot(x, y)],
  back: ([along, down]) => [Math.cos(along / radius) * (radius - down), Math.sin(along / radius) * (radius - down)],
  ground: () => 0
});

// От -1 до 1, холм примерно на каждую единицу длины. Всегда одно и то же, у каждого kind своё.
function noise(x: number, kind: number): number {
  const first = Math.floor(x);
  const part = x - first;
  const height = (number: number): number => {
    let d = Math.imul((number + Math.imul(kind, 7919)) ^ 0x9E3779B9, 0x85EBCA6B);
    d = Math.imul(d ^ (d >>> 13), 0xC2B2AE35);
    return ((d ^ (d >>> 16)) >>> 8) / 2 ** 24;
  };
  const here = height(first);
  return (here + (height(first + 1) - here) * part * part * (3 - 2 * part)) * 2 - 1;
}

function trace(d: string): Point[] {
  const numbers = (d.match(/-?[\d.]+/g) ?? []).map(Number);
  const points: Point[] = [[numbers[0]!, numbers[1]!]];
  for (let i = 2; i < numbers.length; i += 6) {
    const [x0, y0] = points.at(-1)!;
    const [x1, y1, x2, y2, x3, y3] = numbers.slice(i, i + 6) as [number, number, number, number, number, number];
    for (let part = 1; part <= PARTS; part++) {
      const t = part / PARTS;
      const u = 1 - t;
      const [a, b, c, e] = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
      points.push([a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3]);
    }
  }
  return points;
}

interface Column {
  along: number;
  // Верх полного снега, край под ним и низ подтёка.
  crest: number;
  ground: number;
  foot: number;
  uneven: number;
}

export class SnowStages {
  readonly columns: Column[];
  // Ниже этого снега не бывает.
  readonly lowest: number;
  readonly #edge: Edge;
  readonly #start: number;
  readonly #step: number;
  readonly #deepest: number;

  constructor(edge: Edge) {
    this.#edge = edge;
    const points = trace(edge.d).map(edge.along);
    const [start, end] = [Math.min(...points.map(([along]) => along)), Math.max(...points.map(([along]) => along))];
    // Первый и последний столбик стоят ровно на концах, там контур сходится в точку.
    const count = Math.round((end - start) * PLACES) + 1;
    const step = (end - start) / (count - 1);
    const place = (along: number): number => (along - start) / step;
    const hill = clamp((end - start) / 7, 9, 64);
    const [crests, feet] = [new Array<number>(count).fill(Infinity), new Array<number>(count).fill(-Infinity)];
    points.forEach(([a, high], i) => {
      const [b, low] = points[(i + 1) % points.length]!;
      const [from, to] = [place(a), place(b)];
      // Без этой малости крайние столбики терялись бы на округлении.
      for (let at = Math.ceil(Math.min(from, to) - 1e-6); at <= Math.floor(Math.max(from, to) + 1e-6); at++) {
        const down = high + (low - high) * clamp((at - from) / (to - from) || 0, 0, 1);
        crests[at] = Math.min(crests[at]!, down);
        feet[at] = Math.max(feet[at]!, down);
      }
    });
    this.#start = start;
    this.#step = step;
    this.columns = crests.map((crest, i) => {
      const [p, foot] = [i * step, feet[i]!];
      const along = start + p;
      return {
        along,
        crest,
        foot,
        ground: clamp(edge.ground(along) + OVERLAP, crest, foot),
        uneven: clamp(0.78 * noise(p / hill, 0) + 0.4 * noise(p / (hill * 0.37), 1), -1, 1) * UNEVEN
      };
    });
    this.#deepest = Math.max(...this.columns.map(({ foot, ground }) => foot - ground));
    this.lowest = Math.max(...feet);
  }

  // Номер столбика под точкой и насколько она ниже края. Номер бывает дробным и за концами снега.
  find(point: Point): Point {
    const [along, down] = this.#edge.along(point);
    return [(along - this.#start) / this.#step, down];
  }

  // Точка в толще снега над краем. part - какая это доля полной высоты.
  inside(at: number, part: number): Point {
    const { along, crest, ground } = this.columns[at]!;
    return this.#edge.back([along, ground - (ground - crest) * part]);
  }

  // Контур снега, у каждого столбика своя глубина.
  outline(depths: ArrayLike<number>): string {
    const [top, bottom]: [string[], string[]] = [[], []];
    const dot = (along: number, down: number): string => {
      const [x, y] = this.#edge.back([along, down]);
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    };
    this.columns.forEach(({ along, crest, ground, foot, uneven }, i) => {
      const depth = depths[i]!;
      // Столько самого длинного подтёка ещё не показалось из-за края.
      const behind = this.#deepest * (1 - Math.max((depth - DRIPS) / (1 - DRIPS), 0));
      top.push(dot(along, ground - (ground - crest) * (depth + uneven * depth * (1 - depth))));
      bottom.push(dot(along, ground + Math.max(foot - ground - behind, 0)));
    });
    return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
  }
}
