// Один человек. Его компьютер, браузер, вкладка и руки.
import { startBackground, type Background } from '../../src/sync/extension/background'
import type { JournalEntry } from '../../src/sync/extension/journal'
import type { PanelView } from '../../src/sync/extension/panel'
import type { PortLike, SocketLike } from '../../src/sync/extension/platform'
import type { Catalog, Doc } from './doc'
import { Animego, Catalogue, Films, Kinopoisk, Serial, TwoPlayers, Yummy, type FakeSite } from './sites'
import { Machine, type Sim } from './sim'
import { FakeVideo, type Net, type VideoOptions } from './video'
import { channel, type FakePort, type Road, type Server } from './wires'

/** Чем этот человек отличается от других. */
export interface Taste {
  net: Net
  /** Ответ сервера сайта на выбор серии, мс. */
  siteDelay(): number
  /** Рекламные ролики перед серией в AniBoom, мс, и тишина перед ними. */
  ads: number[]
  adSilence(): number
  /** Насколько меню страницы отстаёт от серии, которую AniBoom сменил внутри себя. Бывает и на миг раньше. */
  menuLag(): number
  /** Реклама в потоке Кинопоиска перед первой серией, секунды. */
  preroll: number
  /** С какой секунды Кинопоиск продолжает серию сам. */
  resume(): number
  /** Кинопоиск знает, где титры. */
  knowsCredits: boolean
  /** Плеер Кинопоиска меняет серию в два приёма, и адрес сменяется между ними. */
  twoSteps: boolean
  /** Нерабочие плееры. Сайт помечает их сразу, после попытки сам уходит на другой или молчит. */
  broken: string[]
  marksBroken: boolean
  siteSwitches: boolean
  /** Живой Kodik после щелчка 250 мс ждёт, не двойной ли он, и только потом встаёт или идёт. Двойной ничего не меняет. */
  clickDelay: number
  /** Живой Kodik сначала показывает видео на паузе, а пускает его, когда есть данные, и порой чуть позже. null - пускает сразу. */
  startDelay: (() => number) | null
  /** Видео Kodik нарезано с щелями на стыках, и hls.js перешагивает их сам. */
  sliced: boolean
  /** Самая длинная такая щель, секунды. */
  gap: number
  /** Kodik пишет «Сервер с видео не отвечает». На живом сайте так бывает в одном пуске из двенадцати. */
  flaky(): boolean
  /** Сколько фрейм с ошибкой перезагружается, мс. */
  reload(): number
  /** Сколько грузится новая страница обычного сайта и через сколько она понимает, какой на ней фильм, мс. */
  pageLoad(): number
  filmDelay: number
  /** Сколько старая страница прощается, мс. */
  unload: number
  /** Kodik со списками открывается на серии, которую смотрели последней, а сами списки показывает позже кнопки пуска. */
  remembers: boolean
  listDelay: number
  /** Серии и плееры, которых у этого человека нет в списке. */
  missing: string[]
  /** Лента серий длинная, весь список сайт не показывает. */
  longList: boolean
  /** Браузер разрешает звук без нажатия. */
  soundAllowed: boolean
  /** Следующую серию в конце включает сам плеер или сама страница AnimeGO. */
  autoNext: boolean
  pageNext: boolean
  /** На YummyAnime есть второй плеер, и озвучек в нём меньше. */
  secondPlayer: boolean
  /** Насколько занятая страница задерживает события видео, мс. */
  busy(): number
  /** Какую озвучку сайт ставит вместо отсутствующей. 0 - первую, -1 - последнюю. */
  favourite: 0 | -1
}

const TAB = 1
/** Сколько надо держать кнопку, чтобы AniBoom ускорил видео. */
const HOLD_SPEED_MS = 300
/** Столько service worker живёт без дела. */
const IDLE_MS = 30_000

