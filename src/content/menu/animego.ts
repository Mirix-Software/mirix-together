// Меню AnimeGO: серии лентой или списком, озвучки и плееры кнопками.
//
// Две ловушки разметки. В каждой кнопке плеера лежит скрытая пометка «(ошибка)», textContent отдаёт
// её, даже когда её не видно, поэтому названия берём из атрибутов. А кнопки плееров чужих озвучек
// лежат тут же спрятанными, и нажатие на такую меняет видео, но не озвучку.
import { onEvents, targetOf, textOf, together } from '../dom';
import { cleanLabel, episodeItem, namedItem, numberIn } from '../labels';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Item, Part } from '../../sync/shared/protocol';
import type { MenuItem, MenuLook, MenuPart, SiteMenu } from '../../sync/extension/site';

const EPISODE = '[data-episode-number]';
const DUB = 'button[data-translation]';
const PLAYER = 'button[data-player]:not(.d-none)';
// Поле «номер серии». Enter в нём открывает серию, даже если её ещё нет в ленте.
const SEARCH = 'input[data-anime-player-episodes-target="searchInput"]';
// Пока сайт ждёт ответа про новую серию, на ней стоит этот класс, а озвучки, плееры и видео ещё старые.
const LOADING = 'ajax-loading';
const LOADING_MS = 3000;
// Серия сменилась не позже этого после нажатия человека, значит он её и выбрал.
const HUMAN_MS = 1500;

export class AnimegoMenu implements SiteMenu {
  readonly #picked = new Set<(part: Part, item: Item) => void>();
  #episode = '';
  #changedAt = -Infinity;
  #humanAt = -Infinity;

  static fits(): boolean {
    return /(^|\.)animego\./u.test(location.hostname);
  }

  look(): MenuLook {
    this.#noteEpisode();
    return {
      episode: this.#episodes(),
      dub: part(document.querySelectorAll<HTMLElement>(DUB), dubItem),
      player: part(document.querySelectorAll<HTMLElement>(PLAYER), playerItem),
      settled: performance.now() - this.#changedAt > LOADING_MS || document.querySelector(`${EPISODE}.${LOADING}`) === null
    };
  }

  onChange(listener: () => void): Stop {
    return onPageChange(listener);
  }

  onPick(listener: (part: Part, item: Item) => void): Stop {
    this.#picked.add(listener);
    const onClick = (e: Event): void => {
      if (!e.isTrusted) return;
      const target = targetOf(e);
      const episode = target?.closest<HTMLElement>(EPISODE);
      if (episode && !episode.classList.contains('active')) {
        listener('episode', episodeItem(numberIn(episode.dataset.episodeNumber)));
        return;
      }
      this.#noteHuman();
      const button = target?.closest<HTMLElement>(`${DUB}, ${PLAYER}`);
      if (!button || button.classList.contains('active')) return;
      if (button.matches(DUB)) listener('dub', dubItem(button));
      else listener('player', playerItem(button));
    };
    const onKey = (e: Event): void => {
      if (e.isTrusted && (e as KeyboardEvent).key === 'Enter') this.#noteHuman();
    };
    const onSelect = (e: Event): void => {
      const select = this.#select();
      if (e.isTrusted && select !== null && targetOf(e) === select) {
        listener('episode', episodeItem(numberIn(textOf(select.selectedOptions[0]))));
      }
    };
    return together(
      onEvents(document, ['click'], onClick),
      onEvents(document, ['keydown'], onKey),
      onEvents(document, ['change'], onSelect),
      () => this.#picked.delete(listener)
    );
  }

  press(what: Part, key: string): void {
    this.#humanAt = -Infinity;
    if (what === 'episode') this.#pressEpisode(key);
    if (what === 'dub') find(DUB, dubItem, key)?.click();
    if (what === 'player') find(PLAYER, playerItem, key)?.click();
  }

