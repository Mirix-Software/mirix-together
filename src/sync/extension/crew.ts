// Наши скрипты во всех окнах вкладки. Склеивает их меню и понимает, в каком окне плеер общей серии.
import type { Film, Item, Part, Selection } from '../shared/protocol'
import { PARTS, sameChoice, type Local } from './choice'
import type { PlayerReport, ToContent } from './inner'
import type { Host, PortLike } from './platform'
import type { MenuLook } from './site'

/** Новое видео в том же окне бывает раньше, чем новый номер серии в меню. Столько ждём, не сменится ли он. */
const MENU_LAG_MS = 1200
/** Во столько раз плееры могут различаться размером и всё равно считаться похожими. */
const SIMILAR = 1.5
/** Меню опоздало сильнее. Видео моложе этого относим к новой серии задним числом. */
const YOUNG_MS = 3000

export interface Script {
  readonly id: number
  readonly port: PortLike
  /** Скрипт верхнего окна. */
  top: boolean
  /** Когда он появился. */
  readonly since: number
  /** Фильм на его странице. undefined, пока не сказал, null - фильма нет. */
  film: Film | null | undefined
  /** Обещал рассказать о меню. */
  hasMenu: boolean
  menu: MenuLook | null
  report: PlayerReport | null
  /** Когда пришли эти показания. */
  heardAt: number
  /** Последнее нажатие, которое отсюда пришло. */
  seen: number
  /** Когда человек последний раз трогал этот плеер. */
  usedAt: number
  /** К какому выбору относится видео этого окна. null - ещё не поняли. */
  of: Selection | null
  /** К какому относилось видео прошлой серии. */
  before: Selection | null
  /** Когда появилось нынешнее видео и когда загрузилось. null - ещё не загрузилось. */
  bornAt: number
  loadedAt: number | null
  /** Когда в этом окне нажали пуск на заставке. */
  startedAt: number | null
  lastOrder: string
}

export class Crew {
  private readonly scripts = new Map<number, Script>()
  /** На какой странице последний раз нашёлся тот, кто знает эту часть меню точно. */
  private readonly sure = new Map<Part, Script | undefined>()

  constructor(private readonly host: Host) {}

  add(id: number, port: PortLike): Script {
    const script: Script = {
      id, port, top: false, since: this.host.steady(), film: undefined, hasMenu: false, menu: null, report: null, heardAt: 0,
      seen: 0, usedAt: -Infinity, of: null, before: null, bornAt: this.host.steady(), loadedAt: null, startedAt: null, lastOrder: '',
    }
    this.scripts.set(id, script)
    return script
  }

  remove(script: Script): void {
    this.scripts.delete(script.id)
  }

  get all(): Script[] {
    return [...this.scripts.values()]
  }

  /** Скрипт верхнего окна. При переходе новый приходит раньше, чем уходит старый, верим новому. */
  get top(): Script | undefined {
    return this.all.findLast(script => script.top)
  }

  tell(script: Script, message: ToContent): void {
    try {
      script.port.postMessage(message)
    } catch {
      // Окно закрылось, весть об этом ещё в пути.
    }
  }

  // Меню

  /** Окно рассказало о меню. */
  hearMenu(script: Script, look: MenuLook): void {
    const before = script.menu?.player?.chosen
    const player = look.player?.chosen
    script.menu = look
    // Плеер другой. Фрейм прежнего исчезнет не сразу, но его списки к новому уже не относятся.
    if (before && player && before.key !== player.key) for (const one of this.all) if (one !== script) one.menu = null
    for (const part of PARTS) {
      if (!look[part] || look[part].guess || this.sure.get(part) === this.top) continue
      this.sure.set(part, this.top)
      // До сих пор о ней только гадали. Чьи это видео, решаем заново.
      if (this.tellers().some(other => other.menu![part]?.guess)) for (const one of this.all) one.of = null
    }
  }

  /** Человек нажал на пункт, и сайт уже переключается, новое меню придёт следом. До него ничего не нажимаем. */
  switching(script: Script, part: Part, item: Item): void {
    const menu = script.menu?.[part]
    if (menu) this.hearMenu(script, { ...script.menu!, settled: false, [part]: { ...menu, chosen: item } })
  }

  /** Меню этой вкладки, собранное из всех окон. */
  menu(): Local {
    const part = (name: Part) => this.ownerOf(name)?.menu![name] ?? null
    const parts = { episode: part('episode'), dub: part('dub'), player: part('player') }
    const { episode, dub, player } = parts
    const { top } = this
    return {
      parts,
      chosen: { episode: episode?.chosen ?? null, dub: dub?.chosen ?? null, player: player?.chosen ?? null },
      // Пока верхнее окно молчит, мы не знаем о меню главного.
      settled: top !== undefined && (!top.hasMenu || top.menu !== null) && this.tellers().every(script => script.menu!.settled),
    }
  }

