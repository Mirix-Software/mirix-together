// Плеер одного окна. Отличает людей от сайта и от себя, ведёт видео за комнатой и рассказывает, что с ним.
import { LIMITS, type Deed, type Mode, type RoomState } from '../shared/protocol'
import { applyDeed, positionAt } from '../shared/room'
import { JumpWatch } from './clock'
import { Follower, round } from './follower'
import { Hands, type Hand } from './hands'
import type { FromContent, Order, PlayerReport, Why } from './inner'
import { judgeSeek, judgeToggle } from './judge'
import { Pace } from './pace'
import type { Host, Senses, Stop, VideoLike } from './platform'
import { Reins } from './reins'
import type { PlayerLook, SitePlayer } from './site'

const TICK_MS = 250
/** Рука на странице объясняет то, что плеер сделал не позже чем через столько. */
const HAND_MS = 600
/** Живой Kodik отвечает на щелчок через 250 мс, и за это время человек успевает нажать ещё раз или перемотать. */
const ANSWER_MS = 350
const SEEK_HAND_MS = 1000
/** Кнопка мыши нажата. Это может быть начало перемотки ползунком, а не пауза. */
const HOLD_MS = 3000
/** Отпустили кнопку. Если это была полоса времени, сайт перемотает и пустит видео не позже этого. */
const RELEASE_MS = 50
/** Сайт порой останавливает видео на пару миллисекунд и сам же пускает. Наушники так быстро не жмут. */
const BLINK_MS = 20
/** Столько тишины значит, что человек закончил перематывать. */
const SEEK_QUIET_MS = 120
/** Следом за паузой началась реклама или сменилась серия. Значит, остановил сайт, а не человек. */
const TAKE_BACK_MS = 1500
/** Сайт упрямо делает наоборот. Столько раз подряд поправляем, потом отдыхаем, чтобы плеер не мигал. */
const FIGHTS_MAX = 6
const FIGHTS_WINDOW_MS = 5000
const FIGHTS_REST_MS = 3000
const START_TRIES = 3
const START_RETRY_MS = 2500
/** Сначала сайт обработает нажатие сам, иначе наш пуск он тут же переключит в паузу. */
const UNBLOCK_MS = 180
/** Плеер с ошибкой попросили начать заново. Столько ждём, что из этого выйдет. */
const RESTART_LIMIT_MS = 8000
/** Человек нажал пуск, и видео пошло не позже этого. Он ничего не ждал, и следующее его нажатие не про пуск. */
const QUICK_START_MS = 1000
/** Новая серия часто начинается со скоростью прошлой, это не человек её поставил. */
const SPEED_SETTLED_MS = 1500
/** Если сайт не знает, где титры, считаем ими последние секунды серии. */
const CREDITS_S = 100
const REPORT_MS = 1000
const REPORT_STILL_MS = 3000

const NOTHING: PlayerLook = { video: null, canStart: false, ad: false }
const WATCHED = ['pause', 'playing', 'waiting', 'canplay', 'seeked', 'loadedmetadata', 'ended', 'ratechange']

export class PlayerAgent {
  private order: Order | null = null
  /** Часы сервера минус часы машины, последние известные. */
  private offset = 0
  /** Нажатия, которые ещё не вошли в приказ. */
  private unseen: { n: number; at: number; deed: Deed }[] = []
  private presses = 0

