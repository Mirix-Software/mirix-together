// Приводит меню сайта к общему выбору. Понимает, кто сменил его без нас, человек, сайт или плеер в конце серии.
import type { Deed, Item, Part, RoomState, Selection } from '../shared/protocol'
import { canPress, PARTS, Substitutes, type Local } from './choice'
import type { Crew, Script } from './crew'
import type { Why } from './inner'
import type { Need } from './panel'
import type { Host } from './platform'
import type { MenuLook, MenuPart } from './site'

/** Столько даём своему плееру в конце серии. */
const OWN_NEXT_MS = 2500
/** Нового плеера всё нет. Значит, сайт обошёлся старым. */
const ADOPT_MS = 4000
/** Плеер запустили, а видео и рекламы нет. AniBoom молчит так секунд пять, на слабой сети дольше. */
const PLAYER_FAIL_MS = 20_000
/** Видео есть, но ещё не загрузилось. Скорее всего, виновата сеть, и другой плеер грузился бы столько же. */
const LOADING_FAIL_MS = 60_000
/** Человек сам ушёл с плеера, который столько молчал после пуска. Плеер у него не работает. */
const SILENT_FAILED_MS = 8000
/** Молчал меньше. Может, не успел, но силой обратно не вернём, пока работает другой. Kodik молчит до двух секунд. */
const SILENT_DOUBT_MS = 2500
/** Плеер показал ошибку. Столько должно пройти с прошлого раза, чтобы начать его заново. */
const RESTART_MS = [0, 1000, 2000, 4000]
/** Плеер так и не ожил, а другого у человека нет. */
const RESTART_LATER_MS = 10_000
/** Столько проработал после этого, значит ожил. */
const REVIVED_MS = 30_000
/** Меню столько не менялось, значит следующая смена это решение, а не хвост прошлого переключения. */
const STEADY_MS = 3000
/** Нажатие внутри плеера доходит до меню страницы за это время. */
const TOUCHED_MS = 2000
const RETRY_MS = 2000
const TRIES = 3
/** Кинопоиск открывает серию новой страницей, это до пяти секунд. */
const GIVE_UP_MS = 8000
/** Часть меню живёт во фрейме, а он ещё грузится. */
const BLIND_MS = 8000
/** Страница только открылась и о части меню пока гадает. Столько ждём фрейм, который знает точно. */
const GUESS_MS = 3000
/** Прошлая серия кончалась столько времени назад или раньше. */
const ENDING_MS = 10_000

export interface ChooserParts {
  host: Host
  crew: Crew
  subs: Substitutes
  me(): string
  act(deed: Deed, at?: number): void
  log(what: string, why: Why): void
}

export class Chooser {
  /** Что нужно от человека. */
  need: Need | null = null

  /** К какому выбору ведём и с какого времени. ending - прошлая серия тогда кончалась. */
  private since = { wanted: '', episode: '', at: 0, ending: false }
  /** Когда меню совпало с общим выбором. null, пока переключаемся. */
  private matchedAt: number | null = null
  /** Когда последний раз был плеер нынешней серии. */
  private playerSeenAt: number
  /** Чем эта вкладка отличалась от общего выбора, когда всё устоялось. */
  private readonly apart = new Set<Part>()
  private pressing: { part: Part; key: string; startedAt: number; at: number; tries: number } | null = null
  /** Последнее наше нажатие. Сайт ответит на него, даже если комната уже передумала. */
  private pressed: { part: Part; key: string; at: number } | null = null
  /** Последний выбор человека, о котором сказал код сайта. */
  private pickedAt = -Infinity
  private touchedAt = -Infinity
  private endingAt = -Infinity
  /** Что успел показать последний плеер. Его фрейм исчезает раньше, чем доходит весть о выборе. */
  private lastPlayer: { key: string; startedAt: number | null; works: boolean } | null = null
  /** С какого времени запущенный плеер ничего не показывает. */
  private quietSince: number
  /** Сколько раз подряд начинали заново этот плеер и когда в последний раз. */
  private restarts = { player: '', count: 0, at: -Infinity }

  constructor(private readonly parts: ChooserParts) {
    this.playerSeenAt = this.quietSince = this.now()
  }

