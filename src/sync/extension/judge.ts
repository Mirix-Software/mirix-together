// Кто тронул плеер, человек или сайт, и чего человек хотел. Чистые функции, вся догадка движка здесь.
import type { Hand } from './hands'
import type { Change } from './reins'

/** Быстрее человек на чужое действие не отвечает, значит нажатие задумано раньше. */
const REACTION_MS = 350
/** Новую серию запускаем сами, а человек уже тянется к кнопке пуска. Передумать на ходу он успевает позже. */
const FIRST_START_MS = 800
/** Плеер столько никто не трогал. Значит, следующее действие без видимого нажатия сделал человек. */
const CALM_MS = 1200
/** Без видимого нажатия перемоткой человека считаем только прыжок дальше этого, секунды. */
const FAR_SEEK = 3
/** На нажатие плеер отвечает перемоткой быстрее этого. */
const AT_ONCE_MS = 100

export interface ToggleFacts {
  /** Как стало. */
  paused: boolean
  /** Недавнее нажатие на странице. */
  hand: Hand | null
  now: number
  /** Сколько плеер был спокоен. */
  calmMs: number
  ready: boolean
  /** Идёт реклама, серия кончилась или видео убрали со страницы. */
  over: boolean
  /** Кадры этой серии уже шли. */
  moved: boolean
  /** Последние перемены по воле движка, от старых к новым. */
  changes: Change[]
  /** Комната сейчас играет. */
  roomPlays: boolean
  /** Видео стояло, потому что грузилось или кого-то ждало, а человек думал, что оно идёт. */
  seemedMoving: boolean
}

/** same - нажатие ничего не меняет для комнаты. */
export function judgeToggle(facts: ToggleFacts): 'site' | 'same' | 'play' | 'pause' {
  const { paused, hand, now } = facts
  const wish = paused ? 'pause' : 'play'
  if (facts.over) return 'site'
  if (hand?.sought) {
    // Перемотка руками оставляет плеер таким, каким он был. Остальное после неё сделал сайт, и встаёт он тоже сам.
    if (paused || hand.pausedBefore) return 'site'
    return facts.roomPlays ? 'same' : 'play'
  }
  if (!hand && !(facts.calmMs >= CALM_MS && facts.ready)) return 'site'

  // Нажал раньше, чем успел увидеть перемену. Значит, отвечал на то, что было до неё. Нажать он мог и до самой
  // перемены, живой Kodik после щелчка четверть секунды ждёт, не двойной ли он, и только потом встаёт или идёт.
  const pressedAt = hand?.at ?? now
  const unseen = facts.changes.find(change => pressedAt - change.at < (change.first ? FIRST_START_MS : REACTION_MS))
  if (unseen) return unseen.wasMoving ? 'pause' : 'play'
  // Кадров ещё не было. Нажал на пуск, а видео за миг до этого пошло само.
  if (paused && !facts.moved) return 'play'
  return facts.seemedMoving ? 'pause' : wish
}

export interface SeekFacts {
  hand: Hand | null
  now: number
  calmMs: number
  ad: boolean
  /** До этого видео стояло и ждало данных. */
  loading: boolean
  /** Насколько секунда ушла от той, где должна была быть. */
  distance: number
}

/** gap - сайт перешагнул щель в скачанном. hls.js делает так, когда данные начались чуть дальше, чем он просил. */
export function judgeSeek({ hand, now, calmMs, ad, loading, distance }: SeekFacts): 'human' | 'gap' | 'site' {
  if (ad) return 'site'
  const atOnce = hand !== null && (hand.down || now - hand.at < AT_ONCE_MS)
  if (loading && !atOnce && distance > 0 && distance < FAR_SEEK) return 'gap'
  return hand !== null || (calmMs >= CALM_MS && Math.abs(distance) >= FAR_SEEK) ? 'human' : 'site'
}
