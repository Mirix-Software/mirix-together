// Ведёт видео за секундой комнаты. Стоит вместе с ней, едет вместе с ней и догоняет, когда отстал.
import type { RoomState } from '../shared/protocol'
import { positionAt } from '../shared/room'
import type { Why } from './inner'
import type { Pace } from './pace'
import type { Reins } from './reins'

/** На паузе двигаем картинку, только если она стоит дальше этого. */
const STILL_ERROR = 0.05
/** Подстраиваем скорость, когда разошлись дальше первого, и до второго. */
const TRIM_START = 0.03
const TRIM_STOP = 0.006
const TRIM_MAX = 0.05
/** Дальше этого прыгаем. Сразу после загрузки и чужой перемотки точнее, картинка всё равно только что дёрнулась. */
const FAR = 1
const FAR_ROUGH = 0.2
/** Чужую перемотку выполняем точно ещё столько после неё. */
const SOUGHT_MS = 1500
/** Отложенный пуск плеер выполнит сам, а отстать за это время успеет не дальше. */
const POSTPONED_ERROR = 3
/** Прыжок внутри скачанного съедает столько секунд. */
const HOT_LOSS = 0.08
/** Так часто смотрим, не доросло ли скачанное до комнаты. */
const LOOK_MS = 50
/** Данных нет столько, а чуть впереди они уже загрузились. Значит, стоим у щели. */
const GAP_WAIT_MS = 500
/** Впереди лежит кусок с прошлого раза. Он ничего не доказывает, это место может ещё грузиться. */
const OLD_GAP_WAIT_MS = 3000
/** Данных нет столько времени. Это место могло и не загрузиться никогда, просим новое. */
const STUCK_MS = 8000

export class Follower {
  private trimming = false
  /** Когда последний раз прыгнули в нескачанное. */
  private coldAt = -Infinity
  /** Последняя перемотка в комнате, её время на сервере и когда мы о ней узнали. */
  private sought = { stamp: 0, at: -Infinity }
  /** Последняя перемотка комнаты сейчас и та, ради которой у нас грузится место. null - не грузится. */
  private newest = 0
  private loadingFor: number | null = null

  constructor(
    private readonly reins: Reins,
    private readonly pace: Pace,
    private readonly steady: () => number,
    private readonly log: (what: string, why: Why) => void,
  ) {}

  /** now - часы сервера. Возвращает, через сколько мс взглянуть снова, если это раньше обычного. */
  follow(room: RoomState, me: string, now: number): number | null {
    const { reins } = this
    this.crossGap()
    const goal = Math.min(positionAt(room, now), reins.duration)
    const { wait } = room
    this.newest = room.last.seek
    this.loadingFor = reins.isReady ? null : (this.loadingFor ?? this.newest)
    const mayGo = wait === null || wait.for === 'anyone' || wait.who.every(one => one.id === me)

    if (!room.playing || !mayGo) return this.hold(reins.nearest(goal), room.speed, room.playing)
    if (reins.duration - goal < 0.3) return null
    if (wait) return this.goFirst(reins.nearest(goal), room.speed)
    if (room.last.seek !== this.sought.stamp) this.sought = { stamp: room.last.seek, at: this.steady() }
    return this.chase(goal, room.speed)
  }

  /** Стоим у самой щели, а данные начинаются чуть дальше. На ходу hls.js перешагнул бы её сам, на паузе он ждёт вечно. */
  private crossGap(): void {
    const { reins, pace } = this
    const gap = reins.gapAhead()
    if (!gap) return
    const patience = gap.fresh ? GAP_WAIT_MS : Math.max(OLD_GAP_WAIT_MS, pace.coldMs * 2)
    if (pace.waited(this.steady()) > patience) reins.crossGap(gap.end)
  }

  /** Стоять на секунде комнаты. waiting - комната играет, но кого-то ждёт. */
  private hold(goal: number, speed: number, waiting: boolean): null {
    const { reins } = this
    if (!reins.paused) {
      this.log('hold', { goal: round(goal) })
      reins.pause(waiting)
    } else if (!waiting) reins.settle()
    this.trimming = false
    // Человек пустит его сам, и поехать оно должно уже со скоростью комнаты.
    reins.setSpeed(speed)
    const far = Math.abs(reins.position - goal) > STILL_ERROR
    if (far && (!reins.video!.seeking || this.isOutdated()) && !reins.isSeekingTo(goal)) this.seek(goal)
    return null
  }

