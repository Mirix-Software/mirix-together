// Поддельные сайты. Каждый реализует те же интерфейсы, что и настоящий код сайта, и ведёт себя как живой.
import { startPage, type RunningPage } from '../../src/sync/extension/content'
import type { Panel } from '../../src/sync/extension/panel'
import type { Stop } from '../../src/sync/extension/platform'
import type { MenuLook, MenuPart, PlayerLook, Seconds, SiteMenu, SitePage, SitePlayer } from '../../src/sync/extension/site'
import type { Film, Item, Part } from '../../src/sync/shared/protocol'
import { Doc, item, lengthOf, Signal, type Catalog } from './doc'
import { KodikSerial, PlayerFrame, SparePlayer } from './frames'
import type { Tab } from './tab'
import type { FakeVideo } from './video'

export interface FakeSite {
  readonly doc: Doc
  readonly panel: Panel
  readonly episode: string
  readonly dub: string
  readonly player: string
  /** Видео серии, если оно уже есть, и чьё оно. */
  readonly video: FakeVideo | null
  readonly videoOf: string
  /** Окно, где лежит видео. По нему двигают мышь и нажимают клавиши. */
  readonly playerDoc: Doc | null
  /** Сейчас на экране реклама. */
  readonly showsAd: boolean
  toEpisode(videoSecond: number): number
  toVideo(episodeSecond: number): number
  /** Нажать пункт меню или кнопку серии в самом плеере. */
  pick(part: Part, key: string): void
  /** Нажать на плеер. На заставке это пуск, на видео пауза или пуск. */
  clickPlayer(): void
  close(): void
}

/** На AnimeGO и YummyAnime в верхнем окне плеера нет, но код сайта отдаёт его всегда. */
const NO_PLAYER: SitePlayer = {
  look: () => ({ video: null, canStart: false, ad: false }),
  onChange: () => () => {},
  onStartPress: () => () => {},
  pressStart: () => {},
}

/** Страница без фильма, каталог или поиск. */
export class Catalogue implements FakeSite {
  readonly doc: Doc
  readonly panel: Panel
  readonly episode = ''
  readonly dub = ''
  readonly player = ''
  readonly video = null
  readonly videoOf = ''
  readonly playerDoc = null
  readonly showsAd = false
  readonly running: RunningPage

  constructor(tab: Tab) {
    this.doc = new Doc(tab)
    const quiet: SiteMenu = { look: () => ({ episode: null, dub: null, player: null, settled: true }), onChange: () => () => {}, onPick: () => () => {}, press: () => {} }
    const page: SitePage = { film: () => null, onChange: () => () => {}, open: url => tab.open(url) }
    this.running = startPage({ connect: this.doc.connect, page, menu: quiet, player: NO_PLAYER, host: this.doc.host, senses: this.doc.senses })
    this.panel = this.running.panel
  }

  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second
  pick(): void {}
  clickPlayer(): void {}
  close(): void {
    this.doc.close()
  }
}

/** AnimeGO. Меню на странице, плеер в чужом фрейме, серия переключается после ответа сервера сайта. */
export class Animego implements FakeSite, SitePage, SiteMenu {
  readonly doc: Doc
  readonly panel: Panel
  episode: string
  dub: string
  player: string
  frame: PlayerFrame | null = null
  readonly frameChanges: { at: number; player: string; episode: string; dub: string }[] = []
  /** Плееры, которые сайт сам пометил словом «ошибка». */
  private readonly errors = new Set<string>()
  private lists: Record<string, string[]>
  private settled = true
  private request = 0
  private readonly changed = new Signal()
  private readonly picked = new Signal<[Part, Item]>()
  readonly running: RunningPage