  private look = NOTHING
  /** В этом окне уже что-то показывали. До этого рассказывать не о чем. */
  private hasPlayer = false
  private number = 0
  private works = false
  private bornAt = 0
  private forgetVideo: Stop = () => {}
  private readonly hands = new Hands()
  private readonly jumps = new JumpWatch()
  private readonly pace = new Pace()
  private readonly reins: Reins
  private readonly follower: Follower
  /** Когда плеер последний раз тронул сайт, прервала реклама или остановила загрузка. */
  private disturbedAt: number
  private fights: number[] = []
  /** Пауза, которую ещё можно отозвать. stamp - время сервера, sel - что тогда смотрели. */
  private pause: { at: number; stamp: number; byHand: boolean; sel: number } | null = null
  private handSeekAt: number | null = null
  /** Когда снова попробовать пуск, который браузер запретил. */
  private unblockAt: number | null = null
  /** Когда заметили перемену, о которой ещё не решили, чья она. null - такой нет. */
  private undecided: number | null = null
  /** Плеер грузится и держит скорость 0, а человек его трогал. Какую скорость он выбрал, увидим, когда догрузит. */
  private touchedAtZero = false

  private starts = { count: 0, at: -Infinity }
  private started = false
  /** Когда плеер с ошибкой попросили начать заново. */
  private restartedAt = -Infinity
  private sent = { key: '', at: -Infinity }
  private wake: Stop = () => {}
  private readonly stops: Stop[]

  constructor(
    private readonly host: Host,
    private readonly site: SitePlayer,
    private readonly senses: Senses,
    private readonly send: (message: FromContent) => void,
    private readonly log: (what: string, why: Why) => void,
  ) {
    this.disturbedAt = host.steady()
    this.reins = new Reins(host, site, () => {
      log('blocked', {})
      this.poke()
    })
    this.follower = new Follower(this.reins, this.pace, () => host.steady(), log)
    this.stops = [
      site.onChange(() => this.poke()),
      site.onStartPress(() => this.startPressed()),
      senses.onGesture(gesture => {
        // Что плеер сделал, пока кнопка была нажата, замечаем до того, как её отпустят.
        if (gesture.kind === 'up') this.poke()
        this.hands.feel(gesture, this.reins.paused)
        this.unblockSoon()
        if (gesture.kind === 'up') this.poke()
      }),
      senses.onVisibility(() => {
        this.disturbedAt = host.steady()
        this.poke()
      }),
    ]
    this.poke()
  }

  stop(): void {
    this.stops.forEach(stop => stop())
    this.forgetVideo()
    this.wake()
  }

  /** Канал новый, service worker ничего о нас не помнит. */
  repeat(): void {
    this.sent.key = ''
    for (const press of this.unseen) this.send({ k: 'press', ...press })
    this.poke()
  }

  obey(order: Order): void {
    if (order.room?.playing && !this.order?.room?.playing) this.starts.count = 0
    this.order = order
    this.offset = order.offset ?? this.offset
    this.unseen = this.unseen.filter(press => press.n > order.seen)
    // Комната изменилась, и прошлые показания сервер уже не учтёт.
    this.sent.key = ''
    this.poke()
  }

  /** Плеер показал ошибку, начинаем его заново. Обычно вместе с ним начнётся заново и весь фрейм. */
  restart(): void {
    this.log('restart', {})
    this.starts = { count: 0, at: -Infinity }
    this.started = false
    this.restartedAt = this.host.steady()
    this.site.restart?.()
  }

  /** Человек нажал где-то на странице, разрешение на звук теперь может быть. */
  unblockSoon(): void {
    if (!this.reins.blocked) return
    this.unblockAt = this.host.steady() + UNBLOCK_MS
    this.poke()
  }

  /**
   * Посмотреть на плеер и привести его к комнате. Лишний вызов ничего не портит. Всё, что ждёт своего срока,
   * проверяется здесь же, поэтому в фоновой вкладке с её редкими таймерами хватает зова из service worker.
   */
  poke(): void {
    // Таймер ставим первым. Если код сайта бросит ошибку, движок всё равно проснётся.
    this.wakeIn(TICK_MS)
    this.watchClock()
    this.unblock()
    this.observe()
    this.finishHandSeek()
    this.startIfNeeded()
    const soon = Math.min(this.steer() ?? TICK_MS, this.untilNextCheck())
    this.report()
    if (soon < TICK_MS) this.wakeIn(Math.max(1, Math.ceil(soon)))
  }