  /** Комната стоит из-за нас. Готовы - едем, её секунда пойдёт от нашей. */
  private goFirst(goal: number, speed: number): null {
    const { reins } = this
    const ahead = reins.position - goal
    // Уже едем. Новость об этом ещё в пути, назад за остановленной секундой возвращаться нельзя.
    if (!reins.paused && ahead > -0.3 && ahead < 3) return null
    if (Math.abs(ahead) > 0.3) {
      if (!reins.isSeekingTo(goal)) this.seek(goal)
    } else if (reins.paused && reins.isReady) {
      reins.setSpeed(speed)
      reins.play()
    }
    return null
  }

  private chase(goal: number, speed: number): number | null {
    const { reins, pace } = this
    const now = this.steady()
    const error = reins.position - goal
    if (!reins.isReady) {
      const since = Math.max(pace.unreadySince ?? now, reins.touchedAt)
      const stuck = error < -1 && now - since > Math.max(STUCK_MS, pace.coldMs * 2.5)
      if (stuck || (this.isOutdated() && Math.abs(error) > FAR)) this.jump(goal, speed)
      return null
    }
    const untilMeet = (error * 1000) / speed
    if (reins.paused) {
      if (reins.blocked) {
        reins.knock()
        return null
      }
      // Приехали раньше комнаты. Стоим и ждём её, если не быстрее перемотать поближе.
      const tooFar = error > (pace.coldMs * 1.3) / 1000 + 0.7
      if (error > 0.04) return tooFar && this.jump(goal, speed) ? null : untilMeet
      if (error < -0.12) this.jump(goal, speed)
      reins.setSpeed(speed)
      reins.play()
      return LOOK_MS
    }
    // Плеер догоняет место или звук. От перемотки он начнёт догонять заново.
    if (reins.isPostponed && Math.abs(error) < POSTPONED_ERROR) return LOOK_MS
    const rough = pace.isRough(now) || now - this.sought.at < SOUGHT_MS
    if (rough && error > FAR_ROUGH) {
      if (this.isClose(goal, speed) && this.jump(goal, speed)) return null
      if (error < 20) {
        reins.pause(true)
        return untilMeet
      }
    }
    const far = Math.abs(error) > (rough ? FAR_ROUGH : FAR)
    if (far && this.jump(goal, speed)) return null
    this.trim(error, speed)
    return far && pace.isGrowing(now) ? LOOK_MS : null
  }

  /**
   * Прыжок к комнате. Внутри скачанного сразу. Иначе вперёд, туда, где комната будет к концу загрузки,
   * чтобы встретить её там. Прыгнуть туда, где она сейчас, значит опять опоздать.
   */
  private jump(goal: number, speed: number): boolean {
    const { reins, pace } = this
    const now = this.steady()
    if (this.isClose(goal, speed)) {
      const near = goal + HOT_LOSS * speed
      this.log('jump', { from: round(reins.position), to: round(near) })
      this.seek(near)
      return true
    }
    if (!this.isOutdated() && (now - this.coldAt < pace.coldMs + 1500 || pace.isGrowing(now))) return false
    const far = Math.min(goal + ((pace.coldMs * 1.3) / 1000) * speed, reins.duration - 0.2)
    this.coldAt = now
    this.log('meet-ahead', { from: round(reins.position), to: round(far) })
    this.seek(far)
    return true
  }

  /** Комнату перемотали ещё раз. Место, которое у нас грузится, уже никому не нужно. */
  private isOutdated(): boolean {
    return this.loadingFor !== null && this.loadingFor !== this.newest
  }

  /** Комната внутри скачанного, прыгнуть можно сразу. */
  private isClose(goal: number, speed: number): boolean {
    return this.pace.hotIsCheap && this.reins.isHot(goal + HOT_LOSS * speed)
  }

  /** Незаметная подстройка скоростью. */
  private trim(error: number, speed: number): void {
    this.trimming = Math.abs(error) > (this.trimming ? TRIM_STOP : TRIM_START)
    const push = this.trimming ? Math.min(TRIM_MAX, Math.max(-TRIM_MAX, -error / 1.5)) : 0
    this.reins.setSpeed(speed, push)
  }

  private seek(to: number): void {
    this.loadingFor = this.newest
    this.pace.sought(this.steady(), !this.reins.paused && this.reins.isHot(to))
    this.reins.seek(to)
  }
}

export function round(second: number): number {
  return Math.round(second * 1000) / 1000
}
