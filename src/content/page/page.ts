// Какой фильм открыт на странице и как уйти на другой.
import { together } from '../dom';
import { onKinopoisk } from '../env';
import { onAddress } from '../menu/address';
import { playerFrame } from '../player/frame';
import { isCinemaFilm, isSafeAddress, readAddress } from '../urls';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Film } from '../../sync/shared/protocol';
import type { SitePage } from '../../sync/extension/site';

// Номер тайтла в адресе AnimeGO, /anime/noch-duraka-3862. Зеркал у сайта несколько, номер один.
const ANIMEGO_TITLE = /^\/anime\/[^/]*?-(\d+)\/?$/u;

export class Page implements SitePage {
  readonly #hasPlayer: () => boolean;

  // Своё видео страницы видит только плеер этого окна, поэтому спрашиваем у него.
  constructor(hasPlayer: () => boolean) {
    this.#hasPlayer = hasPlayer;
  }

  film(): Film | null {
    const address = readAddress(location.href);
    if (address === null) return null;
    const animego = /(^|\.)animego\./u.test(location.hostname) ? ANIMEGO_TITLE.exec(location.pathname) : null;
    if (animego !== null) return { id: `animego:${animego[1]}`, title: title(), url: address.url };
    // Каталог, поиск и описание без плеера фильмом не считаем. Если же в адресе серия, это точно фильм, хотя
    // видео на странице ещё не появилось. И карточка в онлайн-кинотеатре Кинопоиска тоже: страница та же, плеер
    // на ней закрыли, и отсюда открывают другую серию.
    const isFilm = address.episode !== '' || isCinemaFilm(location);
    if (!isFilm && !this.#hasPlayer() && playerFrame() === null) return null;
    return { id: address.film, title: title(), url: address.url };
  }

  onChange(listener: () => void): Stop {
    let last = '';
    const check = (): void => {
      const film = this.film();
      const now = film === null ? '' : `${film.id}|${film.title}|${film.url}`;
      if (now === last) return;
      last = now;
      listener();
    };
    return together(onAddress(check), onPageChange(check));
  }

  // Адрес прислал друг. Сервер его уже проверил, но верим только своей проверке.
  open(url: string): void {
    if (isSafeAddress(url)) location.assign(url);
  }
}

function title(): string {
  const raw = document.title.replace(/\s+/gu, ' ').trim();
  return onKinopoisk() ? raw.replace(/ — Кинопоиск.*$/u, '') : raw;
}
