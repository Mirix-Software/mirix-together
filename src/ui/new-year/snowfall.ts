// Падающий снег, такой же, как в Phencord. Хлопья неровные и округлые, шести размеров, крупные ближе и падают быстрее.
// У каждого два движения. Оно падает по ветру и поворачивается вокруг точки сбоку от себя, поэтому его качает и видно
// с разных боков. Оба ведёт видеокарта, скрипт страницы в этом не участвует.
import type { CSSProperties } from 'react';

// Обломки одного снежного кома. Пара чисел это прямая сторона, дальше единицы от середины ни один угол не уходит.
type Sides = ReadonlyArray<readonly [number, number]>;
const SHARD: Sides = [[0.074, 2.122], [-1.062, 0], [-0.817, -1.046], [0.443, -1.654], [1.145, -0.462], [1.018, 0.371]];
const CHIP: Sides = [[0.567, 1.559], [-0.708, 1.331], [-1.034, 0.072], [-0.266, -1.895], [0.98, -0.766], [0.985, 0.138]];
const CRUMB: Sides = [
  [-0.149, 1.414], [-0.967, 0.559], [-0.952, -0.424], [-0.056, -1.617], [0.67, -1.161], [0.957, 0.033], [0.836, 0.865]
];
// half - от середины до дальнего угла, speed - точек в секунду.
const KINDS = [
  { half: 1.7, speed: 17, sides: SHARD }, { half: 2, speed: 22, sides: CHIP }, { half: 2.3, speed: 26, sides: CRUMB },
  { half: 2.6, speed: 31, sides: SHARD }, { half: 2.9, speed: 35, sides: CHIP }, { half: 3.2, speed: 40, sides: CRUMB }
] as const;

// Поле под самую высокую панель. Оно одно на все размеры, иначе хлопья прыгали бы, когда в комнату кто-то заходит.
const FIELD = { width: 384, height: 640 };
// Столько хлопьев одного размера на миллион квадратных точек.
const CROWD = 20;
// На сколько ветер сносит хлопье за каждую точку вниз.
const WIND = 0.12;
// Как далеко точка поворота, в долях пути за секунду, и сколько длится оборот.
const ARM = [0.2, 0.34] as const;
const TURN_S = [8, 14] as const;
const GOLDEN = 0.618033988749895;
// Углы контура скруглены этой степенью, самих точек на нём столько.
const ROUND = 7;
const DOTS = 32;

// Снег идёт шагами по 30 в секунду, и все хлопья шагают разом. Видеокарте не нужно на каждый кадр заново размывать
// видео, а на экранах в 60 и 120 кадров шаги ложатся ровно.
const FPS = 30;

export interface Flake {
  d: string;
  box: string;
  style: CSSProperties;
  // Падение и поворот.
  moves: ReadonlyArray<readonly [PropertyIndexedKeyframes, KeyframeAnimationOptions]>;
}

// Одно и то же число от 0 до 1 на один и тот же вопрос.
function dice(a: bigint, b: bigint): number {
  let x = BigInt.asUintN(64, a * 0x9E3779B97F4A7C15n + b * 0xD1B54A32D192ED03n);
  x = BigInt.asUintN(64, (x ^ (x >> 30n)) * 0xBF58476D1CE4E5B9n);
  x = BigInt.asUintN(64, (x ^ (x >> 27n)) * 0x94D049BB133111EBn);
  return Number((x ^ (x >> 31n)) >> 40n) / 2 ** 24;
}

const between = ([low, high]: readonly [number, number], part: number): number => low + (high - low) * part;

function outline(half: number, sides: Sides): string {
  const dots = Array.from({ length: DOTS }, (_, i) => {
    const [x, y] = [Math.cos((i / DOTS) * 2 * Math.PI), Math.sin((i / DOTS) * 2 * Math.PI)];
    const there = sides.reduce((sum, [right, down]) => sum + Math.max(x * right + y * down, 0) ** ROUND, 0) ** (1 / ROUND);
    return `${((x / there) * half).toFixed(2)} ${((y / there) * half).toFixed(2)}`;
  });
  return `M${dots.join('L')}Z`;
}

// Движение по кругу за столько секунд. В начале часть круга уже пройдена.
function round(time: number, done: number): KeyframeAnimationOptions {
  const steps = Math.round(time * FPS);
  const ms = (count: number): number => (count * 1000) / FPS;
  return { duration: ms(steps), delay: -ms(Math.round((done % 1) * steps)), easing: `steps(${steps})`, iterations: Infinity };
}

export function snowfall(): Flake[] {
  return KINDS.flatMap(({ half, speed, sides }, kind) => {
    const d = outline(half, sides);
    // Вокруг хлопья есть пустая точка, без неё край при повороте был бы зубчатым.
    const side = half * 2 + 2;
    // Настолько хлопье отходит от точки поворота. Столько же оно пролетает за верхним и за нижним краем.
    const out = speed * ARM[1] + half;
    const way = FIELD.height + 2 * out;
    // Часть хлопьев ветер приносит слева.
    const left = -out - WIND * (FIELD.height + out);
    const span = FIELD.width + out + WIND * out - left;
    // У каждого хлопья своя полоса по ширине, а следующее далеко от него по высоте. Ни толпы, ни дыр.
    const part = 1e6 / (CROWD * way);
    const ofKind = BigInt(kind) << 32n;
    return Array.from({ length: Math.ceil(span / part) }, (_, i): Flake => {
      const name = ofKind | BigInt(i);
      const arm = speed * between(ARM, dice(name, 2n));
      const angle = 2 * Math.PI * dice(name, 3n);
      const [right, down] = [arm * Math.cos(angle), arm * Math.sin(angle)];
      return {
        d,
        box: `${-side / 2} ${-side / 2} ${side} ${side}`,
        style: {
          width: side,
          height: side,
          left: left + (i + dice(name, 4n)) * part - WIND * out - right - side / 2,
          top: -out - down - side / 2,
          transformOrigin: `${side / 2 + right}px ${side / 2 + down}px`
        },
        moves: [
          [{ translate: ['0 0', `${WIND * way}px ${way}px`] }, round(way / speed, dice(ofKind, 0n) + 0.03 * dice(name, 1n) + i * GOLDEN)],
          [{ rotate: ['0turn', i % 2 === 0 ? '1turn' : '-1turn'] }, round(between(TURN_S, dice(name, 5n)), dice(name, 6n))]
        ]
      };
    });
  });
}
