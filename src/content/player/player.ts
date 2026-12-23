// Плеер этого окна глазами движка синхры: где видео серии, есть ли кнопка пуска, идёт ли реклама.
import { SITE_PAUSE_EVENT, SITE_PLAY_EVENT } from '../../shared/site-events';
import { onEvents, together } from '../dom';
import { onKinopoisk } from '../env';
import { onPageChange } from '../watch';
import { VideoFinder } from './finder';
import { KinopoiskAds } from './kinopoisk-ads';
import { SpotAds } from './spot-ads';
import { StartButton } from './start-button';
import { onYummyPlayer, switchYummy } from './yummy-player';
import type { Stop } from '../dom';
import type { PlayerLook, SitePlayer } from '../../sync/extension/site';

const MEDIA_EVENTS = [
  'loadedmetadata', 'durationchange', 'emptied', 'play', 'playing', 'pause', 'ended', 'timeupdate'
];

// Столько ждём ответа сервера плеера, прежде чем перезагрузить фрейм.
const RESTART_MS = 4000;

export class PagePlayer implements SitePlayer {
  readonly #finder = new VideoFinder();
  readonly #button = new StartButton(() => this.#finder.episode() !== null);
  readonly #spots = new SpotAds(this.#finder, this.#button);
  readonly #kinopoisk = onKinopoisk() ? new KinopoiskAds() : null;
  #inRoom = false;

  look(): PlayerLook {
    const video = this.#finder.episode();
    const canStart = this.#button.find() !== null;
    if (this.#kinopoisk !== null) {
      const ad = this.#kinopoisk.look(video);
      if (ad && this.#inRoom) this.#kinopoisk.skip();
      return { video, canStart, ad, seconds: this.#kinopoisk, credits: this.#kinopoisk.credits() };
    }
    const ad = this.#spots.active();
    // Без кнопки пуска не понять, плеер это или картинка на фоне, поэтому там ждём, пока видео узнает свою длину.
    const loading = video === null && !ad && !canStart && this.#button.seen ? this.#finder.loading() : null;
    return { video: video ?? loading, canStart, ad, failed: isBroken() };
  }

  onChange(listener: () => void): Stop {
    let last = '';
    const check = (): void => {
      const { video, canStart, ad, failed } = this.look();
      const now = `${video === null ? '' : `${id(video)}:${Math.round(video.duration)}`}|${canStart}|${ad}|${failed}`;
      if (now === last) return;
      last = now;
      listener();
    };
    return together(onPageChange(check), onEvents(document, MEDIA_EVENTS, check));
  }

  onStartPress(listener: () => void): Stop {
    return this.#button.onHumanPress(listener);
  }

  pressStart(): void {
    this.#button.press();
  }

  // Без сети вместо плеера осталась бы страница ошибки браузера, а нашего скрипта в ней нет. Поэтому сначала
  // убеждаемся, что адрес отвечает.
  restart(): void {
    fetch(location.href, { cache: 'no-store', signal: AbortSignal.timeout(RESTART_MS) }).then(
      (answer) => {
        if (answer.ok) location.reload();
      },
      () => {}
    );
  }

  // Плееры Кинопоиска и Yummy ведут признак «должен играть» и после перемотки запускают себя сами.
  // Собственные play() и pause() Кинопоиска лежат в мире страницы, до них дотягивается kp-bridge.
  play = this.#own(SITE_PLAY_EVENT, false);
  pause = this.#own(SITE_PAUSE_EVENT, true);

  // В комнате рекламу Кинопоиска пропускаем сами, вне комнаты в чужой плеер не лезем.
  setInRoom(inRoom: boolean): void {
    this.#inRoom = inRoom;
  }

  adRemaining(): number | null {
    return this.#kinopoisk?.remaining(this.#finder.episode()) ?? null;
  }

  hasVideo(): boolean {
    return this.#finder.episode() !== null;
  }

  playing(): boolean {
    return this.#finder.episode()?.paused === false;
  }

  // Есть ли в этом окне плеер вообще. Чужие фреймы с рекламой и виджетами движку не нужны.
  present(): boolean {
    return this.#button.find() !== null || this.#finder.episode() !== null;
  }

  #own(event: string, paused: boolean): (() => void) | undefined {
    if (onKinopoisk()) return () => void this.#finder.episode()?.dispatchEvent(new Event(event));
    if (onYummyPlayer()) return () => switchYummy(this.#finder.episode(), paused);
    return undefined;
  }
}

// Kodik пишет «Сервер с видео не отвечает». Нажимать там больше нечего, помогает только новая загрузка фрейма.
const isBroken = (): boolean => document.body?.classList.contains('player-is-error') ?? false;

// Номер видео, чтобы заметить, что плеер подменил один элемент другим.
const ids = new WeakMap<object, number>();
let nextId = 1;
function id(video: object): number {
  let known = ids.get(video);
  if (known === undefined) {
    known = nextId++;
    ids.set(video, known);
  }
  return known;
}
