// Плеер браузера. Числа взяты из проб настоящего Chromium, см. probe/run.ts.
import type { VideoLike } from '../../src/sync/extension/platform'
import type { Sim } from './sim'

export interface Net {
  /** Сколько мс до первых данных после перемотки в нескачанное. */
  delay(): number
  /** Сколько секунд видео скачивается за секунду. */
  speed: number
  /** Сколько мс новый источник разбирает заголовок. По умолчанию 30. */
  setup?: number
  /** Видео обычным файлом. Что скачано, браузер тогда знает на глаз и ошибается на столько секунд. */
  blur?: number
}

export interface VideoOptions {
  net: Net
  /** Браузер разрешает звук. */
  allowed(): boolean
  /** Насколько ход видео отличается от часов. */
  drift?: number
  /** Плеер AniBoom. Когда впереди пусто, сам ставит скорость 0, на паузе тоже, и держит её ещё секунду после первых данных. */
  shaka?: boolean
  /**
   * Плеер Kodik на hls.js. Видео нарезано по шесть секунд, и границы в списке чуть не там, где в самих кусках.
   * Попал перед границей - данные начнутся с неё. После первого куска тоже остаётся щель. На ходу hls.js шагает
   * через них сам, а на паузе стоит и ждёт данных, которых не будет.
   */
  sliced?: boolean
  /** Настолько данные бывают дальше, чем просили, секунды. На живом сайте доходит до 2,6. */
  gap?: number
  /** Страница занята. На столько мс опаздывают события видео, само оно меняется сразу. */
  busy?(): number
}

const STEP_MS = 20
const AHEAD_S = 30
export const SLICE_S = 6

export class FakeVideo implements VideoLike {
  paused = true
  ended = false
  seeking = false
  readyState = 0
  duration = NaN
  isConnected = true
  /** Все остановки, пуски и перемотки, чтобы проверки видели и мелькание. */
  readonly history: { at: number; what: string; second: number }[] = []
  /** Кадры этой серии уже шли. */
  shown = false
  /** Когда с видео последний раз хоть что-то было, вместе со скоростью. */
  touchedAt = 0

  private rate = 1
  /** Скорость, которую AniBoom вернёт, когда догрузит. null - сейчас не держит. */
  private heldRate: number | null = null
  private holds = 0
  private asleep = false
  private base = 0
  private since = 0
  private bufferFrom = 0
  private bufferBase = 0
  /** Щели в скачанном, откуда и докуда. */
  private gaps: [number, number][] = []
  private dataAt = Infinity
  private epoch = 0
  /** С какого времени стоим у щели, за которой уже есть данные. */
  private stuckAt = 0
  private readonly listeners = new Map<string, Set<() => void>>()
  private eventAt = 0

  constructor(
    private readonly sim: Sim,
    private readonly options: VideoOptions,
  ) {}

  /** Источник убрали, элемент остался. */
  unload(): void {
    this.epoch++
    if (this.readyState > 0) this.emit('emptied')
    this.shown = false
    Object.assign(this, { paused: true, ended: false, seeking: false, readyState: 0, duration: NaN, base: 0 })
    this.changeRate(1)
  }

  load(duration: number, from = 0): void {
    this.unload()
    const { epoch } = this
    this.base = from
    this.holdRate()
    this.startLoading(from)
    const { delay, setup = 30 } = this.options.net
    this.sim.after(delay() + setup, () => {
      if (epoch !== this.epoch || !this.isConnected) return
      this.duration = duration
      this.readyState = 1
      // Перемотали до загрузки. Браузер начинает качать уже с этого места.
      if (this.base !== this.bufferFrom) this.startLoading(this.base)
      this.emit('loadedmetadata')
      this.step(epoch)
    })
  }

  get currentTime(): number {
    return this.flows() ? Math.min(this.raw(), this.edge()) : this.base
  }

