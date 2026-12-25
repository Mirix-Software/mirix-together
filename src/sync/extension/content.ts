// Вход для контент-скриптов. startPage зовёт скрипт верхнего окна, startFrame скрипт вложенного фрейма.
//
// Перезагрузку страницы, переход на другой адрес и перезапуск service worker переживают комната, имя, место
// в списке, неотправленные нажатия, личные замены плеера и озвучки, отказ от предложения и включённый журнал.
// Всё это хранит service worker по номеру вкладки, коду страницы ничего запоминать не нужно.
// Закрытие вкладки и перезапуск браузера не переживает ничего, код комнаты надо вписать заново.
import type { Item, Part } from '../shared/protocol'
import { browserHost, pageSenses } from './browser'
import { Channel } from './channel'
import { Desk } from './desk'
import { fitFilm, fitItem, fitMenu } from './fit'
import type { FromContent, ToContent, Why } from './inner'
import type { Panel } from './panel'
import type { Host, PortLike, Senses, Stop } from './platform'
import { PlayerAgent } from './player'
import type { SiteMenu, SitePage, SitePlayer } from './site'

export interface FrameParts {
  /**
   * Открыть канал в service worker, `() => chrome.runtime.connect({ name: 'mirix' })`.
   * Движок зовёт это сам при старте и каждый раз, когда браузер перезапустил service worker.
   */
  connect(): PortLike
  /** Меню, если оно в этом окне. */
  menu?: SiteMenu
  /** Плеер, если видео в этом окне есть или появится. */
  player?: SitePlayer
  /** Только для тестов. */
  host?: Host
  senses?: Senses
}

export interface PageParts extends FrameParts {
  page: SitePage
}

export interface Running {
  /** Отключиться. Плеер остаётся как есть. Нужно, если расширение обновили и скрипт осиротел. */
  stop(): void
}

export interface RunningPage extends Running {
  panel: Panel
}

/**
 * Верхнее окно. Звать один раз, как только есть document.body, даже если фильма на странице нет.
 * Человек мог уйти из фильма в каталог, и друзья должны это увидеть.
 */
export function startPage(parts: PageParts): RunningPage {
  const desk: Desk = new Desk(parts.host ?? browserHost, message => script.send(message))
  const script = new Script(parts, parts.page, desk)
  return { panel: desk, stop: () => script.stop() }
}

/**
 * Вложенный фрейм. Звать, только если это фрейм плеера, то есть menu или player не пустые.
 * В рекламных и чужих фреймах не звать совсем.
 */
export function startFrame(parts: FrameParts): Running {
  const script = new Script(parts)
  return { stop: () => script.stop() }
}

/** Канал рвётся раз за разом. Столько раз за это время поднимаем сразу, дальше раз в секунду. */
const RECONNECTS_MAX = 5
const RECONNECTS_WINDOW_MS = 10_000
const RECONNECT_LATER_MS = 1000
const GESTURE_GAP_MS = 200

/** Наш скрипт в одном окне. Вне комнаты ни на что не подписан и молчит, чтобы service worker мог спать. */
class Script {
  private readonly host: Host
  private readonly senses: Senses
  private readonly channel: Channel
  private readonly stops: Stop[]
  private attending: (Stop | undefined)[] | null = null
  private player: PlayerAgent | null = null
  /** Service worker ответил, в комнате ли вкладка. */
  private answered = false
  private logging = false
  /** Что service worker уже знает. */
  private told = { film: '', menu: '' }
  private gestureAt = -Infinity
  private connects: number[] = []
  private retry: Stop = () => {}

  constructor(
    private readonly parts: FrameParts,
    private readonly page?: SitePage,
    private readonly desk?: Desk,
  ) {
    this.host = parts.host ?? browserHost
    this.senses = parts.senses ?? pageSenses()
    this.channel = new Channel(parts.connect, {
      open: () => this.introduce(),
      message: message => this.hear(message),
      lost: () => this.reconnect(),
    })
    this.stops = [this.senses.onReturn(() => this.channel.renew())]
    if (!page) this.stops.push(this.senses.onCall(() => this.channel.connect()))
    this.channel.connect()
  }

  send = (message: FromContent): void => this.channel.send(message)