/** Один запуск service worker. */
interface Worker {
  alive: boolean
  ports: FakePort[]
  sockets: SocketLike[]
  usedAt: number
  background: Background
}

export class Browser {
  /** Расширение обновили, старые скрипты осиротели. */
  updated = false
  /** Сколько раз браузер будил worker. */
  starts = 0
  private readonly disk = new Map<string, unknown>()
  private worker: Worker | null = null
  private readonly oldEntries: JournalEntry[] = []

  constructor(
    private readonly sim: Sim,
    private readonly machine: Machine,
    private readonly server: Server,
    private readonly road: Road,
  ) {
    this.disk.set('mirix:journal', true)
    const watch = () => {
      if (this.worker && sim.now - this.worker.usedAt > IDLE_MS && !machine.isAsleep) this.stopWorker()
      sim.after(1000, watch)
    }
    watch()
  }

  connect(): FakePort {
    this.worker ??= this.startWorker()
    const { worker } = this
    const [content, background] = channel(this.sim, TAB, () => (worker.usedAt = this.sim.now))
    worker.ports.push(background)
    worker.usedAt = this.sim.now
    // onConnect в браузере всегда приходит раньше первого сообщения.
    worker.background.accept(background as PortLike)
    return content
  }

  /** Браузер убил service worker, ничего ему не сказав. */
  stopWorker(): void {
    const { worker } = this
    if (!worker) return
    worker.alive = false
    this.oldEntries.push(...worker.background.journal.read())
    this.worker = null
    worker.sockets.forEach(socket => socket.close())
    worker.ports.forEach(port => port.disconnect())
  }

  /** Новая версия расширения. Память сеанса при этом пропадает. */
  update(): void {
    this.updated = true
    this.stopWorker()
    this.disk.clear()
  }

  get isWorking(): boolean {
    return this.worker !== null
  }

  journal(): JournalEntry[] {
    return [...this.oldEntries, ...(this.worker?.background.journal.read() ?? [])]
  }

  private startWorker(): Worker {
    this.starts++
    const { machine, disk, sim } = this
    const worker: Worker = { alive: true, ports: [], sockets: [], usedAt: sim.now, background: null! }
    worker.background = startBackground({
      server: 'wss://mirix.test/ws/v3',
      host: machine.host(() => worker.alive),
      socket: () => {
        const socket = this.server.connect(this.road, machine)
        // Живое соединение не даёт браузеру усыпить worker.
        socket.addEventListener('message', () => (worker.usedAt = sim.now))
        worker.sockets.push(socket)
        return onlyWhile(socket, () => worker.alive)
      },
      storage: {
        get: async key => (disk.has(key) ? { [key]: structuredClone(disk.get(key)) } : {}),
        set: async items => Object.entries(items).forEach(([key, value]) => worker.alive && disk.set(key, structuredClone(value))),
        remove: async key => void (worker.alive && disk.delete(key)),
      },
    })
    return worker
  }
}

/** Соединение мёртвого worker больше никого не зовёт. */
function onlyWhile(socket: SocketLike, alive: () => boolean): SocketLike {
  return {
    get readyState() {
      return socket.readyState
    },
    send: text => socket.send(text),
    close: () => socket.close(),
    addEventListener: (type: string, listener: (event: any) => void) =>
      socket.addEventListener(type as 'message', event => alive() && listener(event)),
  }
}

export class Tab {
  activated = false
  site: FakeSite | null = null
  /** Серия, которую в плеере со списками смотрели последней. */
  lastShown: string | null = null
  /** Держит кнопку мыши на видео. */
  isHolding = false
  /** Как редко браузер даёт таймеры фоновой вкладке. 0 - вкладка на виду. */
  hiddenGap = 0
  readonly docs = new Set<Doc>()
  readonly machine: Machine
  readonly browser: Browser
  readonly taste: Taste
  private url = ''
  private kept: { site: FakeSite; docs: Doc[]; url: string } | null = null