  set currentTime(to: number) {
    const flowing = !this.paused
    if (this.readyState === 0) {
      this.base = Math.max(0, to)
      return
    }
    this.base = Math.min(Math.max(0, to), this.duration)
    this.seeking = true
    this.ended = false
    this.note('seek')
    this.emit('seeking')
    const epoch = ++this.epoch
    const covered = this.base >= this.bufferFrom && this.base + 0.3 <= Math.max(this.bufferTo(), Math.min(this.duration, this.bufferTo() + 0.3))
    if (covered && !this.gap()) {
      const lost = this.sim.between(75, 96)
      this.sim.after(this.sim.between(4, 20), () => {
        if (epoch !== this.epoch) return
        this.seeking = false
        this.readyState = 4
        this.since = flowing ? this.sim.now + lost - 14 : this.sim.now
        if (this.heldRate !== null) this.releaseRate()
        this.emit('seeked')
        this.emit('canplay')
        if (!this.paused) this.emit('playing')
        this.step(epoch)
      })
      return
    }
    this.readyState = 1
    this.holdRate()
    // Чуть впереди того, что уже качается. Плеер дождётся, а не начнёт заново.
    const comes = this.base >= this.bufferFrom && this.base < this.bufferTo() + 2
    if (!comes) this.startLoading(this.base)
    if (flowing) this.emit('waiting')
    this.step(epoch)
  }

  get playbackRate(): number {
    return this.rate
  }

  set playbackRate(rate: number) {
    this.rateWrites = this.rateWrites.at === this.sim.now ? { ...this.rateWrites, count: this.rateWrites.count + 1 } : { at: this.sim.now, count: 1 }
    if (this.rateWrites.count > 5) throw new Error(`скорость пишут без остановки, зерно ${this.sim.seed}, время ${this.sim.now}`)
    this.changeRate(rate)
    if (this.heldRate === null) return
    // Плеер запомнил новую скорость и тут же вернул свой ноль.
    this.heldRate = rate
    this.changeRate(0)
  }

  get buffered() {
    const { blur = 0 } = this.options.net
    const from = this.bufferFrom - blur
    const to = this.bufferTo() + blur
    const starts = [from, ...this.gaps.map(gap => gap[1])]
    const ranges = starts.map((start, i) => [start, Math.min(to, this.gaps[i]?.[0] ?? to)] as const).filter(([a, b]) => b > a)
    return { length: ranges.length, start: (i: number) => ranges[i]![0], end: (i: number) => ranges[i]![1] }
  }

  private plays = { at: -1, count: 0 }
  private rateWrites = { at: -1, count: 0 }

  play(): Promise<void> {
    // Свойство для всех сценариев. В одно мгновение пуск не зовут снова и снова, иначе вкладка зависнет.
    this.plays = this.plays.at === this.sim.now ? { at: this.sim.now, count: this.plays.count + 1 } : { at: this.sim.now, count: 1 }
    if (this.plays.count > 2) throw new Error(`play() зовут без остановки, зерно ${this.sim.seed}, время ${this.sim.now}`)
    if (!this.options.allowed()) return Promise.reject(Object.assign(new Error('нужно нажатие'), { name: 'NotAllowedError' }))
    if (!this.paused) return Promise.resolve()
    if (this.ended) this.currentTime = 0
    this.paused = false
    this.note('play')
    this.emit('play')
    if (this.readyState >= 3 && !this.seeking) {
      this.since = this.sim.now + (this.sim.random() < 0.5 ? this.sim.between(-15, 10) : this.sim.between(10, 62))
      this.emit('playing')
    }
    return Promise.resolve()
  }

  pause(): void {
    if (this.paused) return
    this.rebase()
    this.paused = true
    this.note('pause')
    this.emit('pause')
  }

  /** Компьютер уснул или проснулся. */
  sleep(asleep: boolean): void {
    this.rebase()
    this.asleep = asleep
    this.since = this.sim.now
  }

  /** Окно закрыли вместе с видео. Скрипта больше нет, и слушать события некому. */
  die(): void {
    this.rebase()
    this.isConnected = false
    this.listeners.clear()
  }

  remove(): void {
    this.rebase()
    this.isConnected = false
    if (this.paused) return
    this.sim.after(1, () => {
      this.paused = true
      this.emit('pause')
    })
  }

