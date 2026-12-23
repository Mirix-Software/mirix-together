// Слежение за страницей, одно на всё окно.
//
// Расширение живёт на всех сайтах подряд, и на почте или в редакторе смотреть за каждой правкой
// разметки ему незачем. Поэтому пока на странице нет ничего похожего на плеер, заглядываем раз в две
// секунды, а сразу после открытия чаще: сайты рисуют плеер чуть позже самой страницы. Нашёлся плеер -
// замечаем перемены сразу: от этого зависит, как быстро серия сменится у друга.
import { every, isVisible } from './dom';
import { playerFrame } from './player/frame';
import type { Stop } from './dom';

const IDLE_MS = 2000;
const FRESH_MS = 250;
const FRESH_FOR_MS = 10_000;
const TICK_MS = 250;
// Сайты меняют разметку пачками. Первая перемена доходит тотчас, следующие не чаще этого.
const GAP_MS = 40;

const listeners = new Set<() => void>();
let stopWatching: Stop | null = null;
let eager = false;

export function onPageChange(listener: () => void): Stop {
  listeners.add(listener);
  stopWatching ??= start();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    stopWatching?.();
    stopWatching = null;
  };
}

function tell(): void {
  for (const listener of [...listeners]) listener();
}

function start(): Stop {
  if (looksLikePlayer()) return watchClosely();
  let timer: ReturnType<typeof setTimeout>;
  let stop: Stop = () => clearTimeout(timer);
  const later = (): void => {
    timer = setTimeout(glance, performance.now() < FRESH_FOR_MS ? FRESH_MS : IDLE_MS);
  };
  const glance = (): void => {
    tell();
    if (listeners.size === 0) return;
    if (looksLikePlayer()) stop = watchClosely();
    else later();
  };
  later();
  return () => stop();
}

function watchClosely(): Stop {
  eager = true;
  let toldAt = -Infinity;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = (): void => {
    timer = null;
    toldAt = performance.now();
    tell();
  };
  const observer = new MutationObserver(() => {
    if (timer !== null) return;
    const wait = toldAt + GAP_MS - performance.now();
    if (wait <= 0) run();
    else timer = setTimeout(run, wait);
  });
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'src', 'style', 'hidden', 'disabled']
  });
  // Не всё видно по разметке: ролик кончился по времени, у списка сменилось значение.
  const stopTicking = every(TICK_MS, tell);
  return () => {
    eager = false;
    observer.disconnect();
    stopTicking();
    if (timer !== null) clearTimeout(timer);
  };
}

// Смотрим ли уже во все глаза. Нужно тем, кто сам решает, стоит ли делать дорогую работу.
export const isEager = (): boolean => eager;

function looksLikePlayer(): boolean {
  if (/(^|\.)(animego|kinopoisk)\./u.test(location.hostname)) return true;
  if (document.querySelector('video') !== null || playerFrame() !== null) return true;
  return [...document.querySelectorAll('.play_button, .player-start-button')].some(isVisible);
}