  constructor(
    readonly sim: Sim,
    readonly name: string,
    server: Server,
    readonly road: Road,
    private readonly catalog: Catalog,
    taste: Partial<Taste> = {},
  ) {
    this.taste = {
      net: { delay: () => sim.between(30, 90), speed: 8 },
      siteDelay: () => (sim.random() < 0.1 ? sim.between(300, 1000) : sim.between(80, 130)),
      menuLag: () => (sim.random() < 0.5 ? sim.between(-10, 10) : sim.between(0, 900)),
      ads: [], adSilence: () => sim.between(4500, 6000), preroll: 0, knowsCredits: false, twoSteps: false,
      resume: () => (sim.random() < 0.5 ? 0 : sim.between(30, 600)),
      broken: [], marksBroken: true, siteSwitches: false, missing: [], clickDelay: 0, startDelay: null, sliced: false, gap: 0.6, flaky: () => false, reload: () => sim.between(100, 700), pageLoad: () => sim.between(200, 1500), filmDelay: 0, unload: 0, remembers: false, listDelay: 0, longList: false,
      soundAllowed: true, autoNext: true, pageNext: false, secondPlayer: false, busy: () => 0, favourite: 0,
      ...taste,
    }
    this.machine = new Machine(sim, sim.between(-3e5, 3e5), sim.between(-5e-5, 5e-5))
    this.browser = new Browser(sim, this.machine, server, road)
  }

  open(url: string): void {
    this.site?.close()
    this.url = url
    const { hostname, pathname } = new URL(url)
    const [title = '', address] = pathname.slice(1).split('/')
    const episode = address ?? '1'
    if (title === '') this.site = new Catalogue(this)
    else if (hostname === 'animego.test') this.site = new Animego(this, title, this.catalog)
    else if (hostname === 'yummy.test') this.site = new Yummy(this, title, this.catalog)
    else if (hostname === 'films.test') this.site = new Films(this, title, episode)
    else if (hostname === 'two.test') this.site = new TwoPlayers(this)
    else if (hostname === 'serial.test') this.site = new Serial(this, title, address, this.catalog)
    else this.site = new Kinopoisk(this, title, episode)
  }

  /** Сайт сменил адрес, не перезагружая страницу. */
  changeAddress(url: string): void {
    this.url = url
  }

  /** Ушёл на другую страницу, а эту браузер придержал в памяти. */
  goAway(url: string): void {
    this.kept = { site: this.site!, docs: [...this.docs], url: this.url }
    this.kept.docs.forEach(doc => doc.freeze())
    this.site!.video?.sleep(true)
    this.site = null
    this.open(url)
  }

  /** Кнопка «назад». Прошлая страница оживает целиком. */
  goBack(): void {
    const { site, docs, url } = this.kept!
    this.site!.close()
    this.site = site
    this.url = url
    site.video?.sleep(false)
    docs.forEach(doc => doc.thaw())
  }

  /** Перезагрузка. Разрешение на звук пропадает, сайт открывается на своей первой серии. */
  reload(): void {
    this.activated = false
    this.follow(this.url)
  }

  /** Переход по ссылке. Старая страница уже умерла, а скрипт новой ещё не запустился. */
  follow(url: string): void {
    this.site?.close()
    this.site = null
    this.url = url
    this.sim.after(this.sim.between(300, 600), () => this.site ?? this.open(this.url))
  }

  newVideo(options: Partial<VideoOptions> = {}): FakeVideo {
    const video = new FakeVideo(this.sim, {
      net: this.taste.net,
      allowed: () => this.activated || this.taste.soundAllowed,
      drift: this.sim.between(-5e-5, 5e-5),
      busy: () => this.taste.busy(),
      ...options,
    })
    this.machine.watchSleep(asleep => video.sleep(asleep))
    return video
  }