  addEventListener(type: string, listener: () => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type)!.add(listener)
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener)
  }

  flows(): boolean {
    return !this.paused && !this.seeking && this.readyState >= 3 && this.isConnected && this.rate > 0 && !this.asleep
  }

  private step(epoch: number): void {
    if (epoch !== this.epoch || !this.isConnected) return
    const ahead = this.edge() - this.currentTime
    const full = this.edge() >= this.duration - 0.01
    const gap = this.gap()
    if (this.readyState < 3 && gap) {
      if (this.bufferTo() < gap[1] + 0.3 || this.paused) this.stuckAt = this.sim.now
      else if (this.sim.now - this.stuckAt > 250) return void (this.currentTime = gap[1])
    } else if (this.readyState < 3 && (ahead >= 0.3 || full)) {
      this.readyState = 4
      this.since = this.touchedAt = this.sim.now
      if (this.seeking) {
        this.seeking = false
        this.emit('seeked')
      }
      this.emit('canplay')
      if (!this.paused) this.emit('playing')
      this.releaseRate()
    } else if (this.flows()) {
      this.shown ||= this.currentTime > this.base + 0.05
      if (this.currentTime >= this.duration - 0.005) {
        this.base = this.duration
        this.paused = true
        this.ended = true
        this.note('end')
        this.emit('pause')
        this.emit('ended')
      } else if (ahead < 0.03 && !full) {
        this.rebase()
        this.readyState = 2
        this.stuckAt = this.sim.now
        this.holdRate()
        this.note('stall')
        this.emit('waiting')
      }
    }
    this.sim.after(STEP_MS, () => this.step(epoch))
  }

  private raw(): number {
    return this.base + (Math.max(0, this.sim.now - this.since) / 1000) * this.rate * (1 + (this.options.drift ?? 0))
  }

  private rebase(): void {
    if (!this.flows()) return
    this.base = this.currentTime
    this.since = Math.max(this.since, this.sim.now)
  }

  private changeRate(rate: number): void {
    if (rate === this.rate) return
    this.rebase()
    this.rate = rate
    this.since = Math.max(this.since, this.sim.now)
    this.emit('ratechange')
  }

  private holdRate(): void {
    if (!this.options.shaka) return
    this.holds++
    this.heldRate ??= this.rate
    this.changeRate(0)
  }

  private releaseRate(): void {
    const { holds } = this
    this.sim.after(this.sim.between(700, 1200), () => {
      if (holds !== this.holds || this.heldRate === null) return
      const rate = this.heldRate
      this.heldRate = null
      this.touchedAt = this.sim.now
      this.changeRate(rate)
    })
  }

  private startLoading(from: number): void {
    const border = Math.ceil(from / SLICE_S) * SLICE_S
    const start = this.options.sliced && from > 0 && border - from < (this.options.gap ?? 0.6) ? border : from
    this.gaps = this.options.sliced ? [[Math.ceil((start + 0.01) / SLICE_S) * SLICE_S - 0.1, Math.ceil((start + 0.01) / SLICE_S) * SLICE_S]] : []
    this.bufferFrom = start
    this.bufferBase = start
    this.dataAt = this.sim.now + this.options.net.delay()
  }

  /** Щель, в которой сейчас стоим. */
  private gap(): [number, number] | undefined {
    const early: [number, number] = [-Infinity, this.bufferFrom]
    return [early, ...this.gaps].find(([from, to]) => this.base >= from - 0.03 && this.base < to)
  }

  /** До этого места дойдём без остановки. */
  private edge(): number {
    const next = this.gaps.find(([, to]) => to > this.base)
    return Math.min(this.bufferTo(), next?.[0] ?? Infinity)
  }

  /** Качаем не дальше тридцати секунд вперёд, как это делают плееры. Скорость сети может меняться на ходу. */
  private bufferTo(): number {
    const { now } = this.sim
    if (now > this.dataAt) {
      const position = this.flows() ? this.raw() : this.base
      const loaded = this.bufferBase + ((now - this.dataAt) / 1000) * this.options.net.speed
      this.bufferBase = Math.max(this.bufferBase, Math.min(loaded, position + AHEAD_S))
      this.dataAt = now
    }
    return Math.min(this.bufferBase, this.duration || Infinity)
  }

  private note(what: string): void {
    this.touchedAt = this.sim.now
    this.history.push({ at: this.sim.now, what, second: this.base })
  }

  private emit(type: string): void {
    this.eventAt = Math.max(this.eventAt, this.sim.now + this.sim.between(0.2, 2) + (this.options.busy?.() ?? 0))
    this.sim.after(this.eventAt - this.sim.now, () => {
      for (const listener of [...(this.listeners.get(type) ?? [])]) listener()
    })
  }
}
