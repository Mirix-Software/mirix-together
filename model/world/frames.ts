// Плееры в чужих фреймах. Kodik и AniBoom ведут себя так, как их намерили на живых сайтах.
import { startFrame, type Running } from '../../src/sync/extension/content'
import type { MenuLook, PlayerLook, SiteMenu, SitePlayer } from '../../src/sync/extension/site'
import type { Item, Part } from '../../src/sync/shared/protocol'
import { Doc, item, lengthOf, Signal, type Catalog } from './doc'
import type { Tab } from './tab'
import type { FakeVideo } from './video'

/** Что фрейм говорит странице вокруг. */
export interface Outside {
  /** Плеер сам перешёл на эту серию. */
  moved?(episode: string): void
  /** Плеер не смог. */
  failed?(): void
  /** Фрейм перезагружает сам себя. */
  reload?(): void
  ended?(): void
}

/** Заставка с кнопкой, потом видео. У AniBoom до серии реклама, а внутри своя кнопка следующей серии. */
export class PlayerFrame implements SitePlayer {
  readonly doc: Doc
  readonly running: Running
  video: FakeVideo | null = null
  private started = false
  private ad = false
  private failed = false
  private reload = 0
  /** Первый щелчок сделан, ждём второго. */
  private clicking = false
  /** Кнопка уже видна, но первые мгновения нажатий не слышит. */
  private readonly listensAt: number
  /** Когда страница узнает о последней смене серии внутри плеера. */
  private toldAt = 0
  protected readonly changed = new Signal()
  private readonly startPressed = new Signal()

  constructor(
    protected readonly tab: Tab,
    private readonly kind: string,
    public episode: string,
    private readonly outside: Outside = {},
    menu?: SiteMenu,
    place = { area: 640 * 360, order: [0] },
  ) {
    this.doc = new Doc(tab, place)
    this.listensAt = tab.sim.now + tab.sim.between(0, 100)
    this.running = startFrame({ connect: this.doc.connect, player: this, menu, host: this.doc.host, senses: this.doc.senses })
  }

  onChange = this.changed.on
  onStartPress = this.startPressed.on

  look(): PlayerLook {
    return { video: this.video, canStart: !this.started, ad: this.ad, failed: this.failed }
  }

  /** Как просит контракт. Фрейм перезагружает сам себя, но сначала смотрит, есть ли сеть. */
  restart(): void {
    if (!this.failed) throw new Error('движок перезапускает исправный плеер')
    if (this.tab.isOffline) return
    const reload = ++this.reload
    // Пока новая страница не пришла, старая с ошибкой ещё на экране. Вторая просьба отменяет первую.
    this.doc.after(this.tab.taste.reload(), () => reload === this.reload && this.outside.reload?.())
  }

  /** Код сайта дожимает кнопку сам, пока она не пропадёт. */
  pressStart(): void {
    if (this.started) return
    if (this.tab.sim.now >= this.listensAt) this.begin()
    else this.doc.after(30, () => this.pressStart())
  }

  click(): void {
    this.doc.tap()
    if (!this.started) {
      if (this.tab.sim.now < this.listensAt) return
      this.startPressed.emit()
      this.begin()
    } else if (this.kind !== 'kodik' || this.tab.taste.clickDelay === 0) this.toggle()
    else {
      this.clicking = !this.clicking
      if (this.clicking) this.doc.after(this.tab.taste.clickDelay, () => this.clicking && this.toggle())
    }
  }

  private toggle(): void {
    this.clicking = false
    if (!this.video || this.ad) return
    if (this.video.paused) void this.video.play().catch(() => {})
    else this.video.pause()
  }

  /** «Следующий эпизод» внутри AniBoom. Видео меняется в том же фрейме, меню на странице узнаёт об этом рядом. */
  nextInside(episode: string): void {
    this.doc.tap()
    this.doc.after(440, () => {
      this.video!.pause()
      // Две новости подряд местами не меняются.
      const { now } = this.tab.sim
      this.toldAt = Math.max(this.toldAt, now + 120 + this.tab.taste.menuLag())
      this.doc.after(this.toldAt - now, () => this.outside.moved?.(episode))
      this.doc.after(120, () => {
        this.video!.unload()
        this.episode = episode
        this.beforeEpisode(() => this.playEpisode())
      })
    })
  }

  private begin(): void {
    const { sim, taste } = this.tab
    this.started = true
    this.changed.emit()
    if (taste.broken.includes(this.kind)) {
      if (taste.siteSwitches) this.doc.after(sim.between(800, 3000), () => this.outside.failed?.())
      return
    }
    if (this.kind === 'kodik' && taste.flaky()) return this.fail()
    if (this.kind !== 'aniboom') this.doc.after(sim.between(1100, 1600), () => this.showEpisode())
    else if (!taste.ads.length) this.doc.after(sim.between(400, 900), () => this.showEpisode())
    // Пять секунд полной тишины. Со стороны не отличить от сломанного плеера.
    else this.doc.after(taste.adSilence(), () => this.beforeEpisode(() => this.showEpisode()))
  }

  /** Сервер с видео не ответил. Кнопки пуска больше нет, нажимать нечего. */
  fail(): void {
    this.doc.after(this.tab.sim.between(200, 400), () => {
      this.failed = true
      this.video = null
      this.changed.emit()
    })
  }

  /** Ролики подряд. Признак рекламы код сайта держит до первого кадра серии. */
  private beforeEpisode(then: () => void): void {
    const { ads } = this.tab.taste
    if (this.kind !== 'aniboom' || !ads.length) return then()
    this.ad = true
    this.changed.emit()
    this.doc.after(ads.reduce((sum, ms) => sum + ms + 500, 0) + this.tab.sim.between(3000, 7000), () => {
      then()
      this.untilFirstFrame()
    })
  }