  constructor(
    private readonly tab: Tab,
    private readonly title: string,
    private readonly catalog: Catalog,
  ) {
    this.doc = new Doc(tab)
    this.episode = Object.keys(catalog)[0]!
    this.lists = catalog[this.episode]!
    this.dub = Object.keys(this.lists)[0]!
    this.player = this.players()[0]!
    this.newFrame()
    this.running = startPage({
      connect: this.doc.connect, page: this, menu: this, player: NO_PLAYER, host: this.doc.host, senses: this.doc.senses,
    })
    this.panel = this.running.panel
  }

  film = (): Film => ({ id: `animego:${this.title}`, title: this.title, url: `https://animego.test/${this.title}` })
  open = (url: string): void => this.tab.open(url)
  onChange = this.changed.on
  onPick = this.picked.on
  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second

  get video(): FakeVideo | null {
    return this.frame?.video ?? null
  }

  get videoOf(): string {
    return this.frame?.episode ?? ''
  }

  get playerDoc(): Doc | null {
    return this.frame?.doc ?? null
  }

  get showsAd(): boolean {
    return this.frame?.look().ad ?? false
  }

  look(): MenuLook {
    const { broken, marksBroken, missing, longList } = this.tab.taste
    const isMarked = (key: string) => this.errors.has(`${this.dub} ${key}`) || (marksBroken && broken.includes(key))
    const part = (chosen: string, keys: string[]): MenuPart => ({
      chosen: item(chosen),
      items: keys.map(key => ({ ...item(key), broken: isMarked(key) })),
    })
    const episodes = Object.keys(this.catalog).filter(key => !missing.includes(key))
    return {
      // Длинную ленту сайт показывает кусками, и код сайта честно говорит, что всего списка не знает.
      episode: longList ? { chosen: item(this.episode), items: null } : part(this.episode, episodes),
      dub: part(this.dub, Object.keys(this.lists)),
      player: part(this.player, this.players()),
      settled: this.settled,
    }
  }

  press(part: Part, key: string): void {
    // Повторное нажатие на AnimeGO отмечает серию просмотренной, движку так делать нельзя.
    if (this[part] === key) throw new Error(`движок нажал на уже выбранный пункт ${part} ${key}`)
    if (part !== 'episode' && !this.settled) throw new Error(`движок нажал на ${part} ${key} в списке прошлой серии`)
    if (part === 'episode' && this.tab.taste.missing.includes(key)) return
    this.choose(part, key)
  }

  pick(part: Part, key: string): void {
    this.doc.tap()
    if (this[part] === key) return
    this.picked.emit(part, item(key))
    this.choose(part, key)
  }

  clickPlayer(): void {
    this.frame?.click()
  }

  close(): void {
    this.frame?.kill()
    this.doc.close()
  }

  private players(): string[] {
    const { missing } = this.tab.taste
    return (this.lists[this.dub] ?? []).filter(key => !missing.includes(key))
  }

  private choose(part: Part, key: string): void {
    if (part === 'episode') this.ask(key, () => this.keepPlayer())
    else {
      this[part] = key
      this.keepPlayer()
    }
    this.changed.emit()
  }

  /** Серия отмечена сразу, а озвучки и плееры сайт показывает после ответа своего сервера. */
  private ask(episode: string, then: () => void): void {
    this.episode = episode
    this.settled = false
    const request = ++this.request
    this.doc.after(this.tab.taste.siteDelay(), () => {
      if (request !== this.request) return
      this.lists = this.catalog[episode]!
      if (!this.lists[this.dub]) this.dub = Object.keys(this.lists).at(this.tab.taste.favourite)!
      this.settled = true
      then()
      this.changed.emit()
    })
  }

  private keepPlayer(): void {
    if (!this.players().includes(this.player)) this.player = this.players()[0]!
    this.newFrame()
    this.changed.emit()
  }

