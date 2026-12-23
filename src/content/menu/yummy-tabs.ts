// Плееры yummyanime.tv: вкладки над видео. Серии и озвучки при этом живут внутри самого плеера, их
// отдаёт скрипт его фрейма.
import { onEvents, targetOf, textOf, until } from '../dom';
import { namedItem } from '../labels';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Item, Part } from '../../sync/shared/protocol';
import type { MenuLook, SiteMenu } from '../../sync/extension/site';

const TABS = '.tabs-block__select--player span';
// Первую секунду-другую после загрузки вкладки не слушаются, хотя уже видны.
const PRESS_EVERY_MS = 150;
const PRESS_FOR_MS = 1400;

const tabs = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>(TABS)].filter((el) => !/трейлер/iu.test(textOf(el)));
const isActive = (el: Element): boolean => el.classList.contains('is-active');

export class YummyTabsMenu implements SiteMenu {
  static fits(): boolean {
    return tabs().length > 0;
  }

  look(): MenuLook {
    const all = tabs();
    const active = all.find(isActive);
    return {
      episode: null,
      dub: null,
      player: {
        chosen: active === undefined ? null : namedItem(textOf(active)),
        items: all.map((el) => ({ ...namedItem(textOf(el)), broken: false }))
      },
      settled: true
    };
  }

  onChange(listener: () => void): Stop {
    return onPageChange(listener);
  }

  onPick(listener: (part: Part, item: Item) => void): Stop {
    return onEvents(document, ['click'], (e) => {
      const tab = targetOf(e)?.closest<HTMLElement>(TABS);
      if (e.isTrusted && tab && !isActive(tab) && tabs().includes(tab)) listener('player', namedItem(textOf(tab)));
    });
  }

  press(what: Part, key: string): void {
    const tab = what === 'player' ? tabs().find((el) => namedItem(textOf(el)).key === key) : undefined;
    if (tab !== undefined) void until(() => isActive(tab), { every: PRESS_EVERY_MS, limit: PRESS_FOR_MS, again: () => tab.click() });
  }
}
