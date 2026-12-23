// Общий выбор и меню этого человека. Чего нет или что не работает, тихо заменяем только у себя.
import type { Item, Part, Selection } from '../shared/protocol'
import type { MenuItem, MenuPart } from './site'

export const PARTS: readonly Part[] = ['episode', 'dub', 'player']

export interface Local {
  chosen: Selection
  parts: Record<Part, MenuPart | null>
  settled: boolean
}

/** Совпадает всё, что известно обоим. */
export function sameChoice(a: Selection, b: Selection): boolean {
  return PARTS.every(part => !a[part] || !b[part] || a[part].key === b[part].key)
}

/** Есть ли пункт в меню и не пометил ли его ошибкой сам сайт. */
export function canPress(wanted: Item, { items }: MenuPart): boolean {
  return !items || items.some(item => item.key === wanted.key && !item.broken)
}

/** works - показал кадры или рекламу. doubted - человек ушёл с него, не дождавшись. failed - молчал слишком долго. */
type Trust = 'works' | 'doubted' | 'failed'

export interface SavedSubstitutes {
  own: [Part, { wanted: string; use: Item }][]
  players: [string, Trust][]
}

/**
 * Личные замены. Что брать вместо общего, каждый раз решаем заново по нынешнему меню, а помним только
 * выбор самого человека и какие плееры подвели. Поэтому замена исчезает сама, как только общее снова доступно.
 */
export class Substitutes {
  private readonly own: Map<Part, { wanted: string; use: Item }>
  /** Подводит плеер от серии к серии одинаково, поэтому это помним долго. */
  private readonly players: Map<string, Trust>
  /** Пункты, с которых сайт в этой серии ушёл сам, и плеер, который так и не ожил. */
  private readonly refused = new Set<string>()

  constructor(saved?: SavedSubstitutes) {
    this.own = new Map(saved?.own)
    this.players = new Map(saved?.players)
  }

  save(): SavedSubstitutes {
    return { own: [...this.own], players: [...this.players] }
  }

  /** Что должно быть выбрано у этого человека, если в комнате выбрано picked. */
  target(picked: Selection, local: Local): Selection {
    return {
      episode: this.ownFor('episode', picked.episode) ?? picked.episode,
      dub: this.reachable('dub', picked.dub, local),
      player: this.reachable('player', picked.player, local),
    }
  }

  /** Есть ли пункт в меню и работает ли он у этого человека. */
  usable(part: Part, wanted: Item, menu: MenuPart): boolean {
    const item = menu.items?.find(one => one.key === wanted.key)
    return !menu.items || (item !== undefined && !this.isBroken(part, item))
  }

  isBroken(part: Part, item: MenuItem): boolean {
    return item.broken || this.refused.has(`${part} ${item.key}`) || (part === 'player' && this.players.get(item.key) === 'failed')
  }

  // Что мы узнали

  /** Человек выбрал себе замену сам. */
  use(part: Part, wanted: Item, item: Item): void {
    this.own.set(part, { wanted: wanted.key, use: item })
  }

  /** Человек выбрал общее или выбирает за всех. Прошлые обиды на этот пункт забыты. */
  choose(part: Part, item: Item): void {
    this.own.delete(part)
    this.refused.delete(`${part} ${item.key}`)
    if (part === 'player' && this.players.get(item.key) !== 'works') this.players.delete(item.key)
  }

  refuse(part: Part, item: Item): void {
    this.refused.add(`${part} ${item.key}`)
  }

  newEpisode(): void {
    this.refused.clear()
  }

  playerWorks(key: string): void {
    this.players.set(key, 'works')
    this.refused.delete(`player ${key}`)
  }

  playerDoubted(key: string): void {
    if (!this.players.has(key)) this.players.set(key, 'doubted')
  }

  playerFailed(key: string): void {
    this.players.set(key, 'failed')
  }

  private reachable(part: 'dub' | 'player', wanted: Item | null, { parts, settled }: Local): Item | null {
    const menu = parts[part]
    if (!wanted || !menu || !settled) return wanted
    if (this.usable(part, wanted, menu) && !this.avoids(part, wanted, menu.chosen)) return wanted
    const own = this.ownFor(part, wanted)
    if (own && this.usable(part, own, menu)) return own
    // Озвучки нет - остаёмся на той, что поставил сайт. Плеер ищем рабочий.
    return part === 'dub' ? menu.chosen : this.otherPlayer(wanted, menu)
  }

  /** Вернуть человека на сомнительный плеер нельзя, пока у него работает другой. Иначе начнётся перетягивание. */
  private avoids(part: Part, wanted: Item, chosen: Item | null): boolean {
    if (part !== 'player' || !chosen || chosen.key === wanted.key) return false
    return this.players.get(wanted.key) === 'doubted' && this.players.get(chosen.key) === 'works'
  }

  private ownFor(part: Part, wanted: Item | null): Item | null {
    const own = this.own.get(part)
    return own && own.wanted === wanted?.key ? own.use : null
  }

  /**
   * Лучший доступный плеер. Сначала нынешний, потом проверенный, потом первый по порядку сайта. Подвели все - снова
   * пробуем общий, а если его здесь нет, первый. Возможно, дело было в сети.
   */
  private otherPlayer(wanted: Item, menu: MenuPart): Item {
    const items = menu.items ?? []
    const usable = items.filter(item => !this.isBroken('player', item))
    return (
      usable.find(item => item.key === menu.chosen?.key) ??
      usable.find(item => this.players.get(item.key) === 'works') ??
      usable[0] ??
      (canPress(wanted, menu) ? wanted : items.find(item => !item.broken)) ??
      wanted
    )
  }
}
