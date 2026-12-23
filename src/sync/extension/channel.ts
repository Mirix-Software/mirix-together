// Канал в service worker. Браузер рвёт его, когда усыпляет worker, а новый канал worker будит.
// Поэтому заново его открывают, только если есть что сказать.
import type { FromContent, ToContent } from './inner'
import type { PortLike } from './platform'

export interface ChannelEvents {
  /** Канал новый, собеседник ничего о нас не знает. */
  open(): void
  message(message: ToContent): void
  lost(): void
}

export class Channel {
  private port: PortLike | null = null
  private closed = false

  constructor(
    private readonly open: () => PortLike,
    private readonly on: ChannelEvents,
  ) {}

  get isOpen(): boolean {
    return this.port !== null
  }

  connect(): void {
    if (this.port || this.closed) return
    let port: PortLike
    try {
      port = this.open()
    } catch {
      // Расширение обновили, и этот скрипт осиротел.
      return
    }
    this.port = port
    port.onMessage.addListener(message => {
      if (port === this.port) this.on.message(message)
    })
    port.onDisconnect.addListener(() => {
      if (port === this.port) this.drop()
    })
    this.on.open()
  }

  send(message: FromContent): void {
    this.connect()
    try {
      this.port?.postMessage(message)
    } catch {
      // Канал уже закрыт, а весть об этом ещё не пришла.
      this.drop()
    }
  }

  /** Страница вернулась из памяти браузера, её старый канал мёртв. */
  renew(): void {
    this.port = null
    this.connect()
  }

  close(): void {
    this.closed = true
    this.port?.disconnect()
    this.port = null
  }

  private drop(): void {
    this.port = null
    this.on.lost()
  }
}