  private newFrame({ player, episode, dub }: Record<Part, string> = this): void {
    this.frame?.kill()
    this.frame = null
    this.frameChanges.push({ at: this.tab.sim.now, player, episode, dub })
    const mine = this.frameChanges.length
    this.doc.after(this.tab.sim.between(150, 350), () => {
      if (mine !== this.frameChanges.length) return
      this.frame = new PlayerFrame(this.tab, player, episode, {
        moved: next => {
          this.ask(next, () => {})
          this.changed.emit()
        },
        failed: () => this.playerFailed(player, dub),
        reload: () => this.newFrame({ player, episode, dub }),
        ended: () => {
          const next = String(Number(this.episode) + 1)
          if (this.tab.taste.pageNext && this.catalog[next]) this.choose('episode', next)
        },
      })
    })
  }

  /** Плеер не смог. Сайт сам пишет «ошибка» и включает другой, а если таких нет, то другую озвучку. */
  private playerFailed(player: string, dub: string): void {
    this.errors.add(`${dub} ${player}`)
    const works = (name: string) => this.lists[name]!.filter(key => !this.errors.has(`${name} ${key}`) && !this.tab.taste.missing.includes(key))
    const other = [dub, ...Object.keys(this.lists)].find(name => works(name).length > 0)
    if (other) {
      this.dub = other
      this.player = works(other)[0]!
      this.newFrame()
    }
    this.changed.emit()
  }
}

/** YummyAnime. Плееры на странице, серии и озвучки внутри фрейма плеера. */
export class Yummy implements FakeSite {
  readonly doc: Doc
  readonly panel: Panel
  player = 'kodik'
  frame: KodikSerial | null = null
  private readonly changed = new Signal()
  private readonly picked = new Signal<[Part, Item]>()
  private wanted: { episode: string; dub: string }
  readonly running: RunningPage

  constructor(
    private readonly tab: Tab,
    title: string,
    private readonly catalog: Catalog,
  ) {
    this.doc = new Doc(tab)
    const [episode] = Object.keys(catalog) as [string]
    this.wanted = { episode, dub: Object.keys(catalog[episode]!)[0]! }
    this.go(this.wanted.episode, this.wanted.dub)
    const page: SitePage = {
      film: () => ({ id: `yummy:${title}`, title, url: `https://yummy.test/${title}` }),
      onChange: () => () => {},
      open: url => tab.open(url),
    }
    const players = tab.taste.secondPlayer ? ['kodik', 'alloha'] : ['kodik']
    const items = players.map(key => ({ ...item(key), broken: false }))
    const menu: SiteMenu = {
      look: () => ({ episode: null, dub: null, player: { chosen: item(this.player), items }, settled: true }),
      onChange: this.changed.on,
      onPick: this.picked.on,
      press: (_part, key) => this.usePlayer(key),
    }
    this.running = startPage({ connect: this.doc.connect, page, menu, player: NO_PLAYER, host: this.doc.host, senses: this.doc.senses })
    this.panel = this.running.panel
  }

  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second

  get episode(): string {
    return (this.frame?.shown ?? this.wanted).episode
  }

  get dub(): string {
    return (this.frame?.shown ?? this.wanted).dub
  }

  get video(): FakeVideo | null {
    return this.frame?.video ?? null
  }

  get videoOf(): string {
    return this.frame?.episode ?? ''
  }

  get playerDoc(): Doc | null {
    return this.frame?.doc ?? null
  }

  get showsAd(): boolean {
    return this.frame?.look().ad ?? false
  }

  pick(part: Part, key: string): void {
    if (part !== 'player') return this.frame?.pick(part, key)
    this.doc.tap()
    if (key === this.player) return
    this.picked.emit(part, item(key))
    this.usePlayer(key)
  }

  clickPlayer(): void {
    this.frame?.click()
  }

  close(): void {
    this.frame?.kill()
    this.doc.close()
  }

  private usePlayer(key: string): void {
    this.player = key
    this.go(this.episode, this.dub)
    this.changed.emit()
  }

