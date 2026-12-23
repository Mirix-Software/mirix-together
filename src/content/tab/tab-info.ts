// На странице: что рассказали о себе её фреймы. Нужно только панели, движок синхры живёт отдельно.
import { isRecord } from '../../shared/tab-messages';
import { until } from '../dom';
import { playerHosts } from './frame-news';
import type { Stop } from '../dom';
import type { FrameNews, ToTop } from '../../shared/tab-messages';

type Frame = Extract<FrameNews, { news: 'frame' }> & { at: number };

// Скрипт в новом фрейме поселяется не сразу. Раньше этого срока доступа не просим.
const SETTLE_MS = 3000;
// Скрипт фрейма отвечает через фон за десятки миллисекунд, но пока плеер собирается, бывает и дольше.
const ANSWER_MS = 1000;

export class TabInfo {
  readonly #frames = new Map<number, Frame>();
  readonly #onChange: () => void;
  readonly #onActivity: () => void;
  readonly #onSmall: () => void;
  // С какого времени видим плеер, из которого никто не отозвался.
  readonly #silentSince = new Map<string, number>();
  // Есть ли у расширения доступ ко всем сайтам. null, пока не спрашивали.
  #access: boolean | null = null;
  #ownVideo = false;

  constructor(onChange: () => void, onActivity: () => void, onSmall: () => void) {
    this.#onChange = onChange;
    this.#onActivity = onActivity;
    this.#onSmall = onSmall;
  }

  start(): Stop {
    const onMessage = (message: unknown): void => {
      if (isRecord(message) && message.to === 'top') this.#accept(message as unknown as ToTop);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    this.askFrames();
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }

  // Фрейм могли убрать вместе со скриптом, и попрощаться он не успел. Спрашиваем всех заново.
  askFrames(): void {
    this.#frames.clear();
    this.#ask();
  }

  // Живёт ли в этом фрейме наш скрипт. На странице ошибки браузера его нет. since - с какого времени у фрейма
  // этот адрес: кто представился позже, тот точно жив, остальных спрашиваем.
  async isAlive(frame: HTMLIFrameElement, since: number): Promise<boolean> {
    // Плеер мог перейти на другой домен, поэтому сверяем и адрес, и размер.
    const heardAfter = (from: number): boolean => [...this.#frames.values()].some((f) => f.at >= from &&
      (f.host === hostOf(frame.src) || f.size === `${frame.clientWidth}x${frame.clientHeight}`));
    if (heardAfter(since)) return true;
    const asked = performance.now();
    this.#ask();
    const alive = await until(() => heardAfter(asked), { every: 50, limit: ANSWER_MS });
    if (!alive) for (const [id, { at }] of this.#frames) if (at < asked) this.#frames.delete(id);
    return alive;
  }

  setOwnVideo(has: boolean): void {
    if (has === this.#ownVideo) return;
    this.#ownVideo = has;
    this.#onChange();
  }

  // Есть ли во вкладке что синхронизировать. На остальных сайтах накладке показываться незачем.
  hasVideo(): boolean {
    return this.#ownVideo || [...this.#frames.values()].some((f) => f.video);
  }

  hasPlayerFrame(): boolean {
    return playerHosts().length > 0 || [...this.#frames.values()].some((f) => f.players.length > 0);
  }

  // Сайт плеера, куда расширение не попало: человек не дал к нему доступ.
  blockedHost(): string | null {
    const reached = new Set([...this.#frames.values()].map((f) => f.host));
    const players = [...playerHosts(), ...[...this.#frames.values()].flatMap((f) => f.players)];
    const silent = new Set(players.filter((host) => !reached.has(host)));
    for (const host of [...this.#silentSince.keys()]) if (!silent.has(host)) this.#silentSince.delete(host);
    const now = performance.now();
    for (const host of silent) {
      if (this.#silentSince.has(host)) continue;
      this.#silentSince.set(host, now);
      // Панель перерисовывается по событиям, а здесь событием будет тишина.
      setTimeout(this.#onChange, SETTLE_MS);
    }
    const blocked = [...silent].find((host) => now - this.#silentSince.get(host)! >= SETTLE_MS - 1) ?? null;
    if (blocked === null) return null;
    // Доступ есть, а плеер молчит, значит, он просто долго грузится.
    if (this.#access === null) void this.hasAccess().then(this.#onChange);
    return this.#access === false ? blocked : null;
  }

  async hasAccess(): Promise<boolean> {
    if (this.#access !== true) this.#access = await askAccess();
    return this.#access;
  }

  #accept({ frameId, body }: ToTop): void {
    if (body.news === 'activity') {
      this.#onActivity();
      return;
    }
    if (body.news === 'small') {
      this.#onSmall();
      return;
    }
    if (body.news === 'gone') this.#frames.delete(frameId);
    else this.#frames.set(frameId, { ...body, at: performance.now() });
    this.#onChange();
  }

  #ask(): void {
    try {
      chrome.runtime.sendMessage({ from: 'top' }).catch(() => {});
    } catch {
      /* расширение обновили, этот скрипт осиротел */
    }
  }
}

async function askAccess(): Promise<boolean> {
  try {
    return (await chrome.runtime.sendMessage({ from: 'top', ask: 'access' })) === true;
  } catch {
    /* расширение обновили, этот скрипт осиротел */
    return false;
  }
}

function hostOf(src: string): string {
  try {
    return new URL(src).hostname;
  } catch {
    return '';
  }
}
