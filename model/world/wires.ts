// Каналы вкладки и сеть до сервера. Порядок сообщений сохраняется, как в браузере и в TCP.
import type { PortLike, SocketLike } from '../../src/sync/extension/platform'
import type { Guest } from 'mirix-together-server/src/server/guest'
import { Hall } from 'mirix-together-server/src/server/hall'
import type { Line } from 'mirix-together-server/src/server/seat'
import { LIMITS, type Deed } from '../../src/sync/shared/protocol'
import type { Machine, Sim } from './sim'

/** Два конца `chrome.runtime.Port`. onMessage зовут на каждое сообщение, так браузер понимает, что worker не спит. */
export function channel(sim: Sim, tabId: number, onMessage: () => void): [FakePort, FakePort] {
  const ends = [new FakePort(sim, tabId, onMessage), new FakePort(sim, tabId, onMessage)] as const
  ends[0].peer = ends[1]
  ends[1].peer = ends[0]
  return [ends[0], ends[1]]
}

export class FakePort implements PortLike {
  readonly name = 'mirix'
  readonly sender
  peer: FakePort | null = null
  open = true
  private last = 0
  private readonly messages: ((message: any) => void)[] = []
  private readonly closes: (() => void)[] = []
  readonly onMessage = { addListener: (listener: (message: any) => void) => void this.messages.push(listener) }
  readonly onDisconnect = { addListener: (listener: () => void) => void this.closes.push(listener) }

  constructor(
    private readonly sim: Sim,
    tabId: number,
    private readonly used: () => void,
  ) {
    this.sender = { tab: { id: tabId } }
  }

  postMessage(message: unknown): void {
    if (!this.open) throw new Error('Attempting to use a disconnected port object')
    this.used()
    const copy = JSON.parse(JSON.stringify(message))
    this.deliver(() => this.peer!.open && this.peer!.messages.forEach(listener => listener(copy)))
  }

  disconnect(): void {
    if (!this.open) return
    this.open = false
    this.deliver(() => this.peer!.close())
  }

  /** Другой конец закрылся. */
  close(): void {
    if (!this.open) return
    this.open = false
    this.closes.forEach(listener => listener())
  }

  private deliver(run: () => void): void {
    this.last = Math.max(this.last, this.sim.now + this.sim.between(1, 4))
    this.sim.after(this.last - this.sim.now, run)
  }
}

/** Дорога от одного человека до сервера. */
export interface Road {
  /** Полный круг, мс. */
  rtt: number
  /** Средняя добавка к дороге в одну сторону и редкие большие выбросы. */
  jitter: number
  spike: number
  /** Обрывы, от и до по виртуальному времени. */
  outages: [number, number][]
  /** Сколько сообщение ждёт в забитой отдаче, туда дольше, чем обратно. */
  queue?(): number
}

/** Все люди модели выходят в сеть с одного адреса. */
export const ADDRESS = '203.0.113.1'

export class Server {
  hall!: Hall
  /** Сколько сообщений пришло от людей. */
  heard = 0
  /** Все их нажатия по порядку. */
  readonly acts: Deed[] = []
  /** Сервер до 3.0.1 о снежках не знает и закрывает соединение, услышав о них. */
  knowsSnow = true
  private started = 0
  private readonly sockets = new Set<FakeSocket>()

  constructor(private readonly sim: Sim) {
    this.boot()
    const tick = () => {
      this.hall.tick()
      sim.after(250, tick)
    }
    tick()
  }

  /** Перезапуск. Память пропала, соединения оборвались, часы пошли с другого места. */
  restart(): void {
    const old = [...this.sockets]
    this.boot()
    for (const socket of old) socket.kill()
  }

  connect(road: Road, machine: Machine): SocketLike {
    return new FakeSocket(this.sim, this, road, machine)
  }

  get connections(): number {
    return this.sockets.size
  }

  arrive(socket: FakeSocket, line: Line): Guest {
    this.sockets.add(socket)
    return this.hall.open(line, ADDRESS)
  }

  leave(socket: FakeSocket): void {
    this.sockets.delete(socket)
  }

  private boot(): void {
    this.started = this.sim.now
    const { started } = this
    this.hall = new Hall(() => this.sim.now - started + 5e6 + started * 7)
  }
}

class FakeSocket implements SocketLike {
  readyState = 0
  private readonly listeners = new Map<string, ((event: any) => void)[]>()
  private upAt = 0
  private downAt = 0
  private guest: Guest | null = null
  private lastWords = ''
  private readonly hall: Hall

  constructor(
    private readonly sim: Sim,
    private readonly server: Server,
    private readonly road: Road,
    private readonly machine: Machine,
  ) {
    this.hall = server.hall
    // TCP, TLS и WebSocket вместе это примерно четыре круга.
    sim.after(this.travel(sim.now) + road.rtt * 3.5, () => {
      if (this.readyState !== 0) return
      if (this.hall !== server.hall) return this.kill()
      this.readyState = 1
      const line: Line = { send: message => this.down(JSON.stringify(message)), close: () => this.kill() }
      this.guest = server.arrive(this, line)
      this.fire('open', {})
    })
  }

  addEventListener(type: string, listener: (event: any) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  send(text: string): void {
    if (this.readyState !== 1) return
    if (Buffer.byteLength(text) > LIMITS.messageBytes) throw new Error(`сообщение больше предела, ${text.slice(0, 200)}`)
    this.upAt = Math.max(this.upAt, this.sim.now + this.travel(this.sim.now) + (this.road.queue?.() ?? 0))
    this.sim.after(this.upAt - this.sim.now, () => {
      if (this.readyState !== 1) return
      this.server.heard++
      this.lastWords = text.slice(0, 300)
      const { t, deed } = JSON.parse(text)
      if (!this.server.knowsSnow && (t === 'snow' || t === 'snowball')) throw new Error(`старый сервер получил ${text}`)
      if (deed) this.server.acts.push(deed)
      this.guest!.hear(text)
    })
  }

  close(): void {
    this.kill()
  }

  kill(): void {
    if (this.readyState === 3) return
    this.readyState = 3
    this.server.leave(this)
    if (this.guest) this.hall.close(this.guest)
    this.sim.after(1, () => this.fire('close', {}))
  }

  private down(text: string): void {
    if (this.readyState !== 1) return
    const message = JSON.parse(text)
    // Свой же клиент никогда не должен выглядеть хулиганом.
    if (message.t === 'bye' && message.why === 'rude') throw new Error(`сервер принял движок за хулигана после ${this.lastWords}, зерно ${this.sim.seed}, время ${this.sim.now}`)
    this.downAt = Math.max(this.downAt, this.sim.now + this.travel(this.sim.now))
    if (!this.server.knowsSnow) delete message.snow
    this.sim.after(this.downAt - this.sim.now, () => this.fire('message', { data: JSON.stringify(message) }))
  }

  /** Время в пути. Попало в обрыв - ждёт его конца и повторной отправки. */
  private travel(from: number): number {
    const { rtt, jitter, spike, outages } = this.road
    const outage = outages.find(([start, end]) => from >= start && from < end)
    const wait = outage ? outage[1] - from + this.sim.between(100, Math.min(3000, 200 + (outage[1] - outage[0]))) : 0
    const extra = -Math.log(1 - this.sim.random()) * jitter + (this.sim.random() < 0.01 ? this.sim.random() * spike : 0)
    return rtt / 2 + extra + wait
  }

  private fire(type: string, event: unknown): void {
    this.machine.awake(() => {
      if (type === 'message' && this.readyState !== 1) return
      for (const listener of this.listeners.get(type) ?? []) listener(event)
    })
  }
}
