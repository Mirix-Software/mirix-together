// Поводья. Всё, что движок делает с видео, проходит здесь и запоминается, чтобы не принять своё за чужое.
import type { Host, VideoLike } from './platform'
import type { Seconds, SitePlayer } from './site'

const SAME: Seconds = { toEpisode: second => second, toVideo: second => second }
/** Собственная кнопка плеера должна подействовать за это время. Нет - обращаемся к видео сами. */
const OBEY_MS = 300

/** Щель короче одного куска, а куски у Kodik по шесть секунд. Дальше начинается уже следующая. */
const GAP_MAX = 5

/** Как часто пробуем пустить видео, которому браузер запретил звук. */
const KNOCK_MS = 2000

/** Столько помним перемены. Нажатие человека объясняют только свежие. */
const CHANGES_MS = 2000

/** Видео встало само, потому что грузится или ждёт других. Столько человек ещё думает, что оно идёт. */
const STALL_MS = 2000

/** Сайт пустил видео сам, а движок его тут же остановил. Быстрее этого человек ничего не заметит. */
const FLICKER_MS = 100

/** Видимая перемена по воле движка. По ней понятно, на что отвечал человек. */
export interface Change {
  at: number
  /** Шло ли видео до неё. */
  wasMoving: boolean
  /** Это был самый первый пуск серии, и сделал его не человек. */
  first: boolean
}

export class Reins {
  video: VideoLike | null = null
  /** Стоит ли видео, насколько мы знаем. Отличается от правды - значит, его тронул кто-то другой. */
  paused = true
  /** Кадры этого видео уже шли. */
  moved = false
  /** Браузер не дал включить звук без нажатия человека. */
  blocked = false
  /** Последние перемены, от старых к новым. */
  changes: Change[] = []
  /** Когда человек сам пустил это видео. null - пустили мы или сайт. */
  startedByHand: number | null = null
  /** Когда шедшее видео встало не по воле людей, комната при этом играет. null - такого не было. */
  stalledAt: number | null = null
  /** Когда видео последний раз пустил сам сайт. */
  siteStartedAt = -Infinity
  /** Где видео было в последний раз, по его собственным секундам. */
  known = { second: 0, at: 0 }
  /** Когда мы пускали или перематывали. После этого сайт может ответить чем угодно. */
  touchedAt = -Infinity

  /** Щель в скачанном, которую сайт перешагнул. Показать то, что внутри неё, нельзя. */
  private gap = { from: 0, to: 0 }
  /** Где впереди начинались скачанные данные, когда видео сюда перемотали. */
  private oldStart = Infinity
  private seconds = SAME
  private sought = { second: 0, at: -Infinity }
  /** Скорость видео, насколько мы знаем. Отличается от правды - значит, её сменил кто-то другой. */
  private rate = 1
  /** Что мы ставили последним и ради какой скорости комнаты. */
  private tuned = { rate: 1, speed: 1 }
  /** То же перед последней чужой переменой. */
  private tunedBefore = this.tuned
  private knockedAt = -Infinity
  /** Когда попросили собственную кнопку плеера. null - не просили или она подействовала. */
  private askedAt: number | null = null
  /** Кнопку плеер услышал, но пуск тут же отменил, место или звук ещё грузятся. */
  private cancelled = false
  /** Пуск попросили мы, а события о нём ещё не было. */
  private starting = false

  constructor(
    private readonly host: Host,
    private readonly site: SitePlayer,
    private readonly onBlocked: () => void,
  ) {}

  /** Новое видео или новый источник, прошлое забыто. */
  take(video: VideoLike | null): void {
    // На заставке пуск нажимают раньше, чем видео появится. А после показанной серии это уже другая.
    if (this.moved) this.startedByHand = null
    this.video = video
    this.paused = video?.paused ?? true
    // Человек вошёл в комнату, когда его видео уже давно шло.
    this.moved = video !== null && !video.paused && video.readyState >= 3 && video.currentTime > 1
    this.rate = video?.playbackRate || 1
    this.askedAt = null
    this.starting = false
    this.stalledAt = null
    this.sought = { second: 0, at: -Infinity }
    this.gap = { from: 0, to: 0 }
    this.oldStart = Infinity
    this.known = { second: 0, at: this.host.steady() }
  }

