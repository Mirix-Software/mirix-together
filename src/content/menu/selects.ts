// Серии и озвучки обычными списками <select>: внутри плеера Kodik и на многих сайтах прямо на странице.
import { onEvents, targetOf, textOf, together, until } from '../dom';
import { cleanLabel, episodeItem, namedItem, numberIn } from '../labels';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Item, Part } from '../../sync/shared/protocol';
import type { MenuLook, MenuPart, SiteMenu } from '../../sync/extension/site';

const QUALITY = /^\d{3,4}p?$/u;
const LANGUAGE = /^(ru|en|uk|kz|de|fr|es|ja|рус|англ|english|русский)$/iu;

interface Lists {
  season: HTMLSelectElement | null;
  episode: HTMLSelectElement | null;
  dub: HTMLSelectElement | null;
}

export class SelectsMenu implements SiteMenu {
  // Проверка последнего щелчка, пока она не закончилась.
  #checkClick: (() => void) | null = null;

  look(): MenuLook {
    const { season, episode, dub } = readLists();
    return {
      episode: episode === null ? null : episodes(season, episode),
      dub: dub === null ? null : dubs(dub),
      player: null,
      settled: true
    };
  }

  // Пункт в списке меняется раньше, чем мы узнаём о выборе человека. Движок же должен сначала услышать о
  // выборе, иначе он решит, что серию или озвучку сменил сам сайт. Поэтому о меню говорим вторыми.
  onChange(listener: () => void): Stop {
    const tell = (): void => {
      this.#checkClick?.();
      listener();
    };
    return together(onPageChange(tell), onEvents(document, ['change'], () => setTimeout(tell, 0)));
  }

  onPick(listener: (part: Part, item: Item) => void): Stop {
    const onChange = (e: Event): void => {
      if (!e.isTrusted) return;
      const target = targetOf(e);
      const { episode, dub } = readLists();
      const now = this.look();
      this.#checkClick = null;
      if (episode !== null && target === episode && now.episode?.chosen) listener('episode', now.episode.chosen);
      if (dub !== null && target === dub && now.dub?.chosen) listener('dub', now.dub.chosen);
    };
    // Кнопка «Дальше» у Kodik переводит список сама, события change при этом нет, а через 0,15 с фрейм
    // уже уходит на новый адрес. Поэтому после каждого щелчка смотрим, не сменилась ли серия.
    const onClick = (e: Event): void => {
      if (!e.isTrusted) return;
      const chosen = (): Item | null => this.look().episode?.chosen ?? null;
      const before = chosen()?.key;
      const check = (): void => {
        const now = chosen();
        if (now === null || now.key === before) return;
        this.#checkClick = null;
        listener('episode', now);
      };
      const isOver = (): boolean => {
        this.#checkClick?.();
        return this.#checkClick !== check;
      };
      this.#checkClick = check;
      void until(isOver, { every: 10, limit: 100 }).then((found) => {
        if (!found) this.#checkClick = null;
      });
    };
    return together(onEvents(document, ['change'], onChange), onEvents(document, ['click'], onClick));
  }

  press(what: Part, key: string): void {
    const { season, episode, dub } = readLists();
    if (what === 'dub') choose(dub, (o) => dubItem(o).key === key);
    if (what !== 'episode') return;
    const [wantedSeason, wantedEpisode] = key.includes('x') ? key.split('x') : ['', key];
    // Другой сезон уводит плеер на новый адрес, серию движок попросит следующим нажатием.
    if (wantedSeason !== '' && choose(season, (o) => numberIn(textOf(o)) === wantedSeason)) return;
    choose(episode, (o) => numberIn(textOf(o)) === wantedEpisode);
  }
}

function choose(select: HTMLSelectElement | null, wanted: (option: HTMLOptionElement) => boolean): boolean {
  const option = [...(select?.options ?? [])].find(wanted);
  if (select === null || option === undefined || option.selected) return false;
  select.value = option.value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function episodes(season: HTMLSelectElement | null, select: HTMLSelectElement): MenuPart {
  const many = season !== null && season.options.length > 1;
  const now = many ? numberIn(textOf(season.selectedOptions[0])) : '';
  const item = (o: HTMLOptionElement): Item => episodeItem(numberIn(textOf(o)), now);
  const chosen = select.selectedOptions[0];
  return {
    chosen: chosen === undefined ? null : item(chosen),
    // В списке только серии открытого сезона. Чтобы движок не решил, что остальных нет, отдаём null.
    items: many ? null : [...select.options].map((o) => ({ ...item(o), broken: false }))
  };
}

const dubItem = (option: HTMLOptionElement): Item => namedItem(cleanLabel(textOf(option)));

function dubs(select: HTMLSelectElement): MenuPart {
  const chosen = select.selectedOptions[0];
  return {
    chosen: chosen === undefined ? null : dubItem(chosen),
    items: [...select.options].map((o) => ({ ...dubItem(o), broken: false }))
  };
}

// Раскладываем списки страницы по смыслу их пунктов. Качество и язык сайта озвучкой не считаем, а
// прочий список берём, только если он стоит рядом со списком серий.
function readLists(): Lists {
  const lists: Lists = { season: null, episode: null, dub: null };
  const rest: HTMLSelectElement[] = [];
  for (const select of document.querySelectorAll('select')) {
    const texts = [...select.options].map((o) => textOf(o).toLowerCase());
    if (texts.length === 0) continue;
    const words = texts.join(' ');
    const name = `${select.name} ${select.id}`.toLowerCase();
    if (/сезон|season/u.test(words) || name.includes('season')) lists.season ??= select;
    else if (/эпизод|сери|episode/u.test(words) || /episode|series|seria/u.test(name) || isCount(texts)) lists.episode ??= select;
    else if (!texts.every((t) => QUALITY.test(t) || LANGUAGE.test(t))) rest.push(select);
  }
  const { episode } = lists;
  if (episode !== null) lists.dub = rest.find((select) => areNeighbours(episode, select)) ?? null;
  return lists;
}

const isCount = (texts: string[]): boolean => texts.length > 1 && texts.every((t, i) => t === String(i + 1));

// Общий родитель либо обёртки в одной панели, как .serial-series-box и .serial-translations-box у Kodik.
function areNeighbours(a: Element, b: Element): boolean {
  if (a.parentElement === b.parentElement) return true;
  const panel = a.parentElement?.parentElement ?? null;
  return panel !== null && panel === b.parentElement?.parentElement && !/^(BODY|HTML)$/u.test(panel.tagName);
}

export const hasSelects = (): boolean => readLists().episode !== null;
