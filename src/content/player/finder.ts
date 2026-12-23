// Какое видео на странице и есть серия.
import { isInsideCvh } from './cvh';

// Короче пяти минут это реклама, трейлер или фон.
export const MIN_EPISODE_SEC = 300;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 180;
const MAX_SHADOW_DEPTH = 6;
// Обход всех теневых деревьев дорогой, чаще этого его не повторяем.
const SHADOW_SCAN_MS = 2000;
// Ролик узнаёт свою длину быстрее. Что грузится дольше, то уже серия на слабой сети.
const LOADING_MS = 2000;

export function isEpisode(video: HTMLVideoElement): boolean {
  if (!video.isConnected) return false;
  if (Number.isFinite(video.duration)) return video.duration >= MIN_EPISODE_SEC;
  // Часть плееров отдаёт поток без длины. Отличаем его от баннера по размеру, а плавающее окно
  // пропускаем: там картинку рисует браузер, и элемент на странице может схлопнуться в ноль.
  if (video.readyState < 1) return false;
  return document.pictureInPictureElement === video || isBig(video);
}

function isBig(video: HTMLVideoElement): boolean {
  const box = video.getBoundingClientRect();
  return box.width >= MIN_WIDTH && box.height >= MIN_HEIGHT;
}

const isLoading = (video: HTMLVideoElement): boolean =>
  Number.isNaN(video.duration) && isBig(video) &&
  (video.networkState === HTMLMediaElement.NETWORK_LOADING || video.networkState === HTMLMediaElement.NETWORK_IDLE);

export class VideoFinder {
  #inShadows: HTMLVideoElement[] = [];
  #scannedAt = -Infinity;
  #loading: { video: HTMLVideoElement | null; since: number } = { video: null, since: 0 };

  all(): HTMLVideoElement[] {
    const plain = [...document.querySelectorAll('video')].filter((v) => !isInsideCvh(v));
    if (plain.some(isEpisode)) return plain;
    return [...plain, ...this.#shadowVideos()];
  }

  // Самое длинное видео страницы. null, пока серии нет.
  episode(): HTMLVideoElement | null {
    let best: HTMLVideoElement | null = null;
    for (const video of this.all()) {
      if (!isEpisode(video)) continue;
      if (best === null || length(video) > length(best)) best = video;
    }
    return best;
  }

  // Источник у видео уже есть, а длины всё нет. null, если такого нет или оно только начало грузиться.
  loading(): HTMLVideoElement | null {
    const video = this.all().find(isLoading) ?? null;
    if (video !== this.#loading.video) this.#loading = { video, since: performance.now() };
    return performance.now() - this.#loading.since > LOADING_MS ? video : null;
  }

  #shadowVideos(): HTMLVideoElement[] {
    const now = performance.now();
    if (now - this.#scannedAt >= SHADOW_SCAN_MS) {
      this.#scannedAt = now;
      this.#inShadows = [];
      this.#walk(document, 0);
    }
    return this.#inShadows.filter((v) => v.isConnected);
  }

  #walk(root: Document | ShadowRoot, depth: number): void {
    if (depth > MAX_SHADOW_DEPTH) return;
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot === null) continue;
      for (const video of el.shadowRoot.querySelectorAll('video')) {
        if (!isInsideCvh(video)) this.#inShadows.push(video);
      }
      this.#walk(el.shadowRoot, depth + 1);
    }
  }
}

const length = (video: HTMLVideoElement): number => (Number.isFinite(video.duration) ? video.duration : 0);