  remember(): void {
    this.known = { second: this.video!.currentTime, at: this.host.steady() }
  }

  useSeconds(seconds: Seconds | undefined): void {
    this.seconds = seconds ?? SAME
  }

  // Что с видео

  get position(): number {
    return this.video ? Math.max(0, this.seconds.toEpisode(this.video.currentTime)) : 0
  }

  /** NaN, пока видео не загрузилось. */
  get duration(): number {
    return this.video ? this.seconds.toEpisode(this.video.duration) : NaN
  }

  /**
   * Может показывать кадры прямо сейчас. Скорость 0 ставит плеер AniBoom, пока впереди пусто.
   * Кадры тогда стоят, хотя paused и readyState говорят обратное.
   */
  get isReady(): boolean {
    const { video } = this
    return video !== null && !video.seeking && video.readyState >= 3 && video.playbackRate > 0
  }

  /** Это место уже скачано и ещё немного после него. */
  isHot(second: number): boolean {
    const { buffered, duration } = this.video!
    const start = this.seconds.toVideo(second)
    const end = Math.min(start + 0.3, duration)
    for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= start && buffered.end(i) >= end) return true
    return false
  }

  /** Сайт только что перешагнул щель, которая началась здесь. */
  noteGap(from: number): void {
    this.gap = { from: this.seconds.toEpisode(from), to: this.position }
  }

  /** Щель, у которой стоит видео на паузе. fresh - данные за ней загрузились уже после перемотки сюда. */
  gapAhead(): { end: number; fresh: boolean } | null {
    const { currentTime, paused, readyState } = this.video!
    const end = this.nextStart()
    return paused && readyState < 3 && end - currentTime < GAP_MAX ? { end, fresh: end < this.oldStart } : null
  }

  crossGap(end: number): void {
    const { currentTime } = this.video!
    this.seek(this.seconds.toEpisode(end))
    this.noteGap(currentTime)
  }

  /** Видео перемотали. Что впереди уже лежит, загружено не для этого места. */
  noteSeek(): void {
    this.oldStart = this.nextStart()
  }

  /** Где впереди начинаются скачанные данные. */
  private nextStart(): number {
    const { buffered, currentTime } = this.video!
    for (let i = 0; i < buffered.length; i++) if (buffered.start(i) > currentTime) return buffered.start(i)
    return Infinity
  }

  /** Эта секунда или ближайшая после неё, которую можно показать. У самого края щели тоже стоять незачем. */
  nearest(second: number): number {
    return second > this.gap.from - 0.05 && second < this.gap.to ? this.gap.to : second
  }

  // Кто его тронул

  /** Пуск или пауза, о которых мы не просили. */
  isToggledByOther(): boolean {
    const { video } = this
    if (!video || video.paused === this.paused) {
      this.askedAt = null
      return false
    }
    if (this.askedAt === null) return true
    if (this.host.steady() - this.askedAt >= OBEY_MS) this.insist()
    return false
  }

  /** Пришло событие о пуске. На одну нашу просьбу оно одно, следующее уже не наше. */
  claimStart(): boolean {
    const { starting } = this
    this.starting = false
    this.cancelled = starting && this.video!.paused
    return starting
  }

  /** Пуск попросили, но плеер его отложил и пустит видео сам. */
  get isPostponed(): boolean {
    return this.askedAt !== null && !this.paused
  }

  isOurSeek(): boolean {
    return Math.abs(this.video!.currentTime - this.sought.second) < 0.02 && this.host.steady() - this.sought.at < 1000
  }

  /**
   * Новая скорость, которую поставили не мы, или null. Ноль ставит сам плеер, пока грузится. Порой плеер возвращает то,
   * что было до него, и если это наша подстройка, то вернул он скорость комнаты.
   */
  foreignSpeed(): number | null {
    const { playbackRate } = this.video!
    if (playbackRate === 0 || isSame(playbackRate, this.rate)) return null
    this.rate = playbackRate
    const ours = [this.tuned, this.tunedBefore].find(({ rate }) => isSame(playbackRate, rate))
    this.tunedBefore = this.tuned
    return ours?.speed ?? playbackRate
  }

  noteChange(change: Change): void {
    this.changes = [...this.changes.filter(old => change.at - old.at < CHANGES_MS), change]
  }

  /** В это время видео стояло, но человек думал, что оно идёт. */
  seemedMoving(at: number): boolean {
    return this.stalledAt !== null && at - this.stalledAt < STALL_MS
  }

  /** Комнату поставили на паузу, а видео и так стояло, оно грузилось. */
  settle(): void {
    const now = this.host.steady()
    if (this.seemedMoving(now)) this.noteChange({ at: now, wasMoving: true, first: false })
    this.stalledAt = null
  }

  // Что делаем мы

  play(): void {
    // Без разрешения браузера звать play() бесполезно, пока человек не нажмёт на странице.
    if (this.blocked) return
    this.touchedAt = this.host.steady()
    if (!this.seemedMoving(this.touchedAt)) this.noteChange({ at: this.touchedAt, wasMoving: false, first: !this.moved })
    this.startedByHand = null
    this.paused = false
    this.starting = true
    if (!this.site.play) return this.playVideo()
    this.askedAt = this.touchedAt
    this.site.play()
  }

  /** Браузер запретил звук. Плеер порой выключает его сам, и тогда браузер уже не против, поэтому изредка пробуем ещё. */
  knock(): void {
    const now = this.host.steady()
    if (now - this.knockedAt < KNOCK_MS) return
    this.knockedAt = now
    this.video!.play().catch(() => {})
    this.blocked = this.paused = this.video!.paused
  }

  /** stall - комната играет, а видео встаёт, чтобы кого-то подождать. */
  pause(stall: boolean): void {
    const now = this.host.steady()
    if (this.moved && now - this.siteStartedAt > FLICKER_MS) this.noteChange({ at: now, wasMoving: true, first: false })
    this.stalledAt = stall && this.moved ? now : null
    this.paused = true
    if (!this.site.pause) return this.video!.pause()
    this.askedAt = now
    this.site.pause()
  }

  seek(to: number): void {
    const video = this.seconds.toVideo(to)
    this.touchedAt = this.host.steady()
    this.sought = this.known = { second: video, at: this.touchedAt }
    this.video!.currentTime = video
  }

  /** Эту перемотку мы только что уже просили. */
  isSeekingTo(to: number): boolean {
    return Math.abs(this.sought.second - this.seconds.toVideo(to)) < 0.02 && this.host.steady() - this.sought.at < 1500
  }

  /** push - на какую долю быстрее комнаты, чтобы её догнать. */
  setSpeed(speed: number, push = 0): void {
    const video = this.video!
    const rate = speed * (1 + push)
    if (video.playbackRate === 0 || Math.abs(video.playbackRate - rate) < 0.002) return
    this.rate = rate
    this.tuned = { rate, speed }
    video.playbackRate = rate
  }

  private insist(): void {
    this.askedAt = null
    if (this.paused) return this.video!.pause()
    this.starting = true
    // Плеер Yummy порой забывает пустить видео сам. Пустишь мимо кнопки - он решит, что видео стоит, и не ответит на щелчок.
    if (!this.cancelled) return this.playVideo()
    this.cancelled = false
    this.askedAt = this.host.steady()
    this.site.play!()
  }

  private playVideo(): void {
    const video = this.video!
    video.play().catch((error: { name?: string }) => {
      if (error?.name !== 'NotAllowedError' || this.video !== video) return
      this.blocked = true
      this.knockedAt = this.host.steady()
      this.paused = video.paused
      this.onBlocked()
    })
    this.paused = video.paused
  }
}

function isSame(one: number, other: number): boolean {
  return Math.abs(one - other) < 0.001
}
