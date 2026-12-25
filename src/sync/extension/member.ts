// Место этой вкладки в комнате. Держит связь, копит действия и знает, какой комната станет с их учётом.
import {
  LIMITS,
  PROTOCOL,
  type Backup,
  type ByeReason,
  type Deed,
  type Hello,
  type PersonState,
  type RoomState,
  type ServerMessage,
  type StatusMessage,
} from '../shared/protocol'
import { applyDeed, positionAt } from '../shared/room'
import { JumpWatch, ServerClock } from './clock'
import { Link } from './link'
import type { Host, SocketLike, Stop } from './platform'

/** Чаще этого действия не уходят. Иначе зажатый пробел упрётся в предел сервера. */
const GAP_MS = 100

/** Всё, что нужно, чтобы вернуться на своё место. Переживает перезапуск service worker. */
export interface Place {
  /** Как здороваться с сервером. */
  room: { do: 'create' } | { do: 'join' | 'return'; code: string }
  key: string
  name: string
  /** Номер последнего действия. */
  n: number
  /** Действия, которые сервер ещё не подтвердил. */
  pending: { n: number; at: number; deed: Deed }[]
  /** Последняя известная комната. Пригодится, если вместе с worker перезапустили и сервер. */
  backup: Backup | null
}

export interface MemberEvents {
  /** Комната, люди или связь изменились. */
  change(): void
  entered(): void
  out(why: ByeReason): void
  /** Прилетел снежок. from - имя того, кто бросил. */
  hit(from: string): void
}

export class Member {
  online = false
  me = ''
  people = new Map<string, PersonState>()

  private room: RoomState | null = null
  private readonly clock = new ServerClock()
  private readonly jumps = new JumpWatch()
  /** Часы машины прыгнули, новый сдвиг ещё не измерен. */
  private lostClock = false
  private readonly link: Link
  /** Номер последнего действия, отправленного в нынешнее соединение. */
  private sent = 0
  private flushedAt = -Infinity
  private flushing: Stop = () => {}
  /** Покажет ли эта вкладка снежок. */
  private snow = false
  /** Знает ли о снежках сервер. Старый, услышав о них, закроет соединение. */
  private snowKnown = false

  constructor(
    private readonly host: Host,
    open: () => SocketLike,
    readonly place: Place,
    private readonly on: MemberEvents,
  ) {
    this.link = new Link(host, open, {
      open: () => this.greet(),
      message: message => this.hear(message),
      down: () => {
        this.online = false
        on.change()
      },
      clock: (rtt, server) => {
        this.clock.add(rtt, server, host.now())
        if (!this.lostClock) return
        this.lostClock = false
        this.trustedSince = host.steady()
        this.flush()
      },
      rtt: () => this.clock.rtt,
      calm: () => this.room?.playing === false,
    })
    this.link.connect()
  }

  get code(): string | null {
    return this.place.room.do === 'create' ? null : this.place.room.code
  }

  /** Свой круг до сервера. */
  get ping(): number | null {
    return this.online ? this.clock.rtt : null
  }

  /** Часы сервера минус часы машины. null, пока верить им нельзя. */
  get offset(): number | null {
    return this.lostClock ? null : this.clock.offset
  }

  /** Когда в этой вкладке последний раз что-то сделали. Показания старше сервер не учтёт. */
  actedAt = -Infinity
  /** Когда заново сверили часы. Показания, которые пришли раньше, сняты по старым. */
  trustedSince = -Infinity

  serverNow(): number {
    return this.toServer(this.host.now())
  }

  toServer(at: number): number {
    return at + this.clock.offset
  }

  /** Комната с учётом всего, что сделали в этой вкладке, а сервер ещё не подтвердил. */
  view(): RoomState | null {
    // Считаем, будто сервер ответил мгновенно. Иначе снимок менялся бы сам от одного хода времени.
    return this.room && this.place.pending.reduce((room, act) => {
      const at = this.toServer(act.at)
      return applyDeed(room, act.deed, this.me, at, at)
    }, this.room)
  }

  act(deed: Deed, at = this.host.now()): void {
    // Своё же действие того же рода, которое ещё не ушло, теряет смысл.
    const { place } = this
    place.pending = place.pending.filter(old => old.n <= this.sent || kind(old.deed) !== kind(deed))
    place.pending.push({ n: ++place.n, at, deed })
    this.actedAt = at
    this.flush()
  }