  /** Кто знает эту часть меню лучше всех и умеет её нажимать. */
  ownerOf(part: Part): Script | undefined {
    const known = this.tellers().filter(script => script.menu![part])
    const best = known.find(script => !script.menu![part]!.guess)
    // Тот, кто знал точно, перезагружается. Догадка вместо него не годится.
    return best ?? (this.sure.get(part) === this.top ? undefined : known[0])
  }

  /** Кто рассказывает о меню. Сначала верхнее окно, дальше новые. Прошлая страница прощается не сразу, ей уже не верим. */
  private tellers(): Script[] {
    const { top } = this
    const known = this.all.filter(script => script.menu && (!script.top || script === top))
    return known.reverse().sort((a, b) => Number(b.top) - Number(a.top))
  }

  // Плееры

  /** Плеер рассказал о себе. */
  hearPlayer(script: Script, report: PlayerReport): void {
    const now = this.host.steady()
    const isNew = script.report !== null && script.report.video !== report.video
    // Прошлое видео могло так и не загрузиться. Тогда плеер просто готовил место, серия та же.
    if (isNew && script.loadedAt !== null) {
      // А если оно само пришло на смену и загрузилось только что, плеер меняет серию в два приёма. Прошлая всё та же.
      const secondStep = script.before !== null && now - script.loadedAt < MENU_LAG_MS
      if (!secondStep) script.before = script.of ?? script.before
      script.of = null
    }
    if (isNew) {
      script.bornAt = now
      script.loadedAt = null
    }
    if (report.duration !== null) script.loadedAt ??= now
    script.report = report
    script.heardAt = now
    if (report.started) script.startedAt ??= now
  }

  /** Решает, к какому выбору относятся видео, про которые мы этого ещё не знаем. */
  identify(): void {
    const local = this.menu()
    if (!local.settled) return
    for (const script of this.all) {
      if (!script.report) continue
      // Видео в этом окне нет и не будет, поэтому прошлой серией оно быть не может.
      if (script.report.failed) script.of = local.chosen
      if (script.of) continue
      const sameEpisode = script.before?.episode && script.before.episode.key === local.chosen.episode?.key
      if (sameEpisode && this.host.steady() - script.bornAt < MENU_LAG_MS) continue
      script.of = local.chosen
    }
  }

  /** Серия в меню этого окна сменилась. Видео рядом с ней могло появиться чуть раньше. */
  episodeMoved(script: Script): void {
    if (this.host.steady() - script.bornAt < MENU_LAG_MS) script.of = null
  }

  /** Серию сменил сам плеер в одном из окон, а меню об этом сказало только теперь. */
  episodeMovedByPlayer(): void {
    for (const script of this.all) if (this.host.steady() - script.bornAt < YOUNG_MS) script.of = null
  }

  /** Сайт сменил выбор, а плеер оставил прежний. Если он один, это и есть плеер нынешней серии. */
  adopt(): void {
    const players = this.all.filter(script => script.report)
    if (players.length === 1) players[0]!.of = this.menu().chosen
  }

  /** Окно с плеером общей серии. */
  playerOf(target: Selection): Script | null {
    return mainOf(this.all.filter(script => script.report && script.of && sameChoice(script.of, target)))
  }

  /** Окно, где что-то играет или может заиграть, какой бы ни была серия. */
  anyPlayer(): Script | null {
    return mainOf(this.all.filter(script => script.report))
  }
}

/** Какой из плееров человек смотрит. Тот, что он трогал сам, иначе самый большой, а из похожих верхний на странице. */
function mainOf(players: Script[]): Script | null {
  const used = players.filter(({ usedAt }) => usedAt > -Infinity).sort((a, b) => b.usedAt - a.usedAt)
  if (used[0]) return used[0]
  const place = ({ report }: Script) => report!.place
  const biggest = Math.max(...players.map(player => place(player).area))
  const big = players.filter(player => place(player).area * SIMILAR >= biggest)
  return big.sort((a, b) => compareOrder(place(a).order, place(b).order))[0] ?? null
}

function compareOrder(a: number[], b: number[]): number {
  const differs = a.findIndex((index, depth) => index !== b[depth])
  return differs < 0 ? a.length - b.length : (a[differs] ?? 0) - (b[differs] ?? -1)
}