  private wakeIn(ms: number): void {
    this.wake()
    this.wake = this.host.after(ms, () => this.poke())
  }

  private untilNextCheck(): number {
    const now = this.host.steady()
    const seek = this.handSeekAt === null ? TICK_MS : this.handSeekAt + SEEK_QUIET_MS - now
    const unblock = this.unblockAt === null ? TICK_MS : this.unblockAt - now
    // Кнопку мыши держат, конец перемотки скажет событие.
    if (this.hands.recent(now, 0)?.down) return Math.min(TICK_MS, unblock)
    return Math.min(seek, unblock, this.undecided === null ? TICK_MS : BLINK_MS / 2)
  }

  private unblock(): void {
    if (this.unblockAt === null || this.host.steady() < this.unblockAt) return
    this.unblockAt = null
    this.reins.blocked = false
  }

  private watchClock(): void {
    if (!this.jumps.jumped(this.host.now(), this.host.steady())) return
    // До нового измерения секунда комнаты неизвестна, плеер не трогаем.
    if (this.order) this.order = { ...this.order, offset: null }
    this.send({ k: 'jump' })
  }

  // Наблюдение

  private observe(): void {
    const { reins } = this
    const now = this.host.steady()
    const look = this.site.look()
    if (look.ad && !this.look.ad) this.takeBackPause('ad')
    this.look = look
    this.hasPlayer ||= look.video !== null || look.canStart || look.ad || look.failed === true
    if (!look.failed) this.restartedAt = -Infinity
    reins.useSeconds(look.seconds)
    // На время рекламы видео серии может пропасть. Вернётся то же самое, значит и номер прежний.
    if (look.video !== reins.video && (look.video || !look.ad)) this.adopt(look.video)
    this.works = !look.failed && (this.works || look.ad || reins.isReady)
    if (look.ad || !reins.isReady) this.disturbedAt = now
    this.pace.watch(reins.isReady, now)
    this.noticeFirstFrames(now)
    if (reins.isToggledByOther()) this.toggled(reins.video!.paused)
    else this.undecided = null
    if (reins.video) this.noticeSpeed(now)
    if (reins.video && !reins.video.seeking) reins.remember()
  }

  /** Пошли первые кадры. Человек мог успеть и остановить их, пока мы не смотрели. */
  private noticeFirstFrames(now: number): void {
    const { reins } = this
    const { video, startedByHand } = reins
    if (!video || reins.moved || (video.paused && reins.paused) || video.seeking || this.look.ad) return
    const passed = video.currentTime - reins.known.second
    if (passed < 0.02) return
    reins.moved = true
    const at = now - Math.min(passed * 1000, TICK_MS)
    if (startedByHand !== null && at - startedByHand < QUICK_START_MS) return
    reins.noteChange({ at, wasMoving: false, first: startedByHand === null })
  }

  private adopt(video: VideoLike | null): void {
    this.forgetVideo()
    this.startOver(video)
    if (!video) return
    const listeners: [string, () => void][] = [
      ...WATCHED.map((type): [string, () => void] => [type, () => this.poke()]),
      ['play', () => {
        // Место ещё грузится, и плеер отменил пуск в тот же миг. Но на щелчок он так и ответил, пропасть щелчок не должен.
        if (!this.reins.claimStart() && video.paused && this.unanswered()) this.toggled(false)
        this.poke()
      }],
      ['seeking', () => this.sought()],
      ['emptied', () => {
        this.startOver(video)
        this.poke()
      }],
    ]
    for (const [type, listener] of listeners) video.addEventListener(type, listener)
    this.forgetVideo = () => {
      for (const [type, listener] of listeners) video.removeEventListener(type, listener)
    }
  }

  /** Другое видео или другой источник в том же. */
  private startOver(video: VideoLike | null): void {
    const now = this.host.steady()
    this.takeBackPause('episode')
    if (video) this.number++
    this.reins.take(video)
    this.pace.startOver(now)
    this.works = false
    this.handSeekAt = null
    this.undecided = null
    this.touchedAtZero = false
    this.disturbedAt = this.bornAt = now
  }

