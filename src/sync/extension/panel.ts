// Что панель получает и чем управляет. Панель ничего не считает, а только рисует последний снимок.
import type { Film, Mode, Part, Selection, WaitReason } from '../shared/protocol'
import type { Stop } from './platform'

/** Id узла, в котором лежит панель. По нему движок узнаёт, что печатают в её поле, а не жмут клавиши плеера. */
export const PANEL_ID = 'kino-together-root'

export interface Panel {
  /** Последний снимок. Есть всегда, до ответа service worker это снимок без комнаты с link 'connecting'. */
  readonly view: PanelView
  /** Сразу зовёт слушателя с нынешним снимком, дальше после каждого изменения и раз в секунду, пока видео идёт. */
  onView(listener: (view: PanelView) => void): Stop

  /** Создать комнату. Если на странице есть фильм, комната сразу смотрит его с текущей секунды. */
  create(name: string): Promise<Answer>
  /** Войти по коду. Регистр и пробелы не важны. Своё видео подстраивается под комнату, а не наоборот. */
  join(code: string, name: string): Promise<Answer>
  /** Выйти. Действует сразу, даже без связи. Плеер остаётся как есть. */
  leave(): Promise<Answer>
  /** Сменить своё имя, не выходя из комнаты. Чужое сменить нельзя. */
  rename(name: string): Promise<Answer>
  /** Исключить участника по id из view.people. */
  kick(id: string): Promise<Answer>
  /** Перевести комнату на фильм, открытый в этой вкладке. Доступно при view.canShare. */
  share(): Promise<Answer>
  /** Открыть у себя фильм комнаты из view.offer. */
  acceptOffer(): Promise<Answer>
  /** Отказаться. Предложение вернётся, только если комната перейдёт на другой фильм. */
  declineOffer(): Promise<Answer>

  /** Бросить снежок в участника, у которого есть snow. Чаще раза в полторы секунды он не долетит. */
  throwSnowball(id: string): Promise<Answer>
  /** Покажет ли панель прилетевший снежок. Пока она этого не сказала, в человека не бросают. */
  showSnowballs(on: boolean): void
  /** В человека попали снежком. from - имя того, кто бросил. */
  onSnowball(listener: (from: string) => void): Stop
}

/** Ответ приходит всегда, не позже десяти секунд. */
export type Answer = { ok: true } | { ok: false; why: Refusal }

export type Refusal =
  | 'no-room' // комнаты с таким кодом нет
  | 'full'
  | 'bad-code' // код не из шести допустимых знаков, на сервер не ходили
  | 'bad-name' // пустое имя
  | 'busy' // сервер занят или попыток слишком много
  | 'version' // расширение пора обновить
  | 'offline' // сервер не ответил
  | 'not-now' // действие сейчас не имеет смысла, например share без фильма

export interface PanelView {
  /** none - человек не в комнате. connecting - входит. online - всё хорошо. lost - связь пропала, движок возвращается сам. */
  link: 'none' | 'connecting' | 'online' | 'lost'
  /** Код комнаты или null. */
  code: string | null
  people: PanelPerson[]
  /** Что смотрит комната. null, если ещё ничего. */
  watching: { film: Film; picked: Selection } | null
  /** Строка состояния. */
  state: PanelState
  /** Насколько свой плеер впереди комнаты, секунды. Минус значит отстаёт. null, если сравнивать нечего. */
  drift: number | null
  /** Свой круг до сервера, мс. null без связи. */
  ping: number | null
  /** Кого ждёт комната. Пусто, если никого. */
  waitingFor: { id: string; name: string; why: WaitReason }[]
  /** Что нужно от человека. null, если ничего. */
  need: Need | null
  /** Комната смотрит другой фильм. null, если тот же или человек уже отказался. */
  offer: Film | null
  /** На странице есть фильм, и он не тот, что в комнате. */
  canShare: boolean
  /** Почему человек больше не в комнате, если вышел не сам. Пропадает после следующего create или join. */
  gone: 'kicked' | 'no-room' | 'version' | null
}

export type PanelState =
  | 'none' // не в комнате или комната пуста
  | 'together' // идём вместе
  | 'paused' // пауза, которую поставил человек
  | 'waiting' // ждём кого-то из waitingFor
  | 'loading' // своё видео грузится или переключается
  | 'catching' // свой плеер догоняет комнату
  | 'ad' // своя реклама
  | 'away' // эта вкладка на другой странице
  | 'ended' // серия кончилась

export type Need =
  /** Браузер не дал запустить видео со звуком. Поможет любое нажатие на странице, движок поймает его сам. */
  | { what: 'any-press' }
  /**
   * Повторить общий выбор не вышло. Пусть человек сам выберет подходящий пункт в меню сайта.
   * Такой выбор остаётся личным и комнату не переключает.
   */
  | { what: 'pick'; part: Part; wanted: string }
  /** Ни один плеер из списка не заработал. */
  | { what: 'no-player' }

export interface PanelPerson {
  id: string
  name: string
  me: boolean
  online: boolean
  /** moving играет, still и idle стоит, loading грузится, ad реклама. null, если ещё неизвестно. */
  mode: Mode | null
  /** Секунда серии на момент снимка. */
  position: number | null
  /** Круг участника до сервера, мс. null, если он без связи. */
  ping: number | null
  /** Можно бросить в него снежок. */
  snow: boolean
}
