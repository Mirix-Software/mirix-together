// Рекламные ролики отдельным коротким <video>: так делает AniBoom и многие другие плееры.
import { isEpisode } from './finder';
import type { VideoFinder } from './finder';
import type { StartButton } from './start-button';

// Между роликами одного блока плеер на миг остаётся без видео.
const GAP_MS = 1500;
// А от последнего ролика до самой серии у AniBoom проходит ещё 5-7 секунд. Смотреть в это время нечего,
// поэтому считаем рекламой и их.
const EPISODE_LOADS_MS = 12_000;

export class SpotAds {
  readonly #finder: VideoFinder;
  readonly #button: StartButton;
  #seenAt = -Infinity;
  // Серия на этой странице уже была, значит короткое видео вместо неё это реклама посреди просмотра.
  #sawEpisode = false;

  constructor(finder: VideoFinder, button: StartButton) {
    this.#finder = finder;
    this.#button = button;
  }

  active(): boolean {
    const videos = this.#finder.all();
    if (videos.some((v) => isEpisode(v) && !v.paused)) {
      this.#sawEpisode = true;
      this.#seenAt = -Infinity;
      return false;
    }
    if (videos.some((v) => this.#isSpot(v))) this.#seenAt = performance.now();
    return performance.now() - this.#seenAt < (videos.some(isEpisode) ? GAP_MS : EPISODE_LOADS_MS);
  }

  #isSpot(video: HTMLVideoElement): boolean {
    if (!video.isConnected || video.ended || isEpisode(video)) return false;
    if (!Number.isFinite(video.duration) || video.duration <= 0) return false;
    // В плеере с кнопкой пуска короткое видео всегда ролик, даже если человек поставил его на паузу.
    if (this.#button.seen) return true;
    // На обычной странице короткое видео без звука или по кругу это фон или баннер.
    return this.#sawEpisode && !video.paused && !video.loop && !video.muted;
  }
}