  private takeBackPause(because: 'ad' | 'episode'): void {
    const { pause } = this
    const room = this.room()
    // Ролик на паузе, которую поставил сам человек, ничего не отменяет.
    if (!pause || (pause.byHand && because === 'ad')) return
    this.pause = null
    if (!room || room.playing || this.host.steady() - pause.at > TAKE_BACK_MS) return
    // Если после этого паузу нажал ещё кто-то, она настоящая. А если серию сменил другой человек, сайт ни при чём.
    if (Math.abs(room.last.play - pause.stamp) > 50 || (room.sel !== pause.sel && room.author !== this.order!.me)) return
    this.log('take-back-pause', { because })
    this.press({ do: 'play', go: false })
  }

  /** Видео пошло или встало, а мы об этом не просили. */
  private toggled(paused: boolean): void {
    const { reins, look } = this
    const now = this.host.steady()
    const video = reins.video!
    const last = this.lastHand(HAND_MS)
    const hand = this.unanswered() ?? (last?.spent ? null : last)
    const waiting = this.undecided !== null
    this.undecided ??= now
    // Кнопку мыши держат или только что отпустили. Может, это перемотка.
    if (paused && hand && now - hand.at < (hand.down ? HOLD_MS : waiting ? RELEASE_MS : 0)) return

    const atEnd = paused && (video.ended || reins.duration - reins.position < 0.3)
    const over = !video.isConnected || look.ad || atEnd
    const roomPlays = this.room()?.playing ?? false
    const verdict = judgeToggle({
      paused,
      hand,
      now,
      calmMs: this.calmMs(),
      ready: reins.isReady,
      over,
      moved: reins.moved,
      changes: reins.changes,
      roomPlays,
      seemedMoving: hand !== null && reins.seemedMoving(hand.at),
    })
    if (!hand && verdict !== 'site' && now - this.undecided < BLINK_MS) return
    this.undecided = null
    reins.paused = video.paused
    this.log('toggled', { paused, verdict, hand: hand !== null })
    if (hand) hand.spent = true
    if (!paused && verdict === 'play') reins.startedByHand = now
    if (verdict === 'site') {
      if (!paused) reins.siteStartedAt = now
      else if (roomPlays && !over) reins.stalledAt = now
      this.disturbedAt = now
      this.fights.push(now)
      return
    }
    // Нажал человек, споры с сайтом считаем заново.
    this.fights = []
    if (verdict === 'play') {
      // Место ещё грузится, но для человека видео уже идёт.
      if (video.paused) reins.stalledAt = now
      this.startFromSeen()
      this.press({ do: 'play', go: reins.isReady })
    } else if (verdict === 'pause') {
      reins.stalledAt = null
      this.pause = { at: now, stamp: this.serverNow(), byHand: hand !== null, sel: this.room()?.sel ?? 0 }
      this.press({ do: 'pause', position: this.second() })
    }
  }

  /** Комната стоит на секунде внутри щели, а человек видит конец щели. С него и поедем, иначе он ждал бы, пока она его догонит. */
  private startFromSeen(): void {
    const room = this.room()
    if (!room || room.playing) return
    const second = positionAt(room, this.serverNow())
    if (this.reins.nearest(second) !== second) this.press({ do: 'seek', to: this.second()!, sel: room.sel, loading: false })
  }

