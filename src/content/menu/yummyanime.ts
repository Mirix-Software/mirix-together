// Меню old.yummyani.me. Классы там сгенерированы сборщиком и меняются вместе с ней, поэтому всё ищем
// по форме. Серии это ряд соседних <div>, в каждом одно число. Какая выбрана, видно по адресу плеера.
//
// Озвучка и плеер это react-select. Раскрывает его нажатие кнопки мыши, щелчок скриптом он не замечает,
// а пункты есть в разметке, только пока список раскрыт. Рисует он их в том же проходе, поэтому раскрыть,
// выбрать и закрыть можно разом, человек этого не увидит.
import { onEvents, targetOf, textOf, together, until } from '../dom';
import { cleanLabel, episodeItem, namedItem, numberIn } from '../labels';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Item, Part } from '../../sync/shared/protocol';
import type { MenuLook, MenuPart, SiteMenu } from '../../sync/extension/site';

type ListPart = 'dub' | 'player';

const LISTS: readonly ListPart[] = ['dub', 'player'];
// Kodik и Alloha пишут серию параметром, плеер Yummy последним куском пути, /player/20398/3.
const IN_PLAYER = /[?&]episode=(\d+)|\/player\/\d+\/(\d+)/u;
// «Озвучка Dream Cast», «Дубляж OnWave», «Субтитры SubVost», бывает и просто «Субтитры».
const NAMES = { dub: /^\s*(?:озвучк[аи]|дубляж|субтитры)(?=\s|$)/iu, player: /^\s*плеер\s/iu };
// Эти слова лишние. А дубляж и субтитры студии это уже не то же самое, что её озвучка.
const NOISE = /^\s*(?:озвучк[аи]|плеер)\s+/iu;
// Если сайт всё же нарисует список позже, ждём его столько.
const OPEN_MS = 600;
// Выбор с клавиатуры, Enter в раскрытом списке.
const ENTER_MS = 300;

export class YummyAnimeMenu implements SiteMenu {
  // Что было в списке, когда его последний раз раскрывали. Плееры у каждой озвучки свои.
  readonly #known = new Map<string, Item[]>();
  readonly #peeked = new Set<string>();
  // Списки раскрываем по одному, второй закрыл бы первый.
  #queue: Promise<void> = Promise.resolve();
  #checkEnter: (() => void) | null = null;
  // Класс выбранной серии.
  #mark = '';

  static fits(): boolean {
    return LISTS.some((what) => control(what) !== null);
  }

  look(): MenuLook {
    const row = episodeRow();
    const episode = this.#chosenEpisode(row);
    return {
      episode: row.length === 0 ? null : {
        chosen: episode === '' ? null : episodeItem(episode),
        items: row.map((el) => ({ ...episodeItem(numberIn(textOf(el))), broken: false }))
      },
      dub: this.#list('dub'),
      player: this.#list('player'),
      settled: true
    };
  }

  onChange(listener: () => void): Stop {
    return onPageChange(() => {
      this.#checkEnter?.();
      listener();
    });
  }

  onPick(listener: (part: Part, item: Item) => void): Stop {
    const onClick = (e: Event): void => {
      const target = targetOf(e);
      if (!e.isTrusted || target === null) return;
      const row = episodeRow();
      const button = row.find((el) => el.contains(target));
      if (button !== undefined) {
        const episode = numberIn(textOf(button));
        if (episode !== this.#chosenEpisode(row)) listener('episode', episodeItem(episode));
        return;
      }
      const option = target.closest('[role="option"]');
      const what = LISTS.find((name) => option !== null && NAMES[name].test(textOf(option)));
      if (option === null || what === undefined) return;
      const item = itemOf(option);
      if (item.key !== chosenIn(what)?.key) listener(what, item);
    };
    const onEnter = (e: Event): void => {
      if (!e.isTrusted || (e as KeyboardEvent).key !== 'Enter') return;
      const before = LISTS.map((what) => chosenIn(what)?.key);
      const check = (): void => {
        const now = LISTS.map(chosenIn);
        const changed = now.findIndex((item, i) => item !== null && item.key !== before[i]);
        if (changed < 0) return;
        this.#checkEnter = null;
        listener(LISTS[changed], now[changed]!);
      };
      this.#checkEnter = check;
      setTimeout(() => {
        if (this.#checkEnter === check) this.#checkEnter = null;
      }, ENTER_MS);
    };
    return together(onEvents(document, ['click'], onClick), onEvents(document, ['keydown'], onEnter));
  }

  press(what: Part, key: string): void {
    if (what === 'episode') {
      episodeRow().find((el) => numberIn(textOf(el)) === key)?.click();
      return;
    }
    this.#open(what, (options) => {
      const wanted = options.find((el) => itemOf(el).key === key);
      wanted?.click();
      return wanted !== undefined;
    });
  }