  private go(episode: string, dub: string): void {
    const { player, tab } = this
    // Первой озвучки во втором плеере нет.
    const catalog = player === 'kodik' ? this.catalog : withoutFirstDub(this.catalog)
    const dubs = Object.keys(catalog[episode]!)
    this.frame?.kill()
    this.frame = null
    this.wanted = { episode, dub: dubs.includes(dub) ? dub : dubs.at(tab.taste.favourite)! }
    this.doc.after(tab.sim.between(250, 700), () => {
      this.frame ??= new KodikSerial(tab, catalog, episode, this.wanted.dub, (e, d) => this.go(e, d), tab.taste.autoNext, player)
    })
  }
}

function withoutFirstDub(catalog: Catalog): Catalog {
  return Object.fromEntries(Object.entries(catalog).map(([episode, dubs]) => [episode, Object.fromEntries(Object.entries(dubs).slice(1))]))
}

/** Обычный сайт, под который отдельного кода нет. Серия стоит в адресе страницы, соседние открывают ссылками. */
export class Films implements FakeSite, SitePage, SiteMenu, SitePlayer {
  readonly doc: Doc
  readonly panel: Panel
  readonly dub = ''
  readonly player = ''
  readonly video: FakeVideo
  readonly showsAd = false
  private request = 0
  private known: boolean
  private readonly understood = new Signal()
  readonly running: RunningPage

  constructor(
    private readonly tab: Tab,
    private readonly title: string,
    readonly episode: string,
  ) {
    this.doc = new Doc(tab)
    this.known = tab.taste.filmDelay === 0
    if (!this.known) this.doc.after(tab.taste.filmDelay, () => this.understand())
    this.video = tab.newVideo()
    this.video.load(lengthOf(episode))
    this.video.addEventListener('ended', () => tab.taste.pageNext && this.go(String(Number(episode) + 1)))
    this.running = startPage({
      connect: this.doc.connect, page: this, menu: this, player: this, host: this.doc.host, senses: this.doc.senses,
    })
    this.panel = this.running.panel
  }

  film = (): Film | null =>
    this.known ? { id: `films:${this.title}`, title: this.title, url: `https://films.test/${this.title}/${this.episode}` } : null
  open = (url: string): void => this.tab.open(url)
  onChange = this.understood.on
  onPick = (): Stop => () => {}
  onStartPress = (): Stop => () => {}
  pressStart(): void {}
  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second

  get videoOf(): string {
    return this.episode
  }

  get playerDoc(): Doc {
    return this.doc
  }

  look(): MenuLook & PlayerLook {
    return {
      episode: { chosen: item(this.episode), items: null, fromAddress: true }, dub: null, player: null, settled: true,
      video: this.video, canStart: false, ad: false,
    }
  }

  press(_part: Part, key: string): void {
    if (key === this.episode) throw new Error(`движок открыл серию ${key}, хотя она уже открыта`)
    this.go(key)
  }

  /** Ссылка на соседнюю серию. */
  pick(part: Part, key: string): void {
    this.doc.tap()
    if (part === 'episode') this.go(key)
  }

  clickPlayer(): void {
    this.doc.tap()
    if (this.video.paused) void this.video.play().catch(() => {})
    else this.video.pause()
  }

  close(): void {
    this.video.die()
    this.doc.close()
  }

  private understand(): void {
    this.known = true
    this.understood.emit()
  }

  /** Пока новая страница не пришла, старая ещё жива. Второй переход отменяет первый. */
  private go(episode: string): void {
    const request = ++this.request
    this.doc.after(this.tab.taste.pageLoad(), () => request === this.request && this.tab.follow(`https://films.test/${this.title}/${episode}`))
  }
}

/** Страница с двумя плеерами одной серии. Люди смотрят верхний, нижний им не нужен. */
export class TwoPlayers implements FakeSite {
  readonly doc: Doc
  readonly panel: Panel
  readonly episode = '1'
  readonly dub = ''
  readonly player = ''
  readonly frame: PlayerFrame
  readonly spare: SparePlayer
  readonly running: RunningPage