  private sought(): void {
    const { reins } = this
    const { known } = reins
    const now = this.host.steady()
    const video = reins.video!
    const loading = this.pace.unreadySince !== null
    const passed = reins.paused || loading ? 0 : ((now - known.at) / 1000) * video.playbackRate
    const distance = video.currentTime - known.second - passed
    reins.remember()
    reins.noteSeek()
    if (reins.isOurSeek()) return this.poke()
    const hand = this.lastHand(SEEK_HAND_MS)
    const verdict = judgeSeek({ hand, now, distance, loading, calmMs: this.calmMs(), ad: this.look.ad })
    if (verdict !== 'human') {
      this.log('site-seek', { to: round(reins.position), verdict })
      if (verdict === 'gap') reins.noteGap(known.second)
      this.disturbedAt = now
      return this.poke()
    }
    if (hand) hand.sought = true
    this.pace.sought(now, !reins.paused && reins.isHot(reins.position))
    this.handSeekAt = now
    this.poke()
  }

  /** Человек перестал перематывать. До этого промежуточные места никому не нужны. */
  private finishHandSeek(): void {
    const now = this.host.steady()
    if (this.handSeekAt === null || now - this.handSeekAt < SEEK_QUIET_MS || this.hands.recent(now, 0)?.down) return
    this.handSeekAt = null
    this.disturbedAt = now
    const second = this.second()
    const loading = !this.reins.isReady
    if (loading) this.pace.admitLoading()
    if (second !== null) this.press({ do: 'seek', to: second, sel: this.room()?.sel ?? 0, loading })
  }

  /** Скорость меняют и на время. AniBoom ускоряет вдвое, пока держат кнопку, а отпустили - возвращает сам. */
  private noticeSpeed(now: number): void {
    const { reins } = this
    const touched = this.touchedAtZero || this.lastHand(SEEK_HAND_MS) !== null
    this.touchedAtZero = touched && reins.video!.playbackRate === 0
    const speed = reins.foreignSpeed()
    if (speed === null) return
    const human = touched && reins.moved && now - this.bornAt > SPEED_SETTLED_MS
    this.log('speed', { speed, human })
    if (!human) this.fights.push(now)
    else if (speed >= LIMITS.speedMin && speed <= LIMITS.speedMax) this.press({ do: 'speed', value: speed })
  }

  /** Нажатие на это видео, на которое плеер ещё не ответил. */
  private unanswered(): Hand | null {
    return this.hands.unanswered(Math.max(this.host.steady() - ANSWER_MS, this.bornAt))
  }

  /** Последнее нажатие на это видео. Сделанное раньше, чем оно появилось, не про него. */
  private lastHand(within: number): Hand | null {
    const hand = this.hands.recent(this.host.steady(), within)
    return hand && hand.at >= this.bornAt ? hand : null
  }

  /** Сколько плеер никто не трогал, ни мы, ни сайт. */
  private calmMs(): number {
    return this.host.steady() - Math.max(this.disturbedAt, this.reins.touchedAt)
  }

  private startPressed(): void {
    this.starts = { count: 1, at: this.host.steady() }
    this.started = true
    this.reins.startedByHand = this.starts.at
    this.press({ do: 'play', go: false })
    this.poke()
  }

  private press(deed: Deed): void {
    const press = { n: ++this.presses, at: this.host.now(), deed }
    this.unseen.push(press)
    this.send({ k: 'press', ...press })
  }

  // Управление

  /** Комната с учётом нажатий, о которых service worker ещё не сказал. */
  private room(): RoomState | null {
    const { order, offset } = this
    if (!order?.room) return null
    return this.unseen.reduce((room, { deed, at }) => applyDeed(room, deed, order.me, at + offset, at + offset), order.room)
  }

  private startIfNeeded(): void {
    const now = this.host.steady()
    if (!this.look.canStart || this.look.ad || !this.order?.follow || !this.room()?.playing) return
    if (this.starts.count >= START_TRIES || now - this.starts.at < START_RETRY_MS) return
    this.starts = { count: this.starts.count + 1, at: now }
    this.started = true
    this.reins.startedByHand = null
    this.log('press-start', { count: this.starts.count })
    this.site.pressStart()
  }