  private untilFirstFrame(): void {
    if (this.video!.currentTime > 0 || this.video!.readyState >= 3) {
      this.ad = false
      this.changed.emit()
    } else this.doc.after(40, () => this.untilFirstFrame())
  }

  protected showEpisode(starts = true): void {
    this.started = true
    this.video = this.tab.newVideo({ shaka: this.kind === 'aniboom', sliced: this.kind === 'kodik' && this.tab.taste.sliced, gap: this.tab.taste.gap })
    this.video.addEventListener('ended', () => this.onEnded())
    this.playEpisode(starts)
  }

  private playEpisode(starts = true): void {
    const video = this.video!
    const { startDelay } = this.tab.taste
    video.load(lengthOf(this.episode))
    const play = () => void video.play().catch(() => {})
    if (starts && this.kind === 'kodik' && startDelay) {
      const start = () => {
        video.removeEventListener('canplay', start)
        this.doc.after(startDelay(), play)
      }
      video.addEventListener('canplay', start)
    } else if (starts) play()
    this.changed.emit()
  }

  protected onEnded(): void {
    this.outside.ended?.()
  }

  /** Реклама посреди серии. Признак рекламы бывает позже, чем сайт остановил серию. */
  interrupt(ms: number, late = 0): void {
    this.video!.pause()
    this.doc.after(late, () => {
      this.ad = true
      this.changed.emit()
    })
    this.doc.after(ms, () => {
      this.ad = false
      void this.video!.play().catch(() => {})
      this.changed.emit()
    })
  }

  /** Фрейм ушёл, скрипт умер на полуслове. */
  kill(): void {
    this.video?.die()
    this.doc.close()
  }
}

/** Второй плеер на той же странице, чуть побольше первого. Серия в нём уже загружена и стоит. */
export class SparePlayer extends PlayerFrame {
  constructor(tab: Tab, episode: string) {
    super(tab, 'spare', episode, {}, undefined, { area: 700 * 400, order: [1] })
    this.showEpisode(false)
  }
}

/** Плеер YummyAnime, обычно Kodik. Списки серий и озвучек внутри него, выбор уводит фрейм на новый адрес. */
export class KodikSerial extends PlayerFrame {
  private readonly menuChanged = new Signal()
  private readonly picked = new Signal<[Part, Item]>()

  constructor(
    tab: Tab,
    private readonly catalog: Catalog,
    episode: string,
    readonly dub: string,
    private readonly go: (episode: string, dub: string) => void,
    autoNext: boolean,
    kind = 'kodik',
  ) {
    const holder: { menu?: SiteMenu } = {}
    // В адресе фрейма серия, с которой он открылся. Следующую плеер включает сам, адрес прежний.
    super(tab, kind, episode, { reload: () => go(episode, dub) }, {
      look: () => holder.menu!.look(),
      onChange: listener => holder.menu!.onChange(listener),
      onPick: listener => holder.menu!.onPick(listener),
      press: (part, key) => holder.menu!.press(part, key),
    })
    this.autoNext = autoNext
    this.shown = { episode, dub }
    this.hasLists = tab.taste.listDelay === 0
    if (!this.hasLists) this.doc.after(tab.taste.listDelay, () => this.showLists())
    holder.menu = {
      look: () => this.lookMenu(),
      onChange: this.menuChanged.on,
      onPick: this.picked.on,
      press: (part, key) => this.choose(part, key),
    }
  }

  private readonly autoNext: boolean
  private hasLists: boolean
  /** Что отмечено в списках. При выборе меняется раньше самого видео. */
  shown: { episode: string; dub: string }

  pick(part: Part, key: string): void {
    this.doc.tap()
    if (this.shown[part as 'episode' | 'dub'] === key) return
    this.picked.emit(part, item(key))
    this.choose(part, key)
  }

  protected override onEnded(): void {
    const next = String(Number(this.episode) + 1)
    if (!this.autoNext || !this.catalog[next]) return
    const rate = this.video!.playbackRate
    this.doc.after(130, () => {
      this.episode = this.shown.episode = next
      this.menuChanged.emit()
      if (this.tab.taste.flaky()) return this.fail()
      this.video!.load(lengthOf(next))
      this.doc.after(500, () => {
        void this.video!.play().catch(() => {})
        // Скорость прошлой серии плеер переносит в новую.
        this.doc.after(90, () => (this.video!.playbackRate = rate))
      })
    })
  }

  private showLists(): void {
    this.hasLists = true
    this.menuChanged.emit()
  }

  private lookMenu(): MenuLook {
    if (!this.hasLists) return { episode: null, dub: null, player: null, settled: true }
    const list = (keys: string[]) => keys.map(key => ({ ...item(key), broken: false }))
    const episodes = Object.keys(this.catalog).filter(key => !this.tab.taste.missing.includes(key))
    return {
      episode: { chosen: item(this.shown.episode), items: list(episodes) },
      dub: { chosen: item(this.shown.dub), items: list(Object.keys(this.catalog[this.shown.episode] ?? {})) },
      player: null,
      settled: true,
    }
  }

  private choose(part: Part, key: string): void {
    const shown = { ...this.shown, [part]: key }
    if (shown.episode === this.shown.episode && shown.dub === this.shown.dub) throw new Error(`движок нажал на выбранный пункт ${part} ${key}`)
    if (!this.catalog[shown.episode]![shown.dub]) shown.dub = Object.keys(this.catalog[shown.episode]!)[0]!
    this.shown = shown
    this.menuChanged.emit()
    this.doc.after(this.tab.sim.between(60, 170), () => this.go(shown.episode, shown.dub))
  }
}