  #select(): HTMLSelectElement | null {
    return document.querySelector<HTMLSelectElement>('select[name="series"]');
  }

  #episodes(): MenuPart | null {
    const tiles = document.querySelectorAll<HTMLElement>(EPISODE);
    if (tiles.length > 0) {
      const all = part(tiles, (el) => episodeItem(numberIn(el.dataset.episodeNumber)));
      // У длинных аниме в ленте только часть серий, остальные сайт подгружает. Такой список неполный.
      const total = document.querySelector<HTMLElement>('[data-anime-player-episodes-total-value]');
      const complete = Number(total?.dataset.animePlayerEpisodesTotalValue ?? 0) <= tiles.length;
      return all === null || complete ? all : { ...all, items: null };
    }
    const select = this.#select();
    if (select === null) return null;
    const item = (o: HTMLOptionElement): Item => episodeItem(numberIn(textOf(o)));
    const chosen = select.selectedOptions[0];
    return {
      chosen: chosen === undefined ? null : item(chosen),
      items: [...select.options].map((o) => ({ ...item(o), broken: false }))
    };
  }

  #pressEpisode(key: string): void {
    for (const tile of document.querySelectorAll<HTMLElement>(EPISODE)) {
      if (numberIn(tile.dataset.episodeNumber) !== key) continue;
      // Нажатие на выбранную серию сайт понимает как «просмотрено». Обработчик висит на вложенной кнопке.
      if (!tile.classList.contains('active')) (tile.querySelector<HTMLElement>('button, a') ?? tile).click();
      return;
    }
    const search = document.querySelector<HTMLInputElement>(SEARCH);
    if (search !== null) {
      search.value = key;
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      search.value = '';
      return;
    }
    const select = this.#select();
    const option = [...(select?.options ?? [])].find((o) => numberIn(textOf(o)) === key);
    if (select === null || option === undefined || option.selected) return;
    select.value = option.value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #noteHuman(): void {
    this.#humanAt = performance.now();
  }

  // Серию выбирают не только в ленте: ещё есть поле с номером, стрелки и отдельный список на узком
  // экране. Все они ведут к одному, на ленте сменилась выбранная серия.
  #noteEpisode(): void {
    const now = this.#episodes()?.chosen ?? null;
    const key = now?.key ?? '';
    if (key === this.#episode) return;
    const byHuman = this.#episode !== '' && performance.now() - this.#humanAt < HUMAN_MS;
    this.#episode = key;
    this.#changedAt = performance.now();
    if (byHuman && now !== null) for (const listener of this.#picked) listener('episode', now);
  }
}

function dubItem(button: HTMLElement): Item {
  const label = cleanLabel(textOf(button.querySelector('.text-truncate')) || textOf(button));
  return { key: button.dataset.translation ?? label.toLowerCase(), label };
}

const playerItem = (button: HTMLElement): Item => namedItem(cleanLabel(button.dataset.providerTitle ?? textOf(button)));

function part(buttons: NodeListOf<HTMLElement>, item: (button: HTMLElement) => Item): MenuPart | null {
  if (buttons.length === 0) return null;
  let chosen: Item | null = null;
  const items: MenuItem[] = [];
  for (const button of buttons) {
    const now = item(button);
    if (button.classList.contains('active')) chosen = now;
    items.push({ ...now, broken: isBroken(button) });
  }
  return { chosen, items };
}

// Пометку сайт ставит, когда плеер уже попробовали и он не смог. CVH расширение не поддерживает вовсе,
// см. player/cvh.ts.
const isBroken = (button: HTMLElement): boolean =>
  button.classList.contains('player-error') || /cvh/iu.test(button.dataset.providerTitle ?? '');

function find(selector: string, item: (button: HTMLElement) => Item, key: string): HTMLElement | null {
  for (const button of document.querySelectorAll<HTMLElement>(selector)) {
    if (item(button).key === key && !button.classList.contains('active')) return button;
  }
  return null;
}
