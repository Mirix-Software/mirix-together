// Меню этого окна. Какой это сайт, спрашиваем при каждом обращении: меню порой появляется заметно
// позже страницы, а часть сайтов меняет страницу без перезагрузки.
import { together } from '../dom';
import { IS_TOP } from '../env';
import { AddressMenu } from './address';
import { AnimegoMenu } from './animego';
import { FrameAddressMenu } from './frame-address';
import { KinopoiskMenu } from './kinopoisk';
import { hasSelects, SelectsMenu } from './selects';
import { YummyTabsMenu } from './yummy-tabs';
import { YummyAnimeMenu } from './yummyanime';
import type { Stop } from '../dom';
import type { Item, Part } from '../../sync/shared/protocol';
import type { MenuLook, SiteMenu } from '../../sync/extension/site';

const NOTHING: MenuLook = { episode: null, dub: null, player: null, settled: true };

export class PageMenu implements SiteMenu {
  readonly #animego = AnimegoMenu.fits() && IS_TOP ? new AnimegoMenu() : null;
  readonly #tabs = new YummyTabsMenu();
  readonly #yummy = new YummyAnimeMenu();
  readonly #selects = new SelectsMenu();
  readonly #address = KinopoiskMenu.fits() ? new KinopoiskMenu() : new AddressMenu();
  readonly #frame = new FrameAddressMenu();
  readonly #leaveFullscreen: () => Promise<void> | null;

  constructor(leaveFullscreen: () => Promise<void> | null = () => null) {
    this.#leaveFullscreen = leaveFullscreen;
  }

  look(): MenuLook {
    try {
      return this.#site()?.look() ?? NOTHING;
    } catch {
      return NOTHING;
    }
  }

  // Подписываемся один раз на всё сразу: какое меню окажется нужным, заранее неизвестно.
  onChange(listener: () => void): Stop {
    return together(...this.#all().map((menu) => menu.onChange(() => {
      const now = this.#site();
      if (now === menu || now === null) listener();
    })));
  }

  onPick(listener: (part: Part, item: Item) => void): Stop {
    return together(...this.#all().map((menu) => menu.onPick((part, item) => {
      if (this.#site() === menu) listener(part, item);
    })));
  }

  press(part: Part, key: string): void {
    const leaving = this.#site() === null ? null : this.#leaveFullscreen();
    if (leaving === null) this.#press(part, key);
    else void leaving.then(() => this.#press(part, key));
  }

  // Есть ли в этом окне меню. Во фрейме это признак того, что фрейм принадлежит плееру.
  present(): boolean {
    const { episode, dub, player } = this.look();
    return episode !== null || dub !== null || player !== null;
  }

  #press(part: Part, key: string): void {
    try {
      this.#site()?.press(part, key);
    } catch {
      /* разметка поменялась под рукой, движок увидит это через look() */
    }
  }

  #all(): SiteMenu[] {
    if (this.#animego !== null) return [this.#animego];
    return IS_TOP ? [this.#tabs, this.#yummy, this.#selects, this.#address, this.#frame] : [this.#selects];
  }

  #site(): SiteMenu | null {
    if (this.#animego !== null) return this.#animego;
    if (!IS_TOP) return hasSelects() ? this.#selects : null;
    if (YummyTabsMenu.fits()) return this.#tabs;
    if (YummyAnimeMenu.fits()) return this.#yummy;
    if (hasSelects()) return this.#selects;
    return AddressMenu.fits() ? this.#address : this.#frame;
  }
}
