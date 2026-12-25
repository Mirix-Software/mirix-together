// Зависимости панели, общие для всего дерева. Состав фиксируется один раз при монтировании.
import { createContext, useContext } from 'react';
import type { PanelStore } from './store';
import type { TabInfo } from '../content/tab/tab-info';
import type { Panel } from '../sync/extension/panel';
import type { Note, Refused } from './texts';

// О чём спрашиваем, прежде чем сделать.
export interface Question {
  title?: string;
  text: string;
  okLabel: string;
  // Действие не вернуть, кнопка красная.
  danger?: boolean;
  action: () => void;
}

// Вопрос на экране и были ли мы в комнате, когда его задали.
export interface ConfirmRequest extends Question {
  joined: boolean;
}

// То, чего движок не знает: открыта ли панель, что в ней спрашивают, что она ответила на нажатие.
export interface PanelActions {
  readonly store: PanelStore;
  readonly collapsed: boolean;
  readonly statusText: string;
  // Отказ на последнее нажатие. Каждый раз новый объект, по нему видно, что отказали снова.
  readonly refused: Refused | null;
  // Почему человек больше не в комнате.
  readonly gone: Note | null;
  readonly hint: Note | null;
  // Идёт вход в комнату, кнопки входа заблокированы.
  readonly joining: boolean;
  readonly joined: boolean;
  readonly dialog: ConfirmRequest | null;
  // Позвали иконкой расширения на этой странице.
  readonly summoned: boolean;
  // Выключена ли накладка на этом сайте. null, пока настройку не прочитали.
  readonly muted: boolean | null;
  // Новогодний вид, включён или нет. null, когда не праздники.
  readonly festive: boolean | null;
  // В кого только что бросили снежок. null, когда новый уже готов.
  readonly target: string | null;
  readonly name: string;
  // Секунды идущего видео между снимками движка.
  sinceView(): number;
  toggle(): void;
  confirm(question: Question): void;
  acceptDialog(): void;
  closeDialog(): void;
  muteSite(): void;
  unmuteSite(): void;
  create(name: string): void;
  join(code: string, name: string): void;
  leave(): void;
  // Отказ прочитали или исправили то, на что он жаловался.
  forgive(): void;
  // Своё имя в комнате. Ответ приходит вместе с новым снимком.
  rename(name: string): Promise<unknown>;
  kick(id: string): void;
  setFestive(on: boolean): void;
  throwSnowball(id: string): void;
  share(): void;
  acceptOffer(): void;
  declineOffer(): void;
  // Комната смотрит то, с чего человек сам только что ушёл.
  leftRoomFilm(): boolean;
  onActivity(fn: () => void): () => void;
}

// Что спрашиваем у страницы: своё ли видео в этом окне, играет ли оно, сколько ещё идти рекламе.
export interface OwnPlayer {
  hasVideo(): boolean;
  playing(): boolean;
  adRemaining(): number | null;
}

export interface PanelDeps {
  sync: Panel;
  tab: TabInfo;
  player: OwnPlayer;
  panel: PanelActions;
  logoUrl: string;
}

export const PanelContext = createContext<PanelDeps | null>(null);

export function usePanel(): PanelDeps {
  const deps = useContext(PanelContext);
  if (deps === null) throw new Error('[Mirix] панель отрисована вне PanelContext');
  return deps;
}