  private log = (what: string, why: Why): void => {
    if (this.logging) this.send({ k: 'log', what, why })
  }

  stop(): void {
    this.rest()
    this.retry()
    this.stops.forEach(stop => stop())
    this.channel.close()
  }

  private introduce(): void {
    this.connects.push(this.host.steady())
    this.answered = false
    this.told = { film: '', menu: '' }
    this.send({ k: 'hello', top: this.page !== undefined, menu: this.parts.menu !== undefined })
    this.desk?.tellSnow()
    if (!this.attending) return
    this.tellFilm()
    this.tellMenu()
    this.player?.repeat()
  }

  /** Вне комнаты закрытый канал никому не нужен. В комнате поднимаем сразу, таймеры фоновой вкладки слишком редки. */
  private reconnect(): void {
    this.retry()
    if (this.answered && !this.attending) return
    const now = this.host.steady()
    this.connects = this.connects.filter(at => now - at < RECONNECTS_WINDOW_MS)
    if (this.connects.length < RECONNECTS_MAX) this.channel.connect()
    if (!this.channel.isOpen) this.retry = this.host.after(RECONNECT_LATER_MS, () => this.channel.connect())
  }

  private hear(message: ToContent): void {
    switch (message.k) {
      case 'state':
        this.answered = true
        this.logging = message.log
        if (message.inRoom) this.attend()
        else this.rest()
        return
      case 'order':
        return this.player?.obey(message.order)
      case 'tick':
        return this.player?.poke()
      case 'restart':
        return this.player?.restart()
      case 'gesture':
        return this.player?.unblockSoon()
      case 'choose':
        return this.choose(message.part, message.key)
      case 'open':
        return this.page?.open(message.url)
      case 'view':
        return this.desk?.show(message.view)
      case 'answer':
        return this.desk?.hear(message.id, message.answer)
      case 'snowball':
        return this.desk?.hit(message.from)
    }
  }

  // В комнате

  private attend(): void {
    if (this.attending) return
    const { menu, player } = this.parts
    this.attending = [
      this.page?.onChange(() => this.tellFilm()),
      menu?.onChange(() => this.tellMenu()),
      menu?.onPick((part, item) => this.picked(part, item)),
      this.senses.onGesture(({ kind }) => kind !== 'up' && this.tellGesture()),
    ]
    if (this.page) this.senses.callFrames()
    // Сначала меню, потом плеер. По меню service worker поймёт, к какой серии относится видео.
    this.tellFilm()
    this.tellMenu()
    if (player) this.player = new PlayerAgent(this.host, player, this.senses, this.send, this.log)
  }

  private rest(): void {
    this.attending?.forEach(stop => stop?.())
    this.attending = null
    this.player?.stop()
    this.player = null
  }

  private tellFilm(): void {
    if (!this.page) return
    const film = fitFilm(this.page.film())
    const text = JSON.stringify(film)
    if (text !== this.told.film) this.send({ k: 'film', film })
    this.told.film = text
  }

  private tellMenu(): void {
    if (!this.parts.menu) return
    const look = fitMenu(this.parts.menu.look())
    const text = JSON.stringify(look)
    if (text !== this.told.menu) this.send({ k: 'menu', look })
    this.told.menu = text
  }

  private tellGesture(): void {
    const now = this.host.steady()
    if (now - this.gestureAt < GESTURE_GAP_MS) return
    this.gestureAt = now
    this.send({ k: 'gesture' })
  }

  private picked(part: Part, item: Item): void {
    this.send({ k: 'pick', part, item: fitItem(item), at: this.host.now() })
    // Сайт обработает нажатие в этом же проходе, итог смотрим сразу после него.
    this.host.after(0, () => this.attending && this.tellMenu())
  }

  private choose(part: Part, key: string): void {
    const { menu } = this.parts
    if (!menu) return
    const look = menu.look()
    // Пока приказ шёл, сайт мог начать менять серию. Озвучки и плееры в списках ещё от прошлой.
    const late = part !== 'episode' && !look.settled
    // Или человек сам нажал то же самое. Второе нажатие на AnimeGO отметит серию просмотренной.
    if (!late && look[part]?.chosen?.key !== key) menu.press(part, key)
    this.tellMenu()
  }
}
