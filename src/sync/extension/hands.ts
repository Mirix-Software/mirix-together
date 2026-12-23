// Руки человека. Каждое нажатие отвечает только за себя и объясняет одну перемену, а перемотка важнее паузы.
import type { Gesture } from './platform'

/** Дольше нажатия не помним. */
const KEEP_MS = 1000

export interface Hand {
  at: number
  down: boolean
  /** Этим нажатием человек уже перемотал. */
  sought: boolean
  /** Стоял ли плеер до нажатия. */
  pausedBefore: boolean
  /** Этим нажатием уже объяснили пуск или паузу. */
  spent: boolean
}

export class Hands {
  /** Последние нажатия, от старых к новым. */
  private hands: Hand[] = []

  feel(gesture: Gesture, paused: boolean): void {
    const last = this.hands.at(-1)
    if (gesture.kind === 'up') {
      if (last) Object.assign(last, { at: gesture.at, down: false, spent: false })
      return
    }
    this.hands = this.hands.filter(hand => gesture.at - hand.at < KEEP_MS)
    this.hands.push({ at: gesture.at, down: gesture.kind === 'down', sought: false, pausedBefore: paused, spent: false })
  }

  /** Последнее нажатие, если кнопку ещё держат или трогали не раньше within мс назад. */
  recent(now: number, within: number): Hand | null {
    const last = this.hands.at(-1)
    return last && (last.down || now - last.at < within) ? last : null
  }

  /** Самое раннее нажатие после since, на которое плеер ещё ничем не ответил. */
  unanswered(since: number): Hand | null {
    return this.hands.find(hand => hand.at >= since && !hand.spent && !hand.sought) ?? null
  }
}