  constructor(tab: Tab) {
    this.doc = new Doc(tab)
    this.spare = new SparePlayer(tab, '1')
    this.frame = new PlayerFrame(tab, 'kodik', '1')
    const page: SitePage = { film: () => ({ id: 'two', title: 'Два плеера', url: 'https://two.test/film' }), onChange: () => () => {}, open: url => tab.open(url) }
    this.running = startPage({ connect: this.doc.connect, page, player: NO_PLAYER, host: this.doc.host, senses: this.doc.senses })
    this.panel = this.running.panel
  }

  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second

  get video(): FakeVideo | null {
    return this.frame.video
  }

  get videoOf(): string {
    return this.frame.episode
  }

  get playerDoc(): Doc {
    return this.frame.doc
  }

  get showsAd(): boolean {
    return false
  }

  pick(): void {}

  clickPlayer(): void {
    this.frame.click()
  }

  close(): void {
    this.frame.kill()
    this.spare.kill()
    this.doc.close()
  }
}

/**
 * Незнакомый сайт, а списки серий и озвучек лежат внутри Kodik. Страница о серии только гадает, по своему адресу,
 * а если серии в нём нет, то называет вместо неё адрес плеера, один на все серии.
 */
export class Serial implements FakeSite {
  readonly doc: Doc
  readonly panel: Panel
  readonly player = ''
  frame: KodikSerial | null = null
  /** Сколько раз движок просил нажать серию у страницы, хотя список есть во фрейме. */
  asked = 0
  private guess: string
  private readonly guessed = new Signal()
  private wanted: { episode: string; dub: string }
  readonly running: RunningPage

  constructor(
    private readonly tab: Tab,
    private readonly title: string,
    address: string | undefined,
    private readonly catalog: Catalog,
  ) {
    this.doc = new Doc(tab)
    this.guess = address ?? 'kodikplayer/serial/1'
    const episode = (tab.taste.remembers && tab.lastShown) || address || '1'
    this.wanted = { episode, dub: Object.keys(catalog[episode]!)[0]! }
    // Фрейм со списками поселяется позже страницы.
    this.doc.after(tab.sim.between(0, 1500), () => this.go(this.wanted.episode, this.wanted.dub))
    const page: SitePage = {
      film: () => ({ id: `serial:${title}`, title, url: `https://serial.test/${title}` }),
      onChange: () => () => {},
      open: url => tab.open(url),
    }
    const menu: SiteMenu = {
      look: () => ({ episode: { chosen: item(this.guess), items: null, guess: true, fromAddress: address !== undefined }, dub: null, player: null, settled: true }),
      onChange: this.guessed.on,
      onPick: () => () => {},
      press: () => void this.asked++,
    }
    this.running = startPage({ connect: this.doc.connect, page, menu, player: NO_PLAYER, host: this.doc.host, senses: this.doc.senses })
    this.panel = this.running.panel
  }

  toEpisode = (second: number): number => second
  toVideo = (second: number): number => second

  get episode(): string {
    return (this.frame?.shown ?? this.wanted).episode
  }

  get dub(): string {
    return (this.frame?.shown ?? this.wanted).dub
  }

  get video(): FakeVideo | null {
    return this.frame?.video ?? null
  }

  get videoOf(): string {
    return this.frame?.episode ?? ''
  }

  get playerDoc(): Doc | null {
    return this.frame?.doc ?? null
  }

  get showsAd(): boolean {
    return false
  }

  pick(part: Part, key: string): void {
    this.frame?.pick(part, key)
  }

  /** Страница передумала, хотя во фрейме ничего не менялось. */
  guessAgain(episode: string): void {
    this.guess = episode
    this.guessed.emit()
  }

  openLink(episode: string): void {
    this.doc.tap()
    this.doc.after(this.tab.taste.pageLoad(), () => this.tab.follow(`https://serial.test/${this.title}/${episode}`))
  }

