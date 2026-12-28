// Куча снега. Мышь сметает его крупинками, за 14 секунд он нарастает снова, и сперва быстро, потом всё медленнее.
// Числа и правила те же, что в Phencord. Глубина у каждого столбика своя, от 0 до 1.
import { PLACES } from './snow-stages';
import type { SnowStages } from './snow-stages';

const GROW_S = 14;
// С такой скоростью крутой снег осыпается в стороны, квадратных точек в секунду.
const SLIDE = 3;
// Мышь сметает столько точек в обе стороны, и на такой доле от них не оставляет ничего.
const BRUSH = 18;
const BARE = 0.3;
// Настолько близко к снегу мышь его уже задевает.
const REACH = 3;
// Меньшую разницу глубины не видно.
const ALIKE = 1 / 112;
const UNSEEN = 1 / 200;

// Столько крупинок летит самое большее. Рисует их один лист, поэтому их больше, чем в Phencord, где у каждой свой слой.
const MOST_GRAINS = 240;
// Столько квадратных точек снега уходит в среднем на крупинку. Когда в воздухе их уже много, до CROWDED раз больше,
// иначе весь запас ушёл бы на начало длинного взмаха, а под его конец снег исчезал бы молча.
const SNOW_OF_A_GRAIN = 5;
const CROWDED = 4;
const GRAVITY = 300;
// Какую часть скорости мыши получает снег и сколько он получает самое большее.
const PUSH = 0.16;
const FASTEST_PUSH = 90;

type Point = readonly [number, number];

export interface Grain {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  fades: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(Math.max(value, low), high);
const missing = (depth: number): number => Math.sqrt(Math.max(1 - depth, 0));
const pushed = (way: number, time: number): number => clamp((way / Math.max(time, 1 / 240)) * PUSH, -FASTEST_PUSH, FASTEST_PUSH);

export class Pile {
  readonly depths: Float32Array;
  grains: Grain[] = [];
  readonly #stages: SnowStages;

  constructor(stages: SnowStages) {
    this.#stages = stages;
    this.depths = new Float32Array(stages.columns.length);
  }

  get full(): boolean {
    return this.depths.every((depth) => depth >= 1);
  }

  fill(): void {
    this.depths.fill(1);
    this.grains = [];
  }

  grow(time: number): void {
    const part = time / GROW_S;
    this.depths.forEach((depth, i) => {
      this.depths[i] = 1 - Math.max(missing(depth) - part, 0) ** 2;
    });
    this.#slide(time);
  }

  // Через сколько секунд разницу станет видно. Перед самым концом она мала, тогда ждём, пока снег не вырастет весь.
  wait(): number {
    const { depths } = this;
    let [fastest, longest] = [0, 0];
    depths.forEach((here, i) => {
      const slides = SLIDE * PLACES ** 2 * ((depths[i - 1] ?? here) + (depths[i + 1] ?? here) - 2 * here);
      fastest = Math.max(fastest, Math.abs((2 / GROW_S) * missing(here) + slides));
      longest = Math.max(longest, missing(here));
    });
    return Math.min(UNSEEN / fastest, longest * GROW_S);
  }

  fall(time: number): void {
    for (const grain of this.grains) {
      grain.vy += GRAVITY * time;
      grain.x += grain.vx * time;
      grain.y += grain.vy * time;
      grain.alpha -= grain.fades * time;
    }
    this.grains = this.grains.filter(({ alpha }) => alpha > 0);
  }

  // Мышь прошла от одной точки до другой. Отвечает, задела ли она снег.
  sweep(from: Point, to: Point, time: number): boolean {
    const [wayX, wayY] = [to[0] - from[0], to[1] - from[1]];
    const push = [pushed(wayX, time), pushed(wayY, time)] as const;
    const steps = clamp(Math.ceil(Math.hypot(wayX, wayY) / 3), 1, 2000);
    const brush = BRUSH * PLACES;
    let swept = false;
    for (let step = 1; step <= steps; step++) {
      const [middle, down] = this.#stages.find([from[0] + (wayX * step) / steps, from[1] + (wayY * step) / steps]);
      if (down > this.#stages.lowest || !this.#touches(middle, down, brush)) continue;
      const taken = this.#take(push, Math.ceil(middle - brush), Math.floor(middle + brush), (at) => {
        const part = clamp((Math.abs(at - middle) / brush - BARE) / (1 - BARE), 0, 1);
        return part * part * (3 - 2 * part);
      });
      swept ||= taken;
    }
    return swept;
  }

  // Маленькую кучу стряхивают всю сразу.
  drop(way: number, time: number): boolean {
    return this.#take([pushed(way, time), 0], 0, this.depths.length - 1, () => 0);
  }

  #touches(middle: number, down: number, brush: number): boolean {
    return [-0.8, 0, 0.8].some((side) => {
      const at = Math.round(middle + side * brush);
      const depth = this.depths[at] ?? 0;
      if (depth === 0) return false;
      const { crest, ground } = this.#stages.columns[at]!;
      return down >= ground - (ground - crest) * depth - REACH;
    });
  }

  #take(push: Point, first: number, last: number, keep: (at: number) => number): boolean {
    const { depths, grains } = this;
    const { columns } = this.#stages;
    let [loose, taken] = [0, false];
    for (let at = Math.max(first, 0); at <= Math.min(last, depths.length - 1); at++) {
      const depth = depths[at]!;
      const left = Math.min(depth, keep(at));
      // Под самой мышью не остаётся ничего, иначе остатки отросли бы точками.
      if (depth === 0 || (left > 0 && depth - left < ALIKE)) continue;
      depths[at] = left;
      taken = true;
      loose += ((depth - left) * (columns[at]!.ground - columns[at]!.crest)) / PLACES;
      while (grains.length < MOST_GRAINS) {
        const price = SNOW_OF_A_GRAIN * (1 + ((CROWDED - 1) * grains.length) / MOST_GRAINS);
        if (loose <= price * Math.random() * 2) break;
        loose -= price;
        const [x, y] = this.#stages.inside(at, left + (depth - left) * Math.random());
        grains.push({
          x,
          y,
          vx: push[0] * (0.4 + Math.random()) + 44 * (Math.random() - 0.5),
          vy: push[1] * 0.3 - 46 * Math.random(),
          radius: 0.6 + 1.3 * Math.random() * Math.random(),
          alpha: 1,
          fades: 1.1 + 0.9 * Math.random()
        });
      }
    }
    return taken;
  }

  // Крутой снег понемногу осыпается в обе стороны.
  #slide(time: number): void {
    const { depths } = this;
    const way = SLIDE * PLACES ** 2 * time;
    const rounds = clamp(Math.ceil(way / 0.25), 1, 40);
    const part = Math.min(way / rounds, 0.25);
    for (let round = 0; round < rounds; round++) {
      let before = depths[0]!;
      depths.forEach((here, i) => {
        depths[i] = here + part * (before + (depths[i + 1] ?? here) - 2 * here);
        before = here;
      });
    }
  }
}
