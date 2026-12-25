// Сцена для сценариев. Собирает людей в комнату и измеряет то, что увидели бы они сами.
import type { Catalog } from './doc'
import { Sim } from './sim'
import { Tab, type Taste } from './tab'
import { Server, type Road } from './wires'

export const CATALOG: Catalog = Object.fromEntries(
  Array.from({ length: 12 }, (_, i) => [
    String(i + 1),
    { anilibria: ['kodik', 'aniboom', 'sibnet'], studio: ['kodik', 'aniboom'], ...(i % 4 === 3 ? {} : { dream: ['aniboom', 'kodik'] }) },
  ]),
)

export interface Guest {
  road?: Partial<Road>
  taste?: Partial<Taste>
}

export class Stage {
  readonly sim: Sim
  readonly server: Server
  readonly tabs: Tab[]

  constructor(seed: number, guests: Guest[] = [{}, {}], catalog = CATALOG) {
    this.sim = new Sim(seed)
    this.server = new Server(this.sim)
    this.tabs = guests.map((guest, i) => {
      const road: Road = { rtt: 40, jitter: 1, spike: 0, outages: [], ...guest.road }
      // Половина сеансов с Kodik, какой он вживую, половина с плеером, который слушается сразу.
      const live = { clickDelay: 250, startDelay: () => (this.sim.random() < 0.3 ? this.sim.between(120, 700) : this.sim.between(20, 60)) }
      return new Tab(this.sim, `человек ${i + 1}`, this.server, road, catalog, { ...(seed % 2 ? live : {}), ...guest.taste })
    })
  }

  get a(): Tab {
    return this.tabs[0]!
  }

  get b(): Tab {
    return this.tabs[1]!
  }

  wait(ms: number): Promise<void> {
    return this.sim.run(ms)
  }

  until(test: () => boolean, limit = 20_000): Promise<number | null> {
    return this.sim.until(test, limit)
  }

  /** Все открыли страницу, первый создал комнату, остальные вошли. */
  async gather(url: string): Promise<void> {
    for (const tab of this.tabs) tab.open(url)
    await this.wait(1500)
    await this.enter()
  }

  /** Первый создал комнату, остальные вошли. */
  async enter(): Promise<void> {
    // Кнопки панели тоже на странице, так что разрешение на звук после входа есть у всех.
    for (const tab of this.tabs) tab.activated = true
    void this.a.site!.panel.create(this.a.name)
    await this.need(() => this.a.view.link === 'online' && this.a.view.code !== null, 'комната не создалась')
    for (const tab of this.tabs.slice(1)) void tab.site!.panel.join(this.a.view.code!, tab.name)
    await this.need(() => this.tabs.every(tab => tab.view.link === 'online'), 'не все вошли')
    await this.wait(300)
  }

  /** Собрались и уже смотрят. */
  async watching(url: string, from = 60): Promise<void> {
    await this.gather(url)
    if (!this.a.plays()) this.a.click()
    await this.need(() => this.together(), 'не начали смотреть вместе')
    await this.wait(1500)
    this.a.seek(from)
    await this.wait(300)
    await this.need(() => this.together(0.05), 'не сошлись после первой перемотки')
    await this.wait(3000)
  }

  /** Щёлкнуть по плееру и дождаться, пока он послушается. Живой Kodik сначала четверть секунды ждёт второго щелчка. */
  async toggle(tab: Tab): Promise<void> {
    const before = tab.video!.paused
    tab.click()
    await this.need(() => tab.video!.paused !== before, 'щелчок не подействовал', 1000)
  }

  async need(test: () => boolean, problem: string, limit = 25_000): Promise<number> {
    const took = await this.until(test, limit)
    if (took === null) throw new Error(`${problem}. ${this.describe()}`)
    return took
  }

  /** Насколько разошлись картинки. Infinity, если смотрят разное или у кого-то видео нет. */
  gap(): number {
    const videos = this.tabs.map(tab => tab.video)
    if (videos.some(video => !video)) return Infinity
    if (new Set(this.tabs.map(tab => tab.site!.videoOf)).size > 1) return Infinity
    const seconds = this.tabs.map(tab => tab.second)
    return Math.max(...seconds) - Math.min(...seconds)
  }

  together(limit = 0.15): boolean {
    return this.tabs.every(tab => tab.plays()) && this.gap() < limit
  }

  allPaused(limit = 0.12): boolean {
    return this.tabs.every(tab => tab.video?.paused) && this.gap() < limit
  }

  describe(): string {
    return this.tabs
      .map(tab => {
        const site = tab.site
        const video = tab.video
        const state = !video ? 'нет видео' : `${tab.plays() ? 'идёт' : video.paused ? 'стоит' : 'грузится'} ${tab.second.toFixed(2)}`
        return `${tab.name} ${site?.episode}/${site?.dub}/${site?.player} ${state} [${site?.panel.view.state}]`
      })
      .join('; ')
  }

  /** Сколько раз движки приняли такое решение. */
  count(what: string): number {
    return this.tabs.reduce((sum, tab) => sum + tab.browser.journal().filter(entry => entry.what === what).length, 0)
  }

  /** Последние решения движка, когда надо понять неудачу. */
  journal(last = 40): string {
    return this.tabs
      .flatMap(tab =>
        tab.browser.journal().map(entry => ({
          at: (entry.at - tab.machine.now()) + this.sim.now,
          text: `${tab.name} ${entry.who} ${entry.what} ${JSON.stringify(entry.why)}`,
        })),
      )
      .sort((x, y) => x.at - y.at)
      .slice(-last)
      .map(entry => `${(entry.at / 1000).toFixed(3)} ${entry.text}`)
      .join('\n')
  }
}