  clickPlayer(): void {
    this.frame?.click()
  }

  close(): void {
    this.frame?.kill()
    this.doc.close()
  }

  private go(episode: string, dub: string): void {
    this.frame?.kill()
    this.frame = null
    this.wanted = { episode, dub }
    this.tab.lastShown = episode
    this.doc.after(this.tab.sim.between(200, 500), () => {
      this.frame ??= new KodikSerial(this.tab, this.catalog, episode, dub, (e, d) => this.go(e, d), this.tab.taste.autoNext)
    })
  }
}

/** Реклама перед серией вшита в поток Кинопоиска. Первые мгновения сайт о ней ещё не знает. */
class Preroll implements Seconds {
  constructor(readonly length: number) {}
  toEpisode = (second: number): number => Math.max(0, second - this.length)
  toVideo = (second: number): number => second + this.length
}

/** Кинопоиск. Видео на странице, меню нет, серию меняет сам плеер, играть он может начать сам. */
export class Kinopoisk implements FakeSite, SitePage, SiteMenu, SitePlayer {
  readonly doc: Doc
  readonly panel: Panel
  readonly dub = ''
  readonly player = ''
  readonly video: FakeVideo
  /** Серия в адресе. Настоящее видео может сменить её чуть раньше или позже. */
  episode: string
  videoOf: string
  private shouldPlay = true
  private request = 0
  private seconds: Seconds | undefined
  private preroll = new Preroll(0)
  private inAd = false
  /** Плеер закрыли крестиком, на экране карточка фильма. */
  private onCard = false
  /** Плеер перерисовывается, видео на странице нет. */
  private gone = false
  private readonly changed = new Signal()
  readonly running: RunningPage

  constructor(
    private readonly tab: Tab,
    private readonly title: string,
    episode: string,
  ) {
    this.doc = new Doc(tab)
    this.episode = this.videoOf = episode
    this.video = tab.newVideo()
    this.video.addEventListener('ended', () => {
      if (tab.taste.autoNext) this.doc.after(tab.sim.between(200, 1500), () => this.video.ended && this.goNext())
    })
    // Плеер ведёт свой признак и после перемотки запускает видео сам.
    this.video.addEventListener('seeked', () =>
      this.doc.after(100, () => this.shouldPlay && this.video.paused && !this.video.ended && void this.video.play().catch(() => {})),
    )
    this.loadEpisode(episode, tab.taste.preroll)
    this.running = startPage({
      connect: this.doc.connect, page: this, menu: this, player: this, host: this.doc.host, senses: this.doc.senses,
    })
    this.panel = this.running.panel
  }

  film = (): Film => ({ id: `kinopoisk:${this.title}`, title: this.title, url: `https://kinopoisk.test/${this.title}` })
  open = (url: string): void => this.tab.open(url)
  onPick = (): Stop => () => {}
  onChange = this.changed.on
  onStartPress = (): Stop => () => {}
  pressStart(): void {}
  toEpisode = (second: number): number => this.preroll.toEpisode(second)
  toVideo = (second: number): number => this.preroll.toVideo(second)

  get playerDoc(): Doc {
    return this.doc
  }

  get showsAd(): boolean {
    return this.inAd
  }

  look(): MenuLook & PlayerLook {
    return {
      episode: this.onCard ? null : { chosen: item(this.episode), items: null, fromAddress: true }, dub: null, player: null, settled: true,
      video: this.onCard || this.gone ? null : this.video, canStart: false, ad: this.inAd, seconds: this.seconds,
      credits: this.tab.taste.knowsCredits ? lengthOf(this.videoOf) - 75 : null,
    }
  }

  /** Код сайта жмёт список серий внутри плеера. */
  press(_part: Part, key: string): void {
    this.doc.after(this.tab.sim.between(200, 600), () => this.go(key))
  }

  /** Кнопка следующей серии внутри плеера. */
  pick(_part: Part, key: string): void {
    this.doc.tap()
    this.go(key)
  }

