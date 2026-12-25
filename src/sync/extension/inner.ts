// Сообщения внутри вкладки, между контент-скриптами и service worker. Наружу не выходят.
import type { Deed, Film, Item, Mode, Part, RoomState } from '../shared/protocol'
import type { Answer, PanelView } from './panel'
import type { FramePlace } from './platform'
import type { MenuLook } from './site'

export type Why = Record<string, string | number | boolean | null>

export type FromContent =
  /** Первое в каждом новом канале. menu - этот скрипт ещё расскажет о меню. */
  | { k: 'hello'; top: boolean; menu: boolean }
  | { k: 'film'; film: Film | null }
  | { k: 'menu'; look: MenuLook }
  | { k: 'pick'; part: Part; item: Item; at: number }
  | { k: 'player'; report: PlayerReport }
  | { k: 'press'; n: number; at: number; deed: Deed }
  | { k: 'gesture' }
  /** Часы машины прыгнули. */
  | { k: 'jump' }
  | { k: 'ask'; id: number; ask: PanelAsk }
  /** Покажет ли панель этой страницы снежок. */
  | { k: 'snow'; on: boolean }
  | { k: 'log'; what: string; why: Why }

export type PanelAsk =
  | { do: 'create'; name: string }
  | { do: 'join'; code: string; name: string }
  | { do: 'rename'; name: string }
  | { do: 'kick' | 'snowball'; id: string }
  | { do: 'leave' | 'share' | 'acceptOffer' | 'declineOffer' }

export interface PlayerReport {
  /** Номер видео в этом окне. Растёт при новом элементе или источнике, 0 - видео ещё не было. */
  video: number
  mode: Mode
  position: number | null
  at: number
  duration: number | null
  /** Насколько плеер впереди комнаты. null, если сравнивать нечего. */
  drift: number | null
  /** Плеер рабочий, у этого номера уже были кадры или реклама. */
  works: boolean
  /** Плеер показал ошибку, и заново его ещё не начинали. */
  failed: boolean
  /** Кадры этого номера уже шли. */
  moved: boolean
  /** Пуск на заставке нажимали, мы или человек. */
  started: boolean
  /** Титры или последние секунды. Отсюда плеер может сам уйти на следующую серию. */
  ending: boolean
  hidden: boolean
  /** Где плеер на странице и сколько места занимает. По этому выбираем главный, если их несколько. */
  place: FramePlace
}

export type ToContent =
  /** Ответ на hello и любая перемена. Вне комнаты скрипт молчит. log - писать ли в журнал. */
  | { k: 'state'; inRoom: boolean; log: boolean }
  | { k: 'order'; order: Order }
  | { k: 'choose'; part: Part; key: string }
  | { k: 'gesture' }
  /** Вкладка в фоне, её таймерам верить нельзя. Посмотри на плеер сейчас. */
  | { k: 'tick' }
  /** Плеер показал ошибку. Начни его заново. */
  | { k: 'restart' }
  | { k: 'open'; url: string }
  | { k: 'view'; view: PanelView }
  | { k: 'answer'; id: number; answer: Answer }
  /** В человека попал снежок. from - имя того, кто бросил. */
  | { k: 'snowball'; from: string }

export interface Order {
  /** Комната с учётом всего, что люди этой вкладки уже нажали. null - её ещё нет. */
  room: RoomState | null
  me: string
  /** Последнее нажатие этого скрипта, которое уже вошло в room. */
  seen: number
  /** Часы сервера минус часы машины. null - часы прыгнули, новый сдвиг ещё не измерен. */
  offset: number | null
  /** Это плеер общей серии. Новое видео сначала опознаёт service worker, до этого его не трогаем. */
  follow: boolean
  /** Комната возьмёт секунду этого плеера. Дай ему пойти самому. */
  lead: boolean
}