  /** Приводит меню к комнате, по одной части за раз. */
  step(room: RoomState): void {
    const { crew, subs } = this.parts
    const now = this.now()
    // Сравниваем сам выбор, а не его номер. После перезапуска сервера номера начинаются заново.
    const wanted = [room.film?.id, ...PARTS.map(part => room.picked[part]?.key)].join()
    if (wanted !== this.since.wanted) this.startOver(wanted, room.picked.episode?.key ?? '', now)
    const local = crew.menu()
    const target = subs.target(room.picked, local)
    const wrong = PARTS.find(part => target[part] && local.parts[part] && local.chosen[part]?.key !== target[part].key)
    if (wrong) this.fix(wrong, target[wrong]!, local, room, now)
    else if (local.settled && this.seesEverything(room, local, now)) this.settle(room, local, now)
    crew.identify()
    if (this.matchedAt === null || crew.playerOf(target)) this.playerSeenAt = now
    else if (now - this.playerSeenAt > ADOPT_MS) crew.adopt()
    this.revivePlayer(room, now)
    this.watchPlayer(room, local, now)
  }

  /** Меню, к которому сейчас ведём эту вкладку. */
  target(room: RoomState): Selection {
    return this.parts.subs.target(room.picked, this.parts.crew.menu())
  }

  /** Человек тронул страницу. */
  touched(): void {
    this.touchedAt = this.now()
  }

  hearPlayer(script: Script): void {
    const report = script.report!
    if (report.ending) this.endingAt = this.now()
    if (report.works && this.now() - this.restarts.at > REVIVED_MS) this.restarts.count = 0
    const player = script.of?.player
    if (!player) return
    if (report.works) this.parts.subs.playerWorks(player.key)
    this.lastPlayer = { key: player.key, startedAt: script.startedAt, works: report.works }
  }

  // Меню сменилось

  /** Человек нажал на пункт меню. Возвращает true, если он выбирал за всех. */
  picked(room: RoomState, part: Part, item: Item, before: Selection): boolean {
    const { crew, subs, log } = this.parts
    this.pickedAt = this.now()
    this.pressing = null
    if (part === 'player') this.judgeAbandoned(before.player)
    const wanted = room.picked[part]
    const menu = crew.menu().parts[part]
    const common = wanted?.key === item.key
    // Пока автор выбора не сказал, что вышло у его сайта, чинить нечего, выбираем за всех.
    const mayRepair = room.settled && (part !== 'episode' || this.need?.what === 'pick')
    if (!common && wanted && menu && mayRepair && !subs.usable(part, wanted, menu)) {
      // Общее этому человеку недоступно, значит он чинит просмотр себе, а не выбирает за всех.
      log('own-choice', { part, use: item.key })
      subs.use(part, wanted, item)
      this.need = null
      return false
    }
    subs.choose(part, item)
    return !common
  }

  /** Меню сменилось. Если это не мы и не нажатие человека, решаем, кто. */
  menuChanged(room: RoomState, script: Script, was: MenuLook, at: number): void {
    const look = script.menu!
    const part = PARTS.find(one => was[one]?.chosen && look[one]?.chosen && was[one].chosen.key !== look[one].chosen.key)
    // Окно могло только гадать, а точно знает другое.
    if (!part || this.parts.crew.ownerOf(part) !== script) return
    if (part === 'episode') this.parts.crew.episodeMoved(script)
    const old = was[part]!.chosen!
    const item = look[part]!.chosen!
    const now = this.now()
    const { pressed } = this
    const ours = pressed?.part === part && pressed.key === item.key && now - pressed.at < GIVE_UP_MS
    if (ours || now - this.pickedAt < 5000 || this.target(room)[part]?.key !== old.key) return
    if (part !== 'episode') {
      if (this.matchedAt !== null) this.leftBySite(part, old, item)
      return
    }
    // Меню только что переключалось. Новая смена без нажатия на странице это хвост прошлой.
    const steady = this.matchedAt !== null && now - this.matchedAt > STEADY_MS
    if (!steady && now - this.touchedAt > TOUCHED_MS) return
    this.parts.crew.episodeMovedByPlayer()
    this.takeEpisode(room, item, at)
  }

