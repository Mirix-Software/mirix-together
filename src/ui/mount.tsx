// Панель: единственный кусок интерфейса. Живёт в закрытом теневом дереве, чтобы стили сайта её не
// трогали, переезжает внутрь полноэкранного элемента, снаружи браузер её просто не рисует, и
// возвращается на место, если сайт перестроил страницу.
//
// Состояние комнаты держит движок и отдаёт готовым снимком. Здесь только то, чего он не знает:
// открыта ли панель, что в ней спрашивают и что ответили на последнее нажатие.
import { createRoot } from 'react-dom/client';
import { PanelRoot } from './components/panel-root';
import { PanelContext } from './context';
import { forgetFilm, lastFilm, rememberFilm } from './last-film';
import { PanelStore } from './store';
import { AUTOPLAY_HINT, GONE, MAX_NAME_LENGTH, REFUSED } from './texts';
import { loadMuted, saveMuted, siteLabel } from './site-mute';
import { dropLensIfSlowAtRest } from './glass/frames';
import { warmUp } from './glass/warm';
import { FULL } from './styles';
import { isSeason, loadFestive, saveFestive } from './new-year/season';
import { FORMING_MS } from './new-year/shapes';
import { splash } from './new-year/splash';
import { LANG } from '../shared/lang';
import { words } from '../words';
import type { ConfirmRequest, OwnPlayer, PanelActions, PanelDeps, Question } from './context';
import { PANEL_ID } from '../sync/extension/panel';
import type { Answer, Panel } from '../sync/extension/panel';
import type { TabInfo } from '../content/tab/tab-info';
import type { Note, Refused } from './texts';
import type { Root } from 'react-dom/client';

// Секунды участников бегут между снимками движка, но рисуем их, только пока панель открыта.
const TICK_MS = 250;

export interface PanelParts {
  sync: Panel;
  tab: TabInfo;
  player: OwnPlayer;
}

export class PanelController implements PanelActions {
  collapsed = true;
  summoned = false;
  // До чтения настройки накладка не рисуется вовсе: иначе на выключенном сайте кнопка успевала бы
  // мигнуть и пропасть.
  muted: boolean | null = null;
  festive: boolean | null = null;
  target: string | null = null;
  dialog: ConfirmRequest | null = null;
  name = words.guest;
  readonly store = new PanelStore();

  readonly #parts: PanelParts;
  readonly #host: HTMLDivElement;
  readonly #root: Root;
  readonly #activityListeners = new Set<() => void>();
  readonly #stops: Array<() => void> = [];
  #entering: 'create' | 'join' | null = null;
  #refused: Refused | null = null;
  #viewAt = 0;

