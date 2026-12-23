// Фрейм плеера на странице: самый большой из тех, что не реклама. Когда сайт пересоздаёт плеер, его
// контейнер на миг пуст, и без отсева баннер выигрывал бы по площади.
import { onKinopoisk } from '../env';
import { isAdFrame } from '../urls';
import { isInsideCvh } from './cvh';

const MIN_WIDTH = 320;
const MIN_HEIGHT = 180;

export function playerFrame(): HTMLIFrameElement | null {
  let best: HTMLIFrameElement | null = null;
  let bestArea = 0;
  for (const frame of bigFrames()) {
    const { width, height } = frame.getBoundingClientRect();
    if (isInsideCvh(frame) || width * height <= bestArea) continue;
    bestArea = width * height;
    best = frame;
  }
  return best;
}

// Фреймы, которые тянут на плеер. На Кинопоиске таких нет, крупные фреймы там посторонние.
export function bigFrames(): HTMLIFrameElement[] {
  if (onKinopoisk()) return [];
  return [...document.querySelectorAll<HTMLIFrameElement>('iframe[src]')].filter((frame) => {
    const { width, height } = frame.getBoundingClientRect();
    return !isAdFrame(frame.src) && width >= MIN_WIDTH && height >= MIN_HEIGHT;
  });
}

// Тянет ли на плеер окно этого фрейма. Меньше бывают баннеры, и видео в них порой длиннее серии.
export const fitsPlayer = (): boolean => innerWidth >= MIN_WIDTH && innerHeight >= MIN_HEIGHT;
