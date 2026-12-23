// Общее для сценариев. Каждый возвращает числа, которые увидел бы человек, или бросает ошибку.
import { Stage, type Guest } from '../world/stage'
import type { Tab } from '../world/tab'

export const ANIME = 'https://animego.test/frieren'
export const YUMMY = 'https://yummy.test/frieren'
export const KINO = 'https://kinopoisk.test/friends/3'
/** Обычный сайт, серия в адресе страницы. */
export const FILMS = 'https://films.test/naruto/2'
/** Незнакомый сайт, списки серий внутри плеера. */
export const SERIAL = 'https://serial.test/frieren'
/** Два плеера с одной серией. */
export const TWO = 'https://two.test/film'

export type Numbers = Record<string, number>

export interface Scenario {
  name: string
  seeds: number
  /** Имя числа -> предел. usual для медианы, worst для худшего случая. */
  limits: Record<string, { usual?: number; worst?: number }>
  run(seed: number): Promise<Numbers>
}

export function check(ok: boolean, problem: string, stage: Stage): void {
  if (!ok) throw new Error(`${problem}. ${stage.describe()}`)
}

/** Сколько раз плеер дёрнулся за отрезок. */
export function jerks(tab: Tab, from: number): number {
  return tab.video!.history.filter(entry => entry.at >= from).length
}

/** Сколько раз плеер вставал. */
export function stops(tab: Tab, from: number): number {
  return tab.video!.history.filter(entry => entry.what === 'pause' && entry.at > from).length
}

export async function watch(seed: number, url: string, guests?: Guest[], at = 60): Promise<Stage> {
  const stage = new Stage(seed, guests)
  await stage.watching(url, at)
  return stage
}

export const onAnime = (seed: number, guests?: Guest[], at = 60): Promise<Stage> => watch(seed, ANIME, guests, at)

/** Смотрит, что у человека в это время секунда ни разу не ушла назад. */
export async function neverBack(stage: Stage, tab: Tab, ms: number, done: () => boolean): Promise<number | null> {
  let last = tab.video?.currentTime ?? 0
  const start = stage.sim.now
  while (stage.sim.now - start < ms) {
    if (done()) return stage.sim.now - start
    await stage.wait(20)
    const now = tab.video?.currentTime ?? last
    check(now > last - 0.35, `${tab.name} отброшен назад с ${last.toFixed(2)} на ${now.toFixed(2)}`, stage)
    last = now
  }
  return null
}

/** Все смотрят эту серию вместе. */
export function on(stage: Stage, episode: string): boolean {
  return stage.together() && stage.tabs.every(tab => tab.site!.videoOf === episode && tab.site!.episode === episode)
}
