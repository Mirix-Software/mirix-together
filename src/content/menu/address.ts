// Серия живёт в адресе страницы: ?season=1&episode=3 или /naruto/season-2/episode-3.html. Так на
// Кинопоиске, где меню серий есть только у самого плеера, и на сайтах вроде jut.su.
import { every, onEvents, together } from '../dom';
import { onKinopoisk } from '../env';
import { episodeItem } from '../labels';
import { playerFrame } from '../player/frame';
import { addressOfEpisode, readAddress } from '../urls';
import type { Stop } from '../dom';
import type { Part } from '../../sync/shared/protocol';
import type { MenuLook, SiteMenu } from '../../sync/extension/site';

// Старая страница живёт ещё до нескольких секунд после того, как мы ушли с неё. Второе нажатие на ту же
// серию начало бы загрузку заново.
const LEAVING_MS = 10_000;
// Ключ серии, 24 или 1x24. Бывают и буквенные номера, но не косые черты с точками.
const EPISODE_KEY = /^(?:(\d{1,3})x)?([\p{L}\d_-]{1,20})$/u;

export class AddressMenu implements SiteMenu {
  #leaving: { url: string; until: number } | null = null;

  static fits(): boolean {
    return onKinopoisk() || (readAddress(location.href)?.episode ?? '') !== '';
  }

  look(): MenuLook {
    const { season = '', episode = '' } = readAddress(location.href) ?? {};
    return {
      episode: episode === '' ? null : { chosen: episodeItem(episode, season), items: null, fromAddress: true, guess: hasOtherPlayer() },
      dub: null,
      player: null,
      settled: true
    };
  }

  onChange(listener: () => void): Stop {
    return onAddress(listener);
  }

  // Нажатие внутри плеера от просмотра не отличить, новую серию движок заметит по адресу.
  onPick(): Stop {
    return () => {};
  }

  press(what: Part, key: string): void {
    if (what !== 'episode') return;
    // Ключ прислал друг, а страница откроется сама. Пускаем в адрес только то, что похоже на номер.
    const [, season = '', episode] = EPISODE_KEY.exec(key) ?? [];
    if (episode === undefined) return;
    const url = addressOfEpisode(location.href, season, episode);
    if (url === null) return;
    if (this.#leaving?.url === url && performance.now() < this.#leaving.until) return;
    this.#leaving = { url, until: performance.now() + LEAVING_MS };
    location.assign(url);
  }
}

// Плеер во фрейме может показывать и не ту серию, что в адресе страницы, если внутри него есть свой список.
const hasOtherPlayer = (): boolean => !onKinopoisk() && playerFrame() !== null;

// Адрес меняется и без перезагрузки. Скрипту расширения pushState не виден, но событие навигации
// браузер отдаёт всем, а где его нет, хватает частого взгляда.
export function onAddress(listener: () => void): Stop {
  let last = location.href;
  const check = (): void => {
    if (location.href === last) return;
    last = location.href;
    listener();
  };
  const { navigation } = window as unknown as { navigation?: EventTarget };
  return together(
    navigation === undefined ? () => {} : onEvents(navigation, ['currententrychange'], check),
    onEvents(window, ['popstate', 'hashchange'], check),
    every(300, check)
  );
}