  /** Возвращает, через сколько мс взглянуть снова, если это раньше обычного. */
  private steer(): number | null {
    const { reins, order } = this
    const room = this.room()
    if (!room || !order?.follow || !reins.video || this.look.ad || order.offset === null) return null
    // Человек ещё перематывает, или видео не загрузилось.
    if (this.handSeekAt !== null || this.undecided !== null || Number.isNaN(reins.duration)) return null
    if (this.isTiredOfFighting() || (room.playing && order.lead)) return null
    // Кнопку мыши держат или только что отпустили. Может, это ползунок, и плеер сейчас перемотает сам.
    const now = this.host.steady()
    const hand = this.hands.recent(now, RELEASE_MS)
    if (hand && now - hand.at < (hand.down ? HOLD_MS : RELEASE_MS)) return RELEASE_MS
    return this.follower.follow(room, order.me, this.serverNow())
  }

  private isTiredOfFighting(): boolean {
    const now = this.host.steady()
    this.fights = this.fights.filter(at => now - at < FIGHTS_WINDOW_MS)
    return this.fights.length > FIGHTS_MAX && now - this.fights.at(-1)! < FIGHTS_REST_MS
  }

  // Рассказ

  private report(): void {
    if (!this.hasPlayer) return
    const { reins } = this
    const now = this.host.steady()
    const mode = this.mode()
    const room = this.room()
    const second = this.second()
    const comparable = room && second !== null && this.order!.follow && (mode === 'moving' || mode === 'still')
    const report: PlayerReport = {
      video: this.number,
      mode,
      position: second,
      at: this.host.now(),
      duration: reins.duration > 0 && Number.isFinite(reins.duration) ? round(reins.duration) : null,
      drift: comparable ? second - positionAt(room, this.serverNow()) : null,
      works: this.works,
      failed: this.look.failed === true && now - this.restartedAt > RESTART_LIMIT_MS,
      moved: reins.moved,
      started: this.started,
      ending: this.isEnding(),
      hidden: this.senses.isHidden(),
      place: this.senses.frame() ?? { area: this.area(), order: [] },
    }
    const { position: _, at: __, drift: ___, ...facts } = report
    const key = JSON.stringify(facts)
    if (key === this.sent.key && now - this.sent.at < (mode === 'moving' ? REPORT_MS : REPORT_STILL_MS)) return
    this.sent = { key, at: now }
    this.send({ k: 'player', report })
  }

  private mode(): Mode {
    const { reins, look } = this
    const { video } = reins
    if (look.ad) return 'ad'
    if (look.canStart && this.starts.count === 0) return 'idle'
    if (!video || Number.isNaN(reins.duration)) return 'loading'
    if (reins.blocked) return 'blocked'
    if (video.ended) return 'still'
    if (!reins.isReady) return video.paused || this.pace.isLoading(this.host.steady()) ? 'loading' : 'moving'
    if (!video.paused) return 'moving'
    const room = this.room()
    if (!room || !this.order!.follow) return 'still'
    // Стоит впереди и ждёт комнату, или его вот-вот пустит сайт. Для остальных он ещё не готов.
    if (room.playing && this.order!.lead) return 'loading'
    return Math.abs(reins.position - reins.nearest(positionAt(room, this.serverNow()))) < 0.3 ? 'still' : 'loading'
  }

  /** Отсюда плеер может сам уйти на следующую серию. */
  private isEnding(): boolean {
    const { position, duration } = this.reins
    return position >= (this.look.credits ?? duration - CREDITS_S) - 3
  }

  /** Секунда серии в пределах сервера. null, если её не знаем. */
  private second(): number | null {
    const { video, position } = this.reins
    return video && Number.isFinite(position) ? round(Math.min(position, LIMITS.positionSeconds)) : null
  }

  /** Видео на самой странице. Во фрейме смотрим на весь фрейм, видео в нём может ещё не быть. */
  private area(): number {
    const size = this.reins.video?.getBoundingClientRect?.()
    return size ? Math.round(size.width * size.height) : 0
  }

  private serverNow(): number {
    return this.host.now() + this.offset
  }
}
