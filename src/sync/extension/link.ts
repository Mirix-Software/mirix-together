// Соединение с сервером. Если ответа на свой вопрос долго нет, рядом открываем второе соединение, а первое
// не бросаем. Кто ответит раньше, тот и остаётся, поэтому задержка связь не рвёт, а обрыв не затягивается.
import type { ClientMessage, ServerMessage } from '../shared/protocol'
import type { Host, SocketLike, Stop } from './platform'

const SILENCE_MS = 1200
const OPEN_LIMIT_MS = 4000
/** Через сколько начинать следующую попытку. Прошлую не ждём, она может висеть до конца обрыва. */
const RETRY_MS = [0, 500, 700, 700, 1000, 1000, 1000, 1500]
/** После двух минут неудач пробуем реже. */
const PATIENT_AFTER = 90
const PATIENT_MS = 5000
const PING_MS = 1000
/** Нажатие проверяет связь сразу, но не чаще этого. */
const PING_GAP_MS = 300

export interface LinkEvents {
  /** Соединение открыто, пора здороваться. */
  open(): void
  message(message: ServerMessage): void
  down(): void
  /** Ответ на вопрос о времени. rtt - сколько шёл круг, server - часы сервера. */
  clock(rtt: number, server: number): void
  /** Свой обычный круг, мс. Уходит в ping, и по нему решаем, долго ли молчит сервер. */
  rtt(): number | null
  /** Комната на паузе, спрашивать можно реже. */
  calm(): boolean
}

export class Link {
  private socket: SocketLike | null = null
  private attempt = 0
  /** Вопросы без ответа. TCP хранит порядок, поэтому ответ на вопрос значит, что дошло и всё до него. */
  private asked: { c: number; at: number }[] = []
  private pingedAt = -Infinity
  private suspected = false
  private stopped = false
  private retry: Stop = () => {}
  private beat: Stop = () => {}

  constructor(
    private readonly host: Host,
    private readonly open: () => SocketLike,
    private readonly on: LinkEvents,
  ) {}

  connect(): void {
    this.retry()
    if (this.stopped) return
    const pause = this.attempt > PATIENT_AFTER ? PATIENT_MS : (RETRY_MS[this.attempt] ?? RETRY_MS.at(-1)!)
    this.attempt++
    this.retry = this.host.after(pause, () => {
      this.try()
      this.connect()
    })
  }

  send(message: ClientMessage): void {
    if (message.t === 'hello' || message.t === 'ping') this.asked.push({ c: message.c, at: this.host.steady() })
    this.socket?.send(JSON.stringify(message))
    if (message.t === 'act' && this.host.steady() - this.pingedAt > PING_GAP_MS) this.ping()
  }

  /** Ответа на старые вопросы ждать незачем, проверь связь прямо сейчас. */
  check(): void {
    if (!this.socket) return
    this.asked = []
    this.ping()
    this.suspect()
  }

  stop(): void {
    this.stopped = true
    this.retry()
    this.beat()
    this.socket?.close()
    this.socket = null
  }

  private try(): void {
    const socket = this.open()
    const expire = this.host.after(OPEN_LIMIT_MS, () => socket.close())
    socket.addEventListener('open', () => {
      expire()
      if (this.stopped || (this.socket && !this.suspected)) return socket.close()
      this.take(socket)
    })
    socket.addEventListener('message', event => {
      if (socket === this.socket) this.hear(JSON.parse(String(event.data)) as ServerMessage)
    })
    socket.addEventListener('close', () => {
      expire()
      this.lost(socket)
    })
  }

  private take(socket: SocketLike): void {
    if (this.socket) {
      const old = this.socket
      // Пока не поздоровались, в новое соединение ничего уйти не должно.
      this.socket = null
      this.on.down()
      old.close()
    }
    this.socket = socket
    this.asked = []
    this.suspected = false
    this.retry()
    this.on.open()
    this.pulse()
  }

  private hear(message: ServerMessage): void {
    if (message.t === 'pong' || message.t === 'welcome') {
      const question = this.asked.find(one => one.c === message.c)
      if (question) {
        this.on.clock(this.host.steady() - question.at, message.s)
        this.asked = this.asked.filter(one => one.at > question.at)
      }
      if (message.t === 'welcome' || (this.suspected && !this.isLate())) this.calm()
    }
    this.on.message(message)
  }

  private suspect(): void {
    this.suspected = true
    this.connect()
  }

  /** Связь есть, лишние попытки не нужны. */
  private calm(): void {
    this.suspected = false
    this.attempt = 0
    this.retry()
  }

  private isLate(): boolean {
    const oldest = this.asked[0]
    return oldest !== undefined && this.host.steady() - oldest.at > SILENCE_MS + 4 * (this.on.rtt() ?? 200)
  }

  private ping(): void {
    this.pingedAt = this.host.steady()
    this.send({ t: 'ping', c: this.host.now(), rtt: this.on.rtt() })
  }

  private pulse(): void {
    this.beat()
    this.beat = this.host.after(250, () => {
      if (this.host.steady() - this.pingedAt >= (this.on.calm() ? 3 * PING_MS : PING_MS)) this.ping()
      if (!this.suspected && this.isLate()) this.suspect()
      this.pulse()
    })
  }

  private lost(socket: SocketLike): void {
    if (socket !== this.socket) return
    this.socket = null
    this.suspected = false
    this.beat()
    this.on.down()
    this.connect()
  }
}