  /** Общую серию эта вкладка назвала по догадке, а теперь её знают точно. */
  menuCleared(room: RoomState, guessed: Local): void {
    if (room.author !== this.parts.me()) return
    const { parts } = this.parts.crew.menu()
    for (const part of PARTS) {
      const guess = guessed.parts[part]
      const item = parts[part]?.guess ? null : parts[part]?.chosen
      if (!guess?.guess || !item || item.key === guess.chosen?.key || room.picked[part]?.key !== guess.chosen?.key) continue
      this.parts.act({ do: 'pick', part, item })
    }
  }

  /** Открылась другая страница фильма, и серия в её адресе не та, что была на прошлой. */
  pageOpened(room: RoomState, before: string, item: Item, at: number): void {
    // Прошлая страница была не на общей серии. Значит, открыли новую мы сами, или комната за это время ушла дальше.
    if (item.key !== before && this.target(room).episode?.key === before) this.takeEpisode(room, item, at)
  }

  /** Серию сменили без нас. В конце прошлой это сделал плеер или сайт, посреди неё человек. */
  private takeEpisode(room: RoomState, item: Item, at: number): void {
    const next = this.now() - this.endingAt < ENDING_MS
    this.parts.log(next ? 'next-by-player' : 'episode-by-player', { to: item.key })
    this.parts.act(next ? { do: 'next', sel: room.sel, episode: item } : { do: 'pick', part: 'episode', item }, at)
  }

  /** Плеер не смог, и сайт сам включил другой. Это личная беда, общий выбор остаётся. */
  private leftBySite(part: Part, old: Item, item: Item): void {
    this.parts.log('left-by-site', { part, from: old.key, to: item.key })
    this.parts.subs.refuse(part, old)
  }

  /** Человек ушёл с плеера, который показал ошибку или после пуска молчал. */
  private judgeAbandoned(player: Item | null): void {
    const last = this.lastPlayer
    if (!player || last?.key !== player.key || last.works) return
    if (this.restarts.player === player.key && this.restarts.count > 0) return this.parts.subs.refuse('player', player)
    if (last.startedAt === null) return
    const silent = this.now() - last.startedAt
    if (silent < SILENT_DOUBT_MS) return
    this.parts.log('abandoned', { player: player.key, silent })
    if (silent > SILENT_FAILED_MS) this.parts.subs.playerFailed(player.key)
    else this.parts.subs.playerDoubted(player.key)
  }

  // Приводим к общему

  private startOver(wanted: string, episode: string, now: number): void {
    if (episode !== this.since.episode) this.parts.subs.newEpisode()
    this.since = { wanted, episode, at: now, ending: now - this.endingAt < ENDING_MS }
    this.matchedAt = null
    this.need = null
    this.pressing = null
    this.restarts.count = 0
  }

  private fix(part: Part, wanted: Item, local: Local, room: RoomState, now: number): void {
    this.matchedAt = null
    // Серия кончилась у всех, следующую плеер сейчас включит сам.
    if (part === 'episode' && room.auto && this.since.ending && now - this.since.at < OWN_NEXT_MS) return
    // Пока сайт грузит новую серию, он показывает смесь старого и нового.
    if (part !== 'episode' && !local.settled) return
    const menu = local.parts[part]!
    if (menu.guess && now - this.parts.crew.top!.since < GUESS_MS) return
    this.press(part, wanted, menu, local.settled, now)
  }

  private press(part: Part, wanted: Item, menu: MenuPart, settled: boolean, now: number): void {
    const { crew, log } = this.parts
    const need: Need = { what: 'pick', part, wanted: wanted.label }
    if (!canPress(wanted, menu)) {
      if (settled) this.need = need
      return
    }
    const same = this.pressing?.part === part && this.pressing.key === wanted.key ? this.pressing : null
    if (same && now - same.startedAt > GIVE_UP_MS) this.need = need
    if (same && (same.tries >= TRIES || now - same.at < RETRY_MS)) return
    this.pressing = { part, key: wanted.key, startedAt: same?.startedAt ?? now, at: now, tries: (same?.tries ?? 0) + 1 }
    this.pressed = this.pressing
    log('choose', { part, key: wanted.key, tries: this.pressing.tries })
    const owner = crew.ownerOf(part)
    if (owner) crew.tell(owner, { k: 'choose', part, key: wanted.key })
  }

