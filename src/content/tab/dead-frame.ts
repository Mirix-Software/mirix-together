// Плеер не открылся: связь оборвалась на полпути, и во фрейме страница ошибки браузера. Нашего скрипта в ней нет,
// изнутри её не починить, а человеку помогло бы только обновить страницу. В комнате делаем за него меньшее,
// открываем во фрейме тот же адрес заново.
import { onEvents, together } from '../dom';
import { playerFrame } from '../player/frame';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { TabInfo } from './tab-info';

// Что не открылось столько раз подряд, не откроется и дальше. Тогда движок сам возьмёт другой плеер.
const TRIES = 3;

export class DeadFrameCare {
  readonly #tab: TabInfo;
  #inRoom = false;
  #tries = 0;
  // Какой фрейм с каким адресом видели последним и с какого времени.
  #seen: { frame: HTMLIFrameElement | null; src: string; at: number } = { frame: null, src: '', at: 0 };

  constructor(tab: TabInfo) {
    this.#tab = tab;
  }

  start(): Stop {
    return together(
      onPageChange(() => this.#look()),
      onEvents(document, ['load'], (e) => {
        if (e.target === playerFrame()) void this.#check();
      }),
      onEvents(window, ['load'], () => void this.#check())
    );
  }

  setInRoom(inRoom: boolean): void {
    const joined = inRoom && !this.#inRoom;
    this.#inRoom = inRoom;
    // Пока страница грузится, фрейм ещё может открыться сам, её загрузку мы услышим.
    if (joined && document.readyState === 'complete') void this.#check();
  }

  #look(): void {
    const frame = playerFrame();
    const src = frame?.src ?? '';
    if (frame !== this.#seen.frame || src !== this.#seen.src) this.#seen = { frame, src, at: performance.now() };
  }

  async #check(): Promise<void> {
    this.#look();
    const { frame, src, at } = this.#seen;
    // Во фреймы с другими адресами скрипты расширений не попадают, тишина там ничего не значит.
    if (frame === null || !src.startsWith('https:') || !this.#inRoom) return;
    if (await this.#tab.isAlive(frame, at)) {
      this.#tries = 0;
      return;
    }
    // Туда, куда расширение не пускают, оно не попало бы и с живым плеером.
    if (this.#tries >= TRIES || !(await this.#tab.hasAccess())) return;
    if (!this.#inRoom || playerFrame() !== frame || frame.src !== src) return;
    this.#tries++;
    frame.src = frame.getAttribute('src') ?? src;
  }
}