  /** Свернуть вкладку или показать. gap - как редко браузер пускает таймеры. */
  hide(gap: number): void {
    this.hiddenGap = gap
    this.docs.forEach(doc => doc.noticeVisibility())
  }

  // Что видит человек

  get video(): FakeVideo | null {
    return this.site?.video ?? null
  }

  /** Секунда серии, а не потока. */
  get second(): number {
    return this.video ? this.site!.toEpisode(this.video.currentTime) : NaN
  }

  get view(): PanelView {
    return this.site!.panel.view
  }

  get animego(): Animego {
    return this.site as Animego
  }

  get isOffline(): boolean {
    return this.road.outages.some(([from, to]) => this.sim.now >= from && this.sim.now < to)
  }

  /** Кадры серии идут. */
  plays(): boolean {
    return (this.video?.flows() ?? false) && !this.site!.showsAd
  }

  // Руки

  click(): void {
    this.site!.clickPlayer()
  }

  /** Наушники, медиаклавиша, плавающее окно. Страница видит только сам факт. */
  mediaKey(): void {
    const video = this.video!
    if (video.paused) void video.play()
    else video.pause()
  }

  /** Нажатие на полосу времени. */
  seek(to: number): void {
    const { site } = this
    const video = this.video!
    if (site!.player === 'aniboom') return this.seekWithPause(video, site!.playerDoc!, to)
    site!.playerDoc!.tap()
    if (site instanceof Kinopoisk) site.wakeAfterSeek()
    video.currentTime = site!.toVideo(to)
  }

  /** AniBoom ставит видео на паузу, пока кнопка мыши нажата на полосе, а отпустили - перематывает и пускает дальше. */
  private seekWithPause(video: FakeVideo, doc: Doc, to: number): void {
    const wasPlaying = !video.paused
    doc.touch('down')
    video.pause()
    // Быстрый щелчок страница видит как нажатие и отпускание в один миг.
    this.sim.after(this.sim.random() < 0.5 ? 0 : this.sim.between(20, 90), () => {
      doc.touch('up')
      video.currentTime = to
      if (wasPlaying) void video.play().catch(() => {})
    })
  }

  arrow(by: number): void {
    this.site!.playerDoc!.touch('key')
    this.video!.currentTime += by
  }

  /** Пробел. Плеер отвечает на него сразу, двойного нажатия не ждёт. */
  space(): void {
    this.site!.playerDoc!.touch('key')
    this.mediaKey()
  }

  /** Скорость в меню плеера. */
  setSpeed(speed: number): void {
    this.site!.playerDoc!.tap()
    this.video!.playbackRate = speed
  }

  /**
   * Нажал на видео в AniBoom и держит, а отпускает тем, что здесь вернулось. Через 300 мс плеер ускоряет вдвое, стоявшее
   * видео ещё и пускает. Отпустили - ставит скорость 1 и возвращает паузу, если она была. Щелчком он это не считает.
   * returnsOwn - плеер, который вместо единицы возвращает скорость, какую застал.
   */
  holdVideo(returnsOwn = false): () => void {
    const doc = this.site!.playerDoc!
    const video = this.video!
    let found: { paused: boolean; rate: number } | null = null
    this.isHolding = true
    doc.touch('down')
    doc.after(HOLD_SPEED_MS, () => {
      if (!this.isHolding) return
      found = { paused: video.paused, rate: video.playbackRate }
      if (found.paused) void video.play().catch(() => {})
      video.playbackRate = 2
    })
    return () => {
      this.isHolding = false
      if (!doc.alive) return
      doc.touch('up')
      if (!found) return
      video.playbackRate = returnsOwn ? found.rate : 1
      if (found.paused) video.pause()
    }
  }

  async drag(points: number[]): Promise<void> {
    const doc = this.site!.playerDoc!
    doc.touch('down')
    for (const to of points) {
      this.video!.currentTime = this.site!.toVideo(to)
      await this.sim.run(60)
    }
    doc.touch('up')
  }
}