  tell(status: StatusMessage): void {
    this.link.send(status)
  }

  /** Без связи сервер узнает новое имя из следующего приветствия. */
  rename(name: string): void {
    this.place.name = name
    this.link.send({ t: 'name', name })
  }

  kick(id: string): void {
    this.link.send({ t: 'kick', id })
  }

  showSnowballs(on: boolean): void {
    this.snow = on
    this.tellSnow()
  }

  throwSnowball(to: string): void {
    if (this.snowKnown) this.link.send({ t: 'snowball', to })
  }

  leave(): void {
    this.link.send({ t: 'leave' })
    this.stop()
  }

  stop(): void {
    this.flushing()
    this.link.stop()
  }

  /** Звать почаще. Часы машины могли перевести, а сама она могла спать. */
  watchClock(): void {
    if (this.jumps.jumped(this.host.now(), this.host.steady())) this.distrustClock()
  }

  /** Пока сдвиг не измерен заново, плееры не ведём. */
  distrustClock(): void {
    this.lostClock = true
    this.actedAt = -Infinity
    this.link.check()
  }

  takeBackup(): Backup | null {
    const room = this.view()
    if (!room?.film) return this.place.backup
    const { film, picked, playing, speed } = room
    return { film, picked, playing, speed, position: positionAt(room, this.serverNow()) }
  }

  private greet(): void {
    const { room, key, name } = this.place
    const ask: Hello['room'] = room.do === 'return' ? { ...room, do: 'return', backup: this.takeBackup() } : (room as Hello['room'])
    this.link.send({ t: 'hello', v: PROTOCOL, name, key, c: this.host.now(), room: ask })
  }

  private hear(message: ServerMessage): void {
    this.watchClock()
    switch (message.t) {
      case 'welcome':
        this.enter(message)
        break
      case 'room':
        this.take(message.room, message.seen)
        break
      case 'people':
        this.people = new Map(message.list.map(one => [one.id, one]))
        break
      case 'pong':
        break
      case 'snowball':
        return this.on.hit(this.room?.people.find(one => one.id === message.from)?.name ?? '')
      case 'bye':
        // Место у нас уже было, а сервер сейчас не принимает. Соединение он закроет, придём снова.
        if (message.why === 'busy' && this.place.room.do === 'return') return
        this.stop()
        return this.on.out(message.why)
    }
    this.on.change()
  }

  private enter({ code, me, room, seen, snow = false }: Extract<ServerMessage, { t: 'welcome' }>): void {
    const { place } = this
    place.room = { do: 'return', code }
    // Старое нажатие сервер не примет, а у нас оно висело бы вечно.
    const now = this.host.now()
    place.pending = place.pending.filter(act => now - act.at < LIMITS.actAgeMs)
    this.me = me
    this.online = true
    this.room = null
    this.sent = 0
    this.flushedAt = -Infinity
    this.take(room, seen)
    this.flush()
    this.snowKnown = snow
    // Что мы говорили до обрыва, сервер помнит.
    if (this.snow !== (room.people.find(one => one.id === me)?.snow ?? false)) this.tellSnow()
    this.on.entered()
  }

  private tellSnow(): void {
    if (this.online && this.snowKnown) this.link.send({ t: 'snow', on: this.snow })
  }

  private take(room: RoomState, seen: number): void {
    this.place.pending = this.place.pending.filter(act => act.n > seen)
    if (!this.room || room.rev > this.room.rev) this.room = room
  }

  private flush(): void {
    this.flushing()
    const waiting = this.place.pending.filter(act => act.n > this.sent)
    if (!this.online || this.lostClock || waiting.length === 0) return
    const early = Math.ceil(this.flushedAt + GAP_MS - this.host.steady())
    if (early > 0) {
      this.flushing = this.host.after(early, () => this.flush())
      return
    }
    this.flushedAt = this.host.steady()
    this.sent = this.place.n
    for (const { n, at, deed } of waiting) this.link.send({ t: 'act', n, at: this.toServer(at), deed })
  }
}

/** Действия одного рода перебивают друг друга. */
function kind(deed: Deed): string {
  if (deed.do === 'pick') return `pick ${deed.part}`
  return deed.do === 'pause' ? 'play' : deed.do
}
