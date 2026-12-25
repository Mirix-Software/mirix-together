// Стили новогоднего вида. Идут следом за PANEL_CSS и действуют, только пока у накладки есть класс festive.
import { FALL, FORMING_MS } from './shapes';

// Снег идёт рывками по 24 в секунду. Глазу всё равно, а видеокарте не нужно на каждый кадр заново размывать видео.
const FPS = 24;
const FAR_S = 20;
const NEAR_S = 12;

export const NEW_YEAR_CSS = `
  .flake {
    flex: none; width: 24px; height: 24px; margin: 0 -5px 0 -4px; padding: 0; border-radius: 50%; background: none;
    display: flex; align-items: center; justify-content: center; color: rgba(255, 255, 255, .6);
  }
  .flake:hover { background: rgba(255, 255, 255, .16); color: #fff; }
  .flake svg { transition: rotate .5s cubic-bezier(.3, 1.4, .5, 1); }
  .flake[aria-pressed="true"] { color: rgba(255, 255, 255, .86); }
  .flake[aria-pressed="true"] svg { rotate: 60deg; }

  /* Снег лежит на краю снаружи, поэтому панель больше не обрезает то, что внутри. Скругление держит само содержимое. */
  .festive .panel { overflow: visible; }
  .festive .panel-body { position: relative; border-radius: inherit; padding-top: 46px; }
  .snow { position: absolute; pointer-events: none; animation: appear .3s ease-out; }
  .on-panel { left: 0; top: -18px; width: 330px; height: 32px; z-index: 1; filter: drop-shadow(0 1.5px 2px rgba(20, 16, 60, .32)); }
  .on-pill { left: -9px; top: -9px; width: 70px; height: 70px; filter: drop-shadow(0 1px 1.5px rgba(20, 20, 60, .35)); }

  .garland { position: absolute; left: 0; top: 0; width: 330px; height: 46px; pointer-events: none; animation: appear .3s ease-out; }
  .wire { fill: none; stroke: rgba(10, 8, 24, .72); stroke-width: 1.6; }
  .lamp rect { fill: #0d0a1c; }
  .lamp circle { opacity: 0; transition: opacity .7s ease-out; }
  .lamp path { fill: #fff; opacity: .26; transition: fill .5s ease-out, opacity .5s ease-out; }
  .lamp.lit circle { opacity: 1; }
  .lamp.lit path { fill: currentColor; opacity: 1; }

  .fall { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; pointer-events: none; }
  .fall svg {
    position: absolute; left: -30px; top: -${FALL + 30}px; width: 390px; height: calc(100% + ${FALL + 60}px);
    fill: #fff; stroke: none;
  }
  .fall path { fill: none; stroke: #fff; stroke-width: 1; stroke-linecap: round; opacity: .8; }
  .far { opacity: .42; rotate: 4deg; animation: fall ${FAR_S}s steps(${FAR_S * FPS}) infinite; }
  .near { opacity: .62; rotate: -3deg; animation: fall ${NEAR_S}s steps(${NEAR_S * FPS}) infinite; }
  @keyframes fall { to { transform: translateY(${FALL}px); } }
  .panel:not(.open) .fall svg, .overlay.idle .fall svg { animation-play-state: paused; }

  .snowball { flex: none; width: 24px; height: 24px; margin: 0 -3px 0 -4px; padding: 2px; border-radius: 50%; background: none; }
  .snowball:hover { background: rgba(255, 255, 255, .17); }
  .snowball svg { display: block; transition: scale .18s ease-out; }
  .snowball:hover svg { scale: 1.12; }
  .snowball:disabled { opacity: 1; background: none; }
  /* На месте брошенного лепится новый. */
  .snowball.thrown svg { animation: form ${FORMING_MS}ms ease-out; }
  @keyframes form { 0%, 14% { scale: 0; } }
  .flying { position: absolute; right: 11px; top: 14px; pointer-events: none; animation: across .36s linear forwards, gone 0s .36s forwards; }
  .flying svg { display: block; animation: over .36s linear; }
  @keyframes across { to { translate: var(--way); } }
  @keyframes over {
    0% { animation-timing-function: ease-out; }
    45% { transform: translateY(-12px) rotate(-90deg); animation-timing-function: ease-in; }
    100% { transform: rotate(-200deg); }
  }
  @keyframes gone { to { visibility: hidden; } }
  /* Снег на кружке с буквой друга. */
  .snowed { position: absolute; left: 10px; top: 9px; pointer-events: none; opacity: 0; animation: snowed 1.14s .34s; }
  .snowed svg { display: block; width: 30px; height: 30px; }
  @keyframes snowed {
    0% { opacity: 1; scale: .6; }
    12% { scale: 1.16; }
    22% { scale: 1; }
    55% { opacity: 1; translate: 0 0; }
    100% { opacity: 0; translate: 0 7px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .fall svg, .flying, .flying svg { animation: none; }
    .flying { visibility: hidden; }
    .flake svg { transition: none; }
  }
`;