  constructor(parts: PanelParts) {
    this.#parts = parts;
    // Панель осиротевшего экземпляра, который остался после обновления расширения, убираем.
    document.getElementById(PANEL_ID)?.remove();
    const host = document.createElement('div');
    host.id = PANEL_ID;
    host.lang = LANG;
    this.#host = host;
    const shadow = host.attachShadow({ mode: 'closed' });
    // Горячие клавиши плеера страницы (пробел, F, цифры, стрелки) не должны ловить ввод в поля панели.
    for (const type of ['keydown', 'keyup', 'keypress'] as const) {
      shadow.addEventListener(type, (e) => {
        const target = e.composedPath()[0] as { tagName?: string } | undefined;
        if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') e.stopPropagation();
      });
    }

    this.mount();
    const onFullscreen = (): void => this.mount();
    document.addEventListener('fullscreenchange', onFullscreen);
    this.#stops.push(() => document.removeEventListener('fullscreenchange', onFullscreen));
    this.#stops.push(parts.sync.onView(() => this.#onView()));
    const timer = setInterval(() => {
      if (!this.collapsed && this.joined) this.store.emit();
    }, TICK_MS);
    this.#stops.push(() => clearInterval(timer));
    void loadMuted().then((muted) => {
      this.muted = muted;
      this.render();
      if (!muted) requestIdleCallback(() => warmUp(shadow), { timeout: 1500 });
    });
    void this.#loadName();
    if (isSeason()) void loadFestive().then((on) => this.#dress(on));
    this.#stops.push(parts.sync.onSnowball((from) => {
      if (this.festive) splash(from);
    }));

    const deps: PanelDeps = { ...parts, panel: this, logoUrl: chrome.runtime.getURL('icons/icon128.png') };
    this.#root = createRoot(shadow);
    this.#root.render(<PanelContext value={deps}><PanelRoot /></PanelContext>);
  }

  // Хост переезжает целиком, вместе с теневым деревом, React этого не замечает. moveBefore оставляет фокус на
  // месте, а с appendChild поле ника потеряло бы его посреди слова и сохранило недописанное.
  mount(): void {
    const target: Element & { moveBefore?(node: Node, before: Node | null): void } = document.fullscreenElement ?? document.documentElement;
    if (this.#host.parentNode !== target) {
      if (this.#host.isConnected && target.moveBefore) target.moveBefore(this.#host, null);
      else target.appendChild(this.#host);
    }
    this.#host.toggleAttribute(FULL, document.fullscreenElement !== null);
  }

  keepMounted(): void {
    if (!this.#host.isConnected) this.mount();
  }

  destroy(): void {
    for (const stop of this.#stops) stop();
    this.#root.unmount();
    this.#host.remove();
  }

  // ---------- что показать ----------

  get joined(): boolean {
    const { link, code } = this.#parts.sync.view;
    // Пока сервер не ответил на код, это ещё не комната. Иначе форма исчезала бы вместе с набранным кодом.
    return (link === 'online' || link === 'lost') && code !== null;
  }

  get joining(): boolean {
    return this.#entering !== null || this.#parts.sync.view.link === 'connecting';
  }

  get statusText(): string {
    const { status } = words;
    if (this.#entering === 'create') return status.creating;
    if (this.#entering === 'join') return status.joining;
    const { link } = this.#parts.sync.view;
    return link === 'online' || link === 'lost' || link === 'connecting' ? status[link] : status.out;
  }

  get refused(): Refused | null {
    return this.#refused;
  }

  get gone(): Note | null {
    const { gone } = this.#parts.sync.view;
    return gone === null ? null : GONE[gone];
  }

  get hint(): Note | null {
    return this.#parts.sync.view.need?.what === 'any-press' ? AUTOPLAY_HINT : null;
  }

  sinceView(): number {
    return (performance.now() - this.#viewAt) / 1000;
  }

  leftRoomFilm(): boolean {
    const offered = this.#parts.sync.view.offer?.id;
    return offered !== undefined && offered === lastFilm();
  }

  // ---------- комната ----------

  create(name: string): void {
    this.#updateName(name);
    this.#enter('create', this.#parts.sync.create(this.name));
  }

  join(code: string, name: string): void {
    this.#updateName(name);
    this.#enter('join', this.#parts.sync.join(code, this.name));
  }

  leave(): void {
    forgetFilm();
    this.#refused = null;
    void this.#parts.sync.leave();
  }

  forgive(): void {
    if (this.#refused === null) return;
    this.#refused = null;
    this.render();
  }

  rename(name: string): Promise<unknown> {
    this.#updateName(name);
    const answer = this.#parts.sync.rename(this.name);
    this.#ask(answer);
    return answer;
  }

  kick(id: string): void {
    this.#ask(this.#parts.sync.kick(id));
  }

  // Не долетел так не долетел, отказом человека не беспокоим.
  throwSnowball(id: string): void {
    if (this.target !== null) return;
    this.target = id;
    setTimeout(() => {
      this.target = null;
      this.render();
    }, FORMING_MS);
    void this.#parts.sync.throwSnowball(id);
    this.render();
  }

  share(): void {
    this.#ask(this.#parts.sync.share());
  }

  acceptOffer(): void {
    this.#ask(this.#parts.sync.acceptOffer());
  }

  declineOffer(): void {
    this.#ask(this.#parts.sync.declineOffer());
  }

  // ---------- подтверждения ----------

  confirm(question: Question): void {
    this.dialog = { ...question, joined: this.joined };
    this.render();
  }

  acceptDialog(): void {
    const action = this.dialog?.action;
    this.closeDialog();
    action?.();
  }

  closeDialog(): void {
    this.dialog = null;
    this.render();
  }

  // ---------- показ ----------

  toggle(): void {
    this.collapsed = !this.collapsed;
    if (this.collapsed) this.dialog = null;
    this.render();
  }

  // Позвали иконкой расширения. На сайте, где панель выключена, это единственный способ её вернуть,
  // поэтому она обязана появиться, а не переключиться.
  summon(): void {
    this.summoned = true;
    this.collapsed = false;
    // Пока человек искал иконку, накладка могла спрятаться вместе с кнопками плеера.
    this.noteActivity();
    this.render();
  }

  // Спрашиваем не ради обратимости, а чтобы человек узнал, чем возвращать: иначе выключенный сайт
  // выглядит как поломка.
  muteSite(): void {
    this.confirm({
      text: words.ask.mute(siteLabel()),
      okLabel: words.ask.muteOk,
      action: () => {
        this.muted = true;
        this.summoned = false;
        this.collapsed = true;
        saveMuted(true);
        this.render();
      }
    });
  }

  unmuteSite(): void {
    this.muted = false;
    saveMuted(false);
    this.render();
  }

  setFestive(on: boolean): void {
    saveFestive(on);
    this.#dress(on);
  }

  onActivity(fn: () => void): () => void {
    this.#activityListeners.add(fn);
    return () => {
      this.#activityListeners.delete(fn);
    };
  }

  noteActivity(): void {
    for (const fn of [...this.#activityListeners]) fn();
  }

  render(): void {
    if (this.dialog !== null && this.dialog.joined !== this.joined) this.dialog = null;
    if (!this.collapsed) void dropLensIfSlowAtRest(this.#host);
    this.store.emit();
  }

  // ---------- внутреннее ----------

  #dress(on: boolean): void {
    this.festive = on;
    // Кто выключил праздник, в того и снежки не летят.
    this.#parts.sync.showSnowballs(on);
    this.render();
  }

  #onView(): void {
    this.#viewAt = performance.now();
    const { watching, offer, state } = this.#parts.sync.view;
    if (watching !== null && offer === null && state !== 'away') rememberFilm(watching.film.id);
    this.render();
  }

  #enter(how: 'create' | 'join', answer: Promise<Answer>): void {
    this.#entering = how;
    this.#refused = null;
    this.render();
    void answer.then((result) => {
      this.#entering = null;
      if (result.ok) this.collapsed = false;
      else this.#refused = { ...REFUSED[result.why] };
      this.render();
    });
  }

  #ask(answer: Promise<Answer>): void {
    void answer.then((result) => {
      this.#refused = null;
      // Поля здесь ни при чём, действие было кнопкой в комнате.
      if (!result.ok) this.#refused = { ...REFUSED[result.why], field: undefined };
      this.render();
    });
  }

  async #loadName(): Promise<void> {
    try {
      const { displayName } = await chrome.storage.local.get('displayName');
      if (typeof displayName !== 'string' || displayName === '') return;
      this.name = displayName;
      this.render();
    } catch {
      /* расширение обновили, этот экземпляр доживает */
    }
  }

  // Имя запоминаем, чтобы следующая вкладка открылась уже с ним.
  #updateName(raw: string): void {
    const name = raw.trim().slice(0, MAX_NAME_LENGTH);
    if (name === '' || name === this.name) return;
    this.name = name;
    try {
      chrome.storage.local.set({ displayName: name }).catch(() => {});
    } catch {
      /* имя просто не сохранится */
    }
  }
}