  /** Меню совпало с общим выбором. Автор говорит остальным, что у него вышло. */
  private settle(room: RoomState, local: Local, now: number): void {
    this.pressing = null
    this.need = this.brokenPlayer(local) ? { what: 'no-player' } : null
    this.matchedAt ??= now
    if (!room.settled && room.author === this.parts.me()) {
      const shown = { episode: null, dub: this.replacement('dub', room, local), player: this.replacement('player', room, local) }
      this.parts.act({ do: 'settle', sel: room.sel, shown })
    }
    if (!room.settled) return
    for (const part of PARTS) {
      const shown = local.chosen[part]
      // Не видна, фрейм с ней перезагружается. Помним, как было.
      if (!shown) continue
      if (shown.key === room.picked[part]?.key) this.apart.delete(part)
      else this.apart.add(part)
    }
  }

  /**
   * Чем сайт заменил то, чего нет в списке. Это станет общим, если замена появилась только что.
   * Общее в списке есть, но не работает, или его не было и раньше - это беда одного человека.
   */
  private replacement(part: 'dub' | 'player', room: RoomState, local: Local): Item | null {
    const wanted = room.picked[part]
    const listed = local.parts[part]?.items?.some(item => item.key === wanted?.key)
    return listed || (wanted && this.apart.has(part)) ? null : local.chosen[part]
  }

  private brokenPlayer({ parts: { player } }: Local): boolean {
    const chosen = player?.items?.find(item => item.key === player.chosen?.key)
    return chosen !== undefined && this.parts.subs.isBroken('player', chosen)
  }

  /** Все части выбора на виду. На YummyAnime серии и озвучки лежат во фрейме, и пока он грузится, их нет. */
  private seesEverything(room: RoomState, local: Local, now: number): boolean {
    return now - this.since.at > BLIND_MS || PARTS.every(part => !room.picked[part] || local.parts[part])
  }

  /**
   * Плеер показал ошибку. Чаще всего хватает начать его заново. Не ожил и после нескольких раз, значит до конца
   * серии берём этому человеку другой, а если другого нет, пробуем дальше.
   */
  private revivePlayer(room: RoomState, now: number): void {
    const { crew, subs, log } = this.parts
    const script = crew.playerOf(this.target(room))
    if (!script?.report?.failed) return
    // На сайте без списка плееров ключа нет.
    const player = script.of?.player ?? null
    const key = player?.key ?? ''
    if (this.restarts.player !== key) this.restarts = { player: key, count: 0, at: -Infinity }
    const { count, at } = this.restarts
    if (player && count >= RESTART_MS.length) subs.refuse('player', player)
    if (now - at < (RESTART_MS[count] ?? RESTART_LATER_MS)) return
    this.restarts = { player: key, count: count + 1, at: now }
    log('revive', { player: key, count: count + 1 })
    crew.tell(script, { k: 'restart' })
    // Прошлая неудача уже учтена. Чем кончилась эта попытка, плеер скажет сам.
    script.report = { ...script.report, failed: false }
  }

  /** Плеер запустили, а кадров всё нет. */
  private watchPlayer(room: RoomState, local: Local, now: number): void {
    const report = this.parts.crew.playerOf(this.target(room))?.report
    const alive = report && (!report.started || report.works)
    // Отсчёт идёт с нажатия на пуск. На паузе молчащий плеер ещё ничего не должен.
    if (!room.playing || this.matchedAt === null || alive) this.quietSince = now
    const player = local.chosen.player
    const patience = report?.position == null ? PLAYER_FAIL_MS : LOADING_FAIL_MS
    if (!player || now - this.quietSince < patience) return
    this.parts.log('player-failed', { key: player.key })
    this.parts.subs.playerFailed(player.key)
    this.quietSince = now
  }

  private now(): number {
    return this.parts.host.steady()
  }
}
