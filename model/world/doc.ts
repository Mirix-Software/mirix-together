// Окно или фрейм со своим скриптом. Знает, когда вкладка в фоне, и умирает вместе со страницей.
import type { FramePlace, Host, Senses, Stop } from '../../src/sync/extension/platform'
import type { Item } from '../../src/sync/shared/protocol'
import type { Tab } from './tab'
import type { FakePort } from './wires'

export class Signal<T extends unknown[] = []> {
  private readonly listeners = new Set<(...args: T) => void>()
  on = (listener: (...args: T) => void): Stop => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  emit(...args: T): void {
    for (const listener of [...this.listeners]) listener(...args)
  }
}

type Touch = { kind: 'down' | 'up' | 'key'; at: number }

export class Doc {
  alive = true
  /** Страница лежит в памяти браузера после ухода с неё, скрипт стоит. */
  private frozen = false
  private readonly missed: (() => void)[] = []
  private ports: FakePort[] = []
  private readonly hands = new Signal<[Touch]>()
  private readonly visibility = new Signal()
  private readonly returned = new Signal()
  private readonly called = new Signal()
  readonly host: Host
  readonly senses: Senses = {
    onGesture: this.hands.on,
    isHidden: () => this.tab.hiddenGap > 0,
    onVisibility: this.visibility.on,
    frame: () => this.place,
    onReturn: this.returned.on,
    callFrames: () => this.tab.docs.forEach(doc => doc !== this && this.after(1, () => doc.called.emit())),
    onCall: this.called.on,
  }

  constructor(
    readonly tab: Tab,
    private readonly place: FramePlace | null = null,
  ) {
    tab.docs.add(this)
    const host = tab.machine.host(
      () => this.alive,
      () => tab.hiddenGap,
    )
    this.host = { ...host, after: (ms, run) => host.after(ms, () => (this.frozen ? void this.missed.push(run) : run())) }
  }

  /** Таймер самого сайта, фон его не замедляет, чтобы сайт в модели оставался предсказуемым. */
  after(ms: number, run: () => void): void {
    this.tab.sim.after(ms, () => this.tab.machine.awake(() => this.alive && run()))
  }

  connect = (): FakePort => {
    if (this.tab.browser.updated) throw new Error('Extension context invalidated.')
    const port = this.tab.browser.connect()
    this.ports.push(port)
    return port
  }

  touch(kind: 'down' | 'up' | 'key'): void {
    this.tab.activated = true
    this.hands.emit({ kind, at: this.host.steady() })
  }

  tap(): void {
    this.touch('down')
    this.touch('up')
  }

  noticeVisibility(): void {
    this.visibility.emit()
  }

  /** Ушли с этой страницы, браузер придержал её целиком. Порты закрылись, скрипту об этом не сказали. */
  freeze(): void {
    this.frozen = true
    this.tab.docs.delete(this)
    for (const port of this.ports) {
      port.peer!.close()
      port.open = false
    }
  }

  thaw(): void {
    this.frozen = false
    this.tab.docs.add(this)
    this.returned.emit()
    this.missed.splice(0).forEach(run => run())
  }

  /** Окно закрылось. Пока старая страница прощается со своим сайтом, её канал ещё открыт, а новая уже работает. */
  close(): void {
    this.alive = false
    this.tab.docs.delete(this)
    this.tab.sim.after(this.tab.taste.unload, () => this.ports.forEach(port => port.disconnect()))
  }
}

export const item = (key: string): Item => ({ key, label: `«${key}»` })
export const lengthOf = (episode: string): number => 1400 + Number(episode) * 7

/** Серия -> озвучка -> плееры в порядке сайта. */
export type Catalog = Record<string, Record<string, string[]>>
