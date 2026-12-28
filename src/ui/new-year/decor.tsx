// Наряд панели и кнопки: снег на краях, гирлянда под ним и снегопад за текстом. На нажатия ничего из этого не отвечает.
import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePanel } from '../context';
import { LyingSnow } from './lying-snow';
import { HOOKS, LAMPS, PANEL_SNOW, PILL_SNOW, WIRE } from './shapes';
import { flat, round } from './snow-stages';
import { snowfall } from './snowfall';
import type { Edge } from './snow-stages';
import type { ReactElement } from 'react';

interface Drift {
  id: string;
  box: string;
  edge: Edge;
  // Где снег белый и где он голубеет до конца, сверху вниз.
  light: readonly [number, number];
  // Лежит на кнопке. Её коснулись, и он падает весь.
  small?: boolean;
}
const ON_PANEL: Drift = { id: 'on-panel', box: '0 -18 330 32', edge: flat(PANEL_SNOW, 330, 26), light: [-12, 10] };
const ON_PILL: Drift = { id: 'on-pill', box: '-35 -35 70 70', edge: round(PILL_SNOW, 26), light: [-29, -8], small: true };

// Просят ли в системе поменьше движения.
function useCalm(): boolean {
  const [query] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'));
  return useSyncExternalStore((changed) => {
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  }, () => query.matches);
}

// shown - видно ли сейчас накладку. Пока её нет, снег не работает.
function Snow({ id, box, edge, light, small = false, shown }: Drift & { shown: boolean }): ReactElement {
  const svg = useRef<SVGSVGElement>(null);
  const grains = useRef<HTMLCanvasElement>(null);
  const snow = useRef<LyingSnow>(null);
  const calm = useCalm();

  useEffect(() => {
    const el = svg.current!;
    const lying = new LyingSnow(el, grains.current!, edge, small ? el.parentElement : null);
    snow.current = lying;
    return () => lying.destroy();
  }, [edge, small]);
  useEffect(() => snow.current?.show(shown, calm), [shown, calm]);

  return (
    <>
      <svg ref={svg} className={`snow ${id}`} viewBox={box} aria-hidden="true">
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={light[0]} y2={light[1]}>
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#cfdff5" />
        </linearGradient>
        <path fill={`url(#${id})`} />
      </svg>
      <canvas ref={grains} className={`grains from-${id}`} width="0" height="0" aria-hidden="true" />
    </>
  );
}

export const PanelSnow = memo(({ shown }: { shown: boolean }) => <Snow {...ON_PANEL} shown={shown} />);
export const PillSnow = memo(({ shown }: { shown: boolean }) => <Snow {...ON_PILL} shown={shown} />);

// Горят лампочки тех, кто сейчас в комнате. Зашёл друг, загорелась ещё одна. Вне комнаты горят все.
export function Garland(): ReactElement {
  const { panel, sync } = usePanel();
  const { people } = sync.view;
  return (
    <svg className="garland" viewBox="0 0 330 46" aria-hidden="true">
      {LAMPS.map(({ color }, i) => (
        <radialGradient key={color} id={`glow-${i}`}>
          <stop offset=".25" stopColor={color} stopOpacity=".5" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      ))}
      <path className="wire" d={WIRE} />
      {HOOKS.map(([x, y, turn], i) => {
        const kind = i % LAMPS.length;
        const { d, middle, color } = LAMPS[kind]!;
        const lit = !panel.joined || people[i]?.online === true;
        return (
          <g key={x} className={lit ? 'lamp lit' : 'lamp'} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <circle cy="9.6" r="16" fill={`url(#glow-${kind})`} />
            <rect x="-2.6" y="-1.6" width="5.2" height="5" rx="1.5" />
            <path d={d} style={{ color }} transform={`translate(0 9.8) scale(.235) translate(${-middle[0]} ${-middle[1]})`} />
          </g>
        );
      })}
    </svg>
  );
}

// Движется обёртка, а не сам рисунок. Поворот и сдвиг svg Chrome видеокарте не отдаёт и считает на странице.
//
// Движения не в стилях по той же причине. React слушает animationiteration, и на каждом круге каждого хлопья Chrome
// будил бы страницу ради этого события. У animate таких событий нет.
export const Snowfall = memo(({ shown }: { shown: boolean }) => {
  const [flakes] = useState(snowfall);
  const sky = useRef<HTMLDivElement>(null);
  const moves = useRef<Animation[]>([]);
  const calm = useCalm();

  useEffect(() => {
    moves.current = flakes.flatMap((flake, i) => flake.moves.map((move) => sky.current!.children[i]!.animate(...move)));
    return () => moves.current.forEach((move) => move.cancel());
  }, [flakes]);
  useEffect(() => moves.current.forEach((move) => (shown && !calm ? move.play() : move.pause())), [shown, calm]);

  return (
    <div ref={sky} className="fall" aria-hidden="true">
      {flakes.map(({ d, box, style }, i) => <i key={i} style={style}><svg viewBox={box}><path d={d} /></svg></i>)}
    </div>
  );
});
