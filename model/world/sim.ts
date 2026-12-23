// Виртуальное время. Час просмотра проходит за секунды, а случай с тем же зерном повторяется точно.
import type { Host, Stop } from '../../src/sync/extension/platform'

interface Task {
  at: number
  order: number
  run: () => void
  dead: boolean
}

/** Больше этого прогон на чужой машине не занимает. */
export const MEMORY_LIMIT = Number(process.env.MIRIX_MEMORY_MB ?? 1024) * 1024 ** 2
/** Столько событий в одном сеансе за виртуальную секунду бывает только в бесконечном цикле. */
const EVENTS_PER_SECOND = 20_000

export const mb = (bytes: number): number => Math.round(bytes / 1024 ** 2)

export function checkMemory(where: string): void {
  const used = process.memoryUsage().rss
  if (used > MEMORY_LIMIT) throw new Error(`Память ${mb(used)} МБ, предел ${mb(MEMORY_LIMIT)} МБ. ${where}`)
}

export class Sim {
  now = 0
  private events = { count: 0, since: 0 }
  private order = 0
  private heap: Task[] = []
  private state: number

  constructor(readonly seed: number) {
    this.state = (seed * 2654435761 + 12345) >>> 0
  }

  /** Равномерно от 0 до 1. */
  random = (): number => {
    this.state = (this.state + 0x6d2b79f5) >>> 0
    let t = this.state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  between(from: number, to: number): number {
    return from + (to - from) * this.random()
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.random() * items.length)]!
  }

  after(ms: number, run: () => void): Stop {
    const task: Task = { at: this.now + Math.max(0, ms), order: this.order++, run, dead: false }
    this.push(task)
    return () => (task.dead = true)
  }

  /** Крутит время. Промисы доводит до конца между событиями, как это делает браузер. */
  async run(ms: number): Promise<void> {
    const end = this.now + ms
    while (this.heap.length && this.heap[0]!.at <= end) {
      const task = this.pop()
      if (task.dead) continue
      this.now = task.at
      task.run()
      await settle()
      this.guard()
    }
    this.now = end
  }

  /** Виртуальное время не возвращается в цикл событий, поэтому снаружи зависший сеанс не остановить. */
  private guard(): void {
    if (++this.events.count < EVENTS_PER_SECOND) return
    const passed = this.now - this.events.since
    this.events = { count: 0, since: this.now }
    const where = `Зерно ${this.seed}, виртуальное время ${(this.now / 1000).toFixed(3)} с`
    if (passed < 1000) throw new Error(`Цикл событий не кончается, ${EVENTS_PER_SECOND} за ${passed.toFixed(1)} мс. ${where}`)
    checkMemory(where)
  }

  async until(test: () => boolean, limit: number, step = 5): Promise<number | null> {
    const start = this.now
    while (this.now - start < limit) {
      if (test()) return this.now - start
      await this.run(step)
    }
    return null
  }

  private push(task: Task): void {
    const heap = this.heap
    let i = heap.push(task) - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!before(heap[i]!, heap[parent]!)) break
      ;[heap[i], heap[parent]] = [heap[parent]!, heap[i]!]
      i = parent
    }
  }

  private pop(): Task {
    const heap = this.heap
    const top = heap[0]!
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        let least = i
        for (const child of [2 * i + 1, 2 * i + 2]) if (child < heap.length && before(heap[child]!, heap[least]!)) least = child
        if (least === i) break
        ;[heap[i], heap[least]] = [heap[least]!, heap[i]!]
        i = least
      }
    }
    return top
  }
}

function before(a: Task, b: Task): boolean {
  return a.at < b.at || (a.at === b.at && a.order < b.order)
}

const settle = (): Promise<void> => new Promise(resolve => queueMicrotask(() => queueMicrotask(() => queueMicrotask(resolve))))

/** Один компьютер. Часы сдвинуты и идут чуть быстрее или медленнее, их могут перевести, а сам он может уснуть. */
export class Machine {
  private jump = 0
  private slept = 0
  private asleepSince: number | null = null
  private readonly missed: (() => void)[] = []
  private readonly onSleep: ((asleep: boolean) => void)[] = []

  constructor(
    readonly sim: Sim,
    private readonly skew: number,
    private readonly drift: number,
  ) {}

  now(): number {
    return 1.7e12 + this.skew + this.jump + this.sim.now * (1 + this.drift)
  }

  /** Во сне ровные часы стоят, а обычные идут. Так это на Mac. */
  steady(): number {
    const asleep = this.asleepSince === null ? 0 : this.sim.now - this.asleepSince
    return (this.sim.now - this.slept - asleep) * (1 + this.drift)
  }

  /** Скрипт, который живёт на этом компьютере, пока жив alive. gap - как редко ему дают таймеры. */
  host(alive: () => boolean, gap: () => number = () => 0): Host {
    return {
      now: () => this.now(),
      steady: () => this.steady(),
      after: (ms, run) => this.sim.after(Math.max(ms, gap()), () => this.awake(() => alive() && run())),
    }
  }

  /** Выполнить сейчас, а если компьютер спит, то когда проснётся. */
  awake(run: () => void): void {
    if (this.asleepSince === null) run()
    else this.missed.push(run)
  }

  get isAsleep(): boolean {
    return this.asleepSince !== null
  }

  /** Когда последний раз проснулся. */
  wokeAt = -Infinity

  watchSleep(listener: (asleep: boolean) => void): void {
    this.onSleep.push(listener)
  }

  moveClock(ms: number): void {
    this.jump += ms
  }

  sleep(ms: number): void {
    this.asleepSince = this.sim.now
    this.onSleep.forEach(listener => listener(true))
    this.sim.after(ms, () => {
      this.slept += this.sim.now - this.asleepSince!
      this.asleepSince = null
      this.wokeAt = this.sim.now
      this.onSleep.forEach(listener => listener(false))
      this.missed.splice(0).forEach(run => run())
    })
  }
}
