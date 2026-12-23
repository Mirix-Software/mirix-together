// Во фрейме: рассказать странице о себе. Говорим только о переменах, чтобы не будить фон зря.
import { onEvents, together } from '../dom';
import { bigFrames, fitsPlayer } from '../player/frame';
import { isRecord } from '../../shared/tab-messages';
import type { Stop } from '../dom';
import type { FrameNews } from '../../shared/tab-messages';

const ACTIVITY_GAP_MS = 500;

export class FrameNewsSender {
  readonly #hasVideo: () => boolean;
  readonly #isPlayer: () => boolean;
  #told = '';
  #activeAt = 0;

  constructor(hasVideo: () => boolean, isPlayer: () => boolean) {
    this.#hasVideo = hasVideo;
    this.#isPlayer = isPlayer;
  }

  start(): Stop {
    const onAsk = (message: unknown): void => {
      if (!isRecord(message) || message.to !== 'frames') return;
      this.#told = '';
      this.tell();
    };
    chrome.runtime.onMessage.addListener(onAsk);
    this.tell();
    return together(
      () => chrome.runtime.onMessage.removeListener(onAsk),
      onEvents(window, ['pagehide'], () => this.#send({ news: 'gone' })),
      onEvents(document, ['fullscreenchange'], () => {
        if (document.fullscreenElement === null) this.#send({ news: 'small' });
      }),
      onEvents(document, ['pointermove', 'keydown'], (e) => {
        if (!e.isTrusted || !this.#isPlayer() || performance.now() - this.#activeAt < ACTIVITY_GAP_MS) return;
        this.#activeAt = performance.now();
        this.#send({ news: 'activity' });
      })
    );
  }

  tell(): void {
    // Баннеры и счётчики панели не интересны.
    if (!this.#isPlayer() && !fitsPlayer()) return;
    const news: FrameNews = {
      news: 'frame',
      host: location.hostname,
      video: this.#hasVideo(),
      players: playerHosts(),
      size: window.parent === window.top ? `${innerWidth}x${innerHeight}` : null
    };
    const now = JSON.stringify(news);
    if (now === this.#told) return;
    this.#told = now;
    this.#send(news);
  }

  #send(body: FrameNews): void {
    try {
      chrome.runtime.sendMessage({ from: 'frame', body }).catch(() => {});
    } catch {
      /* расширение обновили, этот скрипт осиротел */
    }
  }
}

// Чужие сайты в крупных фреймах этого окна. По ним панель поймёт, куда расширению нет доступа.
export function playerHosts(): string[] {
  const hosts = new Set<string>();
  for (const frame of bigFrames()) {
    try {
      const { protocol, hostname } = new URL(frame.src);
      if (protocol === 'https:' && hostname !== location.hostname) hosts.add(hostname);
    } catch {
      /* адрес ещё не проставлен */
    }
  }
  return [...hosts];
}
