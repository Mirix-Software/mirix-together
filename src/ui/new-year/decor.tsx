// Наряд панели и кнопки: снег на краях, гирлянда под ним и снегопад за текстом. На нажатия ничего из этого не отвечает.
import { memo } from 'react';
import { usePanel } from '../context';
import { FALL, FAR_SNOW, HOOKS, LAMPS, NEAR_FLAKES, NEAR_SNOW, PANEL_SNOW, PILL_SNOW, WIRE } from './shapes';
import type { ReactElement } from 'react';

function Snow({ id, box, d }: { id: string; box: string; d: string }): ReactElement {
  return (
    <svg className={`snow ${id}`} viewBox={box} aria-hidden="true">
      <linearGradient id={id} x2="0" y2="1">
        <stop offset=".15" stopColor="#fff" />
        <stop offset="1" stopColor="#cfdff5" />
      </linearGradient>
      <path d={d} fill={`url(#${id})`} />
    </svg>
  );
}

export const PanelSnow = memo(() => <Snow id="on-panel" box="0 -18 330 32" d={PANEL_SNOW} />);
export const PillSnow = memo(() => <Snow id="on-pill" box="-35 -35 70 70" d={PILL_SNOW} />);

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

function Layer({ name, dots, flakes = [] }: {
  name: string;
  dots: ReadonlyArray<readonly [number, number, number]>;
  flakes?: ReadonlyArray<readonly [number, number, number]>;
}): ReactElement {
  return (
    <svg className={name}>
      <pattern id={name} width="370" height={FALL} patternUnits="userSpaceOnUse">
        {dots.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
        {flakes.map(([x, y, turn]) => (
          <path key={x} transform={`translate(${x} ${y}) rotate(${turn})`} d="M0 -3.4V3.4M-2.9 -1.7L2.9 1.7M-2.9 1.7L2.9 -1.7" />
        ))}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${name})`} />
    </svg>
  );
}

export const Snowfall = memo(() => (
  <div className="fall" aria-hidden="true">
    <Layer name="far" dots={FAR_SNOW} />
    <Layer name="near" dots={NEAR_SNOW} flakes={NEAR_FLAKES} />
  </div>
));