  play(): void {
    this.shouldPlay = true
    void this.video.play().catch(() => {})
  }

  pause(): void {
    this.shouldPlay = false
    this.video.pause()
  }

  /** После перемотки рукой плеер запускает видео, даже если человек до этого поставил паузу. */
  wakeAfterSeek(): void {
    this.shouldPlay = true
  }

  clickPlayer(): void {
    this.doc.tap()
    if (this.inAd) return
    if (this.video.paused) this.play()
    else this.pause()
  }

  closePlayer(): void {
    this.doc.tap()
    this.video.pause()
    this.onCard = true
    this.changed.emit()
  }

  /** Серия из списка на карточке. Страница та же, без перезагрузки. */
  openFromCard(episode: string): void {
    this.doc.tap()
    this.onCard = false
    this.episode = this.videoOf = episode
    this.tab.changeAddress(`https://kinopoisk.test/${this.title}/${episode}`)
    this.shouldPlay = true
    this.loadEpisode(episode, 0)
    this.changed.emit()
  }

  /** Титры. Плеер показал отсчёт и ушёл на следующую серию, не дожидаясь конца. */
  creditsOver(): void {
    this.goNext()
  }

  close(): void {
    this.video.die()
    this.doc.close()
  }

  private goNext(): void {
    this.go(String(Number(this.episode) + 1))
  }

  private go(episode: string): void {
    const { sim, taste } = this.tab
    const request = ++this.request
    const later = (ms: number, run: () => void) => this.doc.after(ms, () => request === this.request && run())
    const changeAddress = () => {
      this.episode = episode
      this.tab.changeAddress(`https://kinopoisk.test/${this.title}/${episode}`)
      this.changed.emit()
    }
    const changeVideo = () => {
      this.videoOf = episode
      this.shouldPlay = true
      this.loadEpisode(episode, 0)
    }
    if (taste.twoSteps) {
      // Первым приёмом бывает новое видео, которое успевает только узнать длину, или прежнее, на миг пропавшее со страницы.
      if (sim.random() < 0.5) this.video.load(lengthOf(episode))
      else {
        this.show(false)
        later(sim.between(5, 110), () => {
          this.show(true)
          this.video.unload()
        })
      }
      later(sim.between(2, 4), changeAddress)
      later(sim.between(150, 330), changeVideo)
      return
    }
    const urlFirst = sim.random() < 0.5
    const lag = sim.between(10, 900)
    later(urlFirst ? 0 : lag, changeAddress)
    later(urlFirst ? lag : 0, changeVideo)
  }

  private show(shown: boolean): void {
    this.gone = !shown
    this.changed.emit()
  }

  private loadEpisode(episode: string, preroll: number): void {
    const { sim } = this.tab
    this.preroll = new Preroll(preroll)
    this.seconds = undefined
    this.inAd = preroll > 0
    const saved = this.tab.taste.resume()
    this.video.load(lengthOf(episode) + preroll)
    // Запомненное место плеер ставит сам, как только узнал длину. Для страницы это обычная перемотка.
    if (preroll === 0 && saved > 0) {
      const resume = () => {
        this.video.removeEventListener('loadedmetadata', resume)
        this.video.currentTime = saved
      }
      this.video.addEventListener('loadedmetadata', resume)
    }
    this.doc.after(60, () => void this.video.play().catch(() => {}))
    // Перевод секунд уточняется уже на ходу, перемотки при этом нет.
    this.doc.after(sim.between(0, 2000), () => {
      this.seconds = this.preroll
      this.changed.emit()
    })
    if (preroll > 0) this.waitPreroll(saved)
  }

  private waitPreroll(saved: number): void {
    if (this.video.currentTime < this.preroll.length) return this.doc.after(50, () => this.waitPreroll(saved))
    this.inAd = false
    this.video.currentTime = this.preroll.toVideo(saved)
    this.changed.emit()
  }
}