  // Пока сайт меняет плеер, фрейма нет, и тогда смотрим на класс, которого нет у соседей. Но он бывает и у
  // просмотренной серии, поэтому нужный запоминаем, пока номер известен из адреса.
  #chosenEpisode(row: HTMLElement[]): string {
    const marks = ownClasses(row);
    const episode = episodeInPlayer();
    if (episode === '') return numberIn(textOf(marks.get(this.#mark) ?? [...marks.values()][0]));
    const isIt = (el: HTMLElement | undefined): boolean => numberIn(textOf(el)) === episode;
    if (!isIt(marks.get(this.#mark))) this.#mark = [...marks.keys()].find((name) => isIt(marks.get(name))) ?? this.#mark;
    return episode;
  }

  #list(what: ListPart): MenuPart | null {
    const chosen = chosenIn(what);
    if (chosen === null) return null;
    const open = optionsOf(what);
    if (open.length > 0) this.#known.set(place(what), open.map(itemOf));
    const known = this.#known.get(place(what)) ?? null;
    if (known === null) this.#peek(what);
    // Плеер CVH расширение не поддерживает вовсе, см. player/cvh.ts.
    return { chosen, items: known?.map((item) => ({ ...item, broken: item.key === 'cvh' })) ?? null };
  }

  // Чтобы знать заранее, чего на странице нет, один раз заглядываем в список сами. Если человек сейчас сам
  // что-то выбирает, не мешаем ему.
  #peek(what: ListPart): void {
    if (this.#peeked.has(place(what)) || document.querySelector('[role="option"]') !== null) return;
    this.#peeked.add(place(what));
    this.#open(what, () => false);
  }

  #open(what: ListPart, use: (options: HTMLElement[]) => boolean): void {
    this.#queue = this.#queue.then(() => withOptions(what, (options) => {
      if (options.length > 0) this.#known.set(place(what), options.map(itemOf));
      return use(options);
    })).catch(() => {});
  }
}

// Пока кнопку нажимают мышью, сайт кладёт внутрь пустую волну, поэтому вложенное без текста не в счёт.
const isNumber = (el: Element): boolean =>
  /^\d{1,4}$/u.test(textOf(el)) && [...el.children].every((child) => textOf(child) === '');

function episodeRow(): HTMLElement[] {
  let best: HTMLElement[] = [];
  for (const parent of document.querySelectorAll('div')) {
    const kids = [...parent.children] as HTMLElement[];
    if (kids.length < 2 || kids.length <= best.length) continue;
    if (kids.every(isNumber)) best = kids;
  }
  return best;
}

function episodeInPlayer(): string {
  for (const frame of document.querySelectorAll('iframe')) {
    const found = IN_PLAYER.exec(frame.src);
    if (found !== null) return numberIn(found[1] ?? found[2]);
  }
  return '';
}

// Классы, которые есть только у одной кнопки ряда.
function ownClasses(row: HTMLElement[]): Map<string, HTMLElement> {
  const owners = new Map<string, HTMLElement[]>();
  for (const el of row) for (const name of el.classList) owners.set(name, [...(owners.get(name) ?? []), el]);
  return new Map([...owners].filter(([, all]) => all.length === 1).map(([name, [el]]) => [name, el]));
}

const itemOf = (el: Element): Item => namedItem(cleanLabel(textOf(el)).replace(NOISE, ''));

function control(what: ListPart): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>('[class*="-control"]')) {
    if (NAMES[what].test(textOf(el))) return el;
  }
  return null;
}

function chosenIn(what: ListPart): Item | null {
  const el = control(what);
  return el === null ? null : itemOf(el);
}

const optionsOf = (what: ListPart): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter((el) => NAMES[what].test(textOf(el)));

const place = (what: ListPart): string =>
  `${what} ${location.pathname} ${what === 'player' ? chosenIn('dub')?.key ?? '' : ''}`;

function toggle(what: ListPart): void {
  control(what)?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
}

// Раскрывает список, отдаёт его пункты и оставляет страницу как была. Раскрываясь, список забирает фокус
// и прокручивает страницу к себе. use отвечает, выбрал ли он что-нибудь, тогда список закрылся сам.
async function withOptions(what: ListPart, use: (options: HTMLElement[]) => boolean): Promise<void> {
  const focused = document.activeElement;
  const { scrollX, scrollY } = window;
  if (optionsOf(what).length === 0) toggle(what);
  await Promise.resolve();
  if (optionsOf(what).length === 0) await until(() => optionsOf(what).length > 0, { every: 16, limit: OPEN_MS });
  if (!use(optionsOf(what)) && optionsOf(what).length > 0) toggle(what);
  await Promise.resolve();
  giveFocusBack(focused);
  window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' });
}

function giveFocusBack(to: Element | null): void {
  const now = document.activeElement;
  if (now === to || !(now instanceof HTMLElement)) return;
  if (to instanceof HTMLElement && to !== document.body && to.isConnected) to.focus({ preventScroll: true });
  else now.blur();
}
