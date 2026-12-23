// Серии Кинопоиска. Какая открыта, видно по адресу, а список есть только внутри плеера, под кнопкой
// «Сезоны и серии». Выбор в нём меняет серию на месте. Переход по адресу грузит страницу заново, это
// дольше, и браузер потом может не разрешить звук, поэтому он на крайний случай.
import { isVisible, textOf, until } from '../dom';
import { onKinopoisk } from '../env';
import { readAddress } from '../urls';
import { AddressMenu } from './address';
import type { Part } from '../../sync/shared/protocol';

const LIST_BUTTON = '[data-tid="MoviePlayerControlPanel"] button';
const LIST_LABEL = /^сезоны и серии$/iu;
const CARD = '[data-tid="EpisodeSnippet"]';
const LOOK_EVERY_MS = 50;
// Сколько ждать, пока список раскроется, и сколько потом новую серию.
const OPEN_MS = 1200;
const SWITCH_MS = 2500;

export class KinopoiskMenu extends AddressMenu {
  #pressing = '';

  static override fits(): boolean {
    return onKinopoisk();
  }

  override press(what: Part, key: string): void {
    if (what !== 'episode' || this.#pressing === key) return;
    this.#pressing = key;
    void this.#switch(key).then((done) => {
      if (this.#pressing !== key) return;
      this.#pressing = '';
      if (!done) super.press(what, key);
    });
  }

  async #switch(key: string): Promise<boolean> {
    // Список показывает один сезон, до серии другого сезона быстрее дойти по адресу.
    const [season, episode] = key.includes('x') ? key.split('x') : ['', key];
    if (season !== '' && season !== readAddress(location.href)?.season) return false;
    if (card(episode) === null) {
      const button = [...document.querySelectorAll<HTMLElement>(LIST_BUTTON)].find((b) => LIST_LABEL.test(textOf(b)));
      if (button === undefined) return false;
      button.click();
      if (!await until(() => card(episode) !== null, { every: LOOK_EVERY_MS, limit: OPEN_MS })) return false;
    }
    card(episode)?.click();
    return until(() => this.look().episode?.chosen?.key === key, { every: LOOK_EVERY_MS, limit: SWITCH_MS });
  }
}

// Карточка подписана «12. Название». Нажатие слушает не она сама, а блок внутри, поэтому жмём на картинку.
function card(episode: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(CARD)) {
    const own = [...el.querySelectorAll('*')].some((e) => e.children.length === 0 && textOf(e).startsWith(`${episode}. `));
    if (own && isVisible(el)) return el.querySelector<HTMLElement>('img') ?? el;
  }
  return null;
}
