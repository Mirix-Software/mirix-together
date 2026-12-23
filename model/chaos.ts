// Случайные сеансы. Люди минуту делают что попало, потом замирают, и все должны оказаться вместе.
import type { Scenario } from './scenarios/common'
import { Animego, Kinopoisk, Serial } from './world/sites'
import { Stage, type Guest } from './world/stage'
import type { Tab } from './world/tab'
import { SLICE_S, type FakeVideo } from './world/video'

interface Move {
  weight: number
  /** Нужен плеер с видео. Без него человек может только листать меню и перезагружать. */
  needsVideo?: boolean
  /** Можно и со свёрнутой вкладкой. */
  blind?: boolean
  /** Возвращает скорость, которую человек выбрал, если он её менял. */
  run(tab: Tab, stage: Stage): number | void
}

const MEDIA_KEY = 'клавиша на наушниках'

const MOVES: Record<string, Move> = {
  нажал: { weight: 6, run: tab => tab.click() },
  'нажал дважды': {
    weight: 2,
    needsVideo: true,
    run: (tab, stage) => {
      tab.click()
      stage.sim.after(stage.sim.between(80, 280), () => tab.site?.clickPlayer())
    },
  },
  [MEDIA_KEY]: { weight: 2, needsVideo: true, blind: true, run: tab => tab.mediaKey() },
  перемотал: { weight: 5, needsVideo: true, run: (tab, stage) => tab.seek(stage.sim.between(10, 1300)) },
  стрелка: { weight: 5, needsVideo: true, run: (tab, stage) => tab.arrow(stage.sim.pick([-5, 5, 10])) },
  'поменял скорость': {
    weight: 1,
    needsVideo: true,
    run: (tab, stage) => {
      const speed = stage.sim.pick([1, 1, 1.25, 1.5])
      tab.setSpeed(speed)
      return speed
    },
  },
  'держал кнопку, и плеер ускорил': {
    weight: 1,
    needsVideo: true,
    run: (tab, stage) => {
      if (!(tab.site instanceof Animego) || tab.site.player !== 'aniboom') return
      stage.sim.after(stage.sim.pick([350, 600, 1200]), tab.holdVideo())
      return 1
    },
  },
  'выбрал серию': { weight: 2, run: (tab, stage) => tab.site!.pick('episode', String(Math.ceil(stage.sim.random() * 12))) },
  'открыл серию ссылкой': { weight: 1, run: (tab, stage) => void (tab.site instanceof Serial && tab.site.openLink(String(Math.ceil(stage.sim.random() * 12)))) },
  'выбрал озвучку': { weight: 1, run: (tab, stage) => pickFrom(tab, stage, 'dub') },
  'выбрал плеер': { weight: 1, run: (tab, stage) => pickFrom(tab, stage, 'player') },
  'следующая серия внутри плеера': { weight: 0.7, needsVideo: true, run: tab => nextInside(tab) },
  'перезагрузил страницу': { weight: 1, run: tab => tab.reload() },
  'обрыв связи': {
    weight: 1,
    blind: true,
    run: (tab, stage) => void tab.road.outages.push([stage.sim.now, stage.sim.now + stage.sim.between(500, 8000)]),
  },
  'перезапуск worker': { weight: 1, blind: true, run: tab => tab.browser.stopWorker() },
  'перезапуск сервера': { weight: 0.3, blind: true, run: (_, stage) => stage.server.restart() },
  'свернул вкладку': { weight: 0.7, blind: true, run: (tab, stage) => tab.hide(tab.hiddenGap ? 0 : stage.sim.pick([1000, 60_000])) },
  'ноутбук уснул': { weight: 0.5, blind: true, run: (tab, stage) => tab.machine.sleep(stage.sim.between(2000, 25_000)) },
  'перевёл часы': { weight: 0.3, blind: true, run: (tab, stage) => tab.machine.moveClock(stage.sim.pick([-3_600_000, -2000, 400, 60_000])) },
  'сеть просела': {
    weight: 1,
    blind: true,
    run: (tab, stage) => {
      const { net } = tab.taste
      if (net.speed < 5) return
      const good = { ...net }
      Object.assign(net, { delay: () => stage.sim.between(800, 3000), speed: 1.5 })
      stage.sim.after(stage.sim.between(3000, 10_000), () => Object.assign(net, good))
    },
  },
}

function pickFrom(tab: Tab, stage: Stage, part: 'dub' | 'player'): void {
  if (!(tab.site instanceof Animego)) return
  const items = tab.site.look()[part]!.items!.filter(item => !item.broken)
  tab.site.pick(part, stage.sim.pick(items).key)
}

function nextInside(tab: Tab): void {
  const { site } = tab
  if (site instanceof Kinopoisk) return site.creditsOver()
  if (!(site instanceof Animego) || site.player !== 'aniboom' || !site.frame || Number(site.episode) >= 12) return
  site.frame.nextInside(String(Number(site.episode) + 1))
}

export const chaos: Scenario[] = [
  randomSession('случайный сеанс AnimeGO', 'https://animego.test/frieren', 500),
  randomSession('случайный сеанс Кинопоиска', 'https://kinopoisk.test/friends/3', 300),
  randomSession('случайный сеанс YummyAnime', 'https://yummy.test/frieren', 300),
  randomSession('случайный сеанс на сайте, где серия это адрес', 'https://films.test/naruto/2', 300),
  randomSession('случайный сеанс, серия и в адресе, и в плеере', 'https://serial.test/frieren/2', 300),
]

function randomSession(name: string, url: string, seeds: number): Scenario {
  return {
    name,
    seeds,
    limits: { 'сошлись после тишины, с': { worst: 45 }, 'проверенных нажатий': {} },
    async run(seed) {
      const { stage, moves, broken, checked } = await mess(seed, url, 60_000)
      const fail = (what: string) => new Error(`${what}. ${stage.describe()}\n      ${moves.slice(-8).join('\n      ')}`)
      if (broken) throw fail(broken)
      const took = await stage.until(() => agree(stage) === null, 45_000)
      if (took === null) throw fail(agree(stage)!)
      // Сошлись и дальше живут спокойно. Дважды с перерывом, чтобы не поймать случайное совпадение.
      for (let i = 0; i < 2; i++) {
        await stage.wait(10_000)
        const later = agree(stage)
        if (later && !(await stage.until(() => agree(stage) === null, 20_000))) throw fail(`сошлись и снова ${later}`)
      }
      return { 'сошлись после тишины, с': took / 1000, 'проверенных нажатий': checked }
    },
  }
}

/** Одно и то же у всех. Озвучка и плеер могут отличаться, только если общего у человека нет. */
export function agree(stage: Stage): string | null {
  if (stage.tabs.some(tab => !tab.site || tab.machine.isAsleep)) return 'кто-то ещё не вернулся'
  const [first, ...others] = stage.tabs as [Tab, ...Tab[]]
  for (const tab of others) {
    if (tab.site!.episode !== first.site!.episode) return 'серии в меню разные'
    if (tab.site!.dub !== first.site!.dub) return 'озвучки разные'
    if (tab.site!.player !== first.site!.player && !ownPlayer(tab) && !ownPlayer(first)) return 'плееры разные'
  }
  if (stage.tabs.some(tab => tab.site!.videoOf !== tab.site!.episode)) return 'видео не той серии'
  if (stage.tabs.every(tab => tab.video?.ended)) return null
  const paused = stage.tabs.every(tab => !tab.video || tab.video.paused)
  // На паузе после перезагрузки или выбора серии видео ещё не запускали, там заставка.
  const seconds = stage.tabs.filter(tab => tab.video && tab.video.readyState > 0).map(tab => tab.second)
  // У одного в этом месте щель, и его плеер стоит на её конце, у другого всё скачано подряд.
  const limit = seconds.some(second => second % SLICE_S < 0.1) ? LONG_GAP_S + 0.1 : 0.12
  if (paused) return seconds.length < 2 || Math.max(...seconds) - Math.min(...seconds) < limit ? null : 'на паузе разошлись'
  return stage.together() ? null : 'смотрят разное'
}

/** Общий плеер у него не работает, так и не ожил, или человек ушёл с него, не дождавшись кадров. */
function ownPlayer(tab: Tab): boolean {
  const reasons = tab.browser.journal().filter(({ what, why }) => ['own-choice', 'abandoned'].includes(what) || (what === 'revive' && why.count === 4))
  return tab.taste.broken.length > 0 || reasons.length > 0
}

interface Mess {
  stage: Stage
  moves: string[]
  /** Одинокое нажатие, которое не подействовало или отменилось само. */
  broken: string | null
  checked: number
}

/** Щели бывают и такими. */
const LONG_GAP_S = 3
const TOGGLES = ['нажал', MEDIA_KEY]
/** Нажатие проверяем, если столько до и после него никто ничего не делал. */
const ALONE_MS = 1500

async function mess(seed: number, url: string, ms: number): Promise<Mess> {
  const stage = new Stage(seed, randomGuests(seed))
  const { sim } = stage
  const moves: string[] = []
  await stage.gather(url)
  stage.a.click()
  await stage.wait(5000)
  const end = sim.now + ms
  let last = -Infinity
  let checked = 0
  while (sim.now < end) {
    await stage.wait(sim.pick([80, 300, 1500, 4000]) * (0.5 + sim.random()))
    const tab = sim.pick(stage.tabs)
    const [name, move] = chooseMove(stage)
    if (!tab.site || tab.machine.isAsleep || (move.needsVideo && !isWatchable(tab)) || (tab.hiddenGap && !move.blind)) continue
    // Рука занята.
    if (tab.isHolding && !move.blind) continue
    moves.push(`${(sim.now / 1000).toFixed(2)} ${tab.name} ${name}`)
    const alone = sim.now - last > ALONE_MS && isCalm(tab, stage)
    const mustWork = alone && TOGGLES.includes(name) && !(name === MEDIA_KEY && facesGap(tab.video!))
    const { video } = tab
    const { videoOf } = tab.site
    const wasPaused = video?.paused
    last = sim.now
    const wasShown = video?.shown
    const speed = move.run(tab, stage)
    // До первого кадра скорость ставит и сам сайт, человека от него движок ещё не отличает.
    if (alone && speed && wasShown) {
      await stage.wait(2 * ALONE_MS)
      checked++
      last = -Infinity
      const other = stage.tabs.find(one => isReachable(one, stage) && one.video!.playbackRate > 0 && Math.abs(one.video!.playbackRate / speed - 1) > 0.055)
      if (other) return { stage, moves, checked, broken: `${tab.name} выбрал скорость ${speed}, а у ${other.name} ${other.video!.playbackRate}` }
    }
    if (!mustWork) continue

    await stage.wait(ALONE_MS)
    if (tab.video !== video || !video || video.ended || tab.site?.videoOf !== videoOf) continue
    checked++
    last = -Infinity
    if (video.paused === wasPaused) return { stage, moves, checked, broken: `${tab.name} нажал, а плеер ${wasPaused ? 'стоит' : 'играет'} как раньше` }
    const findDeaf = () => stage.tabs.find(other => other !== tab && isReachable(other, stage) && !follows(other, video.paused))
    // Кто-то мог приехать чуть раньше комнаты и ждёт её.
    if (findDeaf()) await stage.wait(700)
    const deaf = findDeaf()
    if (deaf && isReachable(tab, stage) && deaf.site!.videoOf === videoOf) {
      return { stage, moves, checked, broken: `нажатие ${tab.name} не дошло до ${deaf.name}` }
    }
  }
  await stage.wait(1000)
  return { stage, moves, broken: null, checked }
}

function randomGuests(seed: number): Guest[] {
  const dice = new Stage(seed).sim
  return Array.from({ length: dice.pick([2, 2, 2, 3, 4]) }, () => ({
    road: { rtt: dice.pick([20, 40, 40, 120, 300]), jitter: dice.pick([1, 5, 30]), spike: dice.pick([0, 0, 800]) },
    taste: {
      broken: dice.random() < 0.15 ? ['aniboom'] : [],
      marksBroken: dice.random() < 0.5,
      siteSwitches: true,
      ads: dice.random() < 0.2 ? [3000, 5000] : [],
      knowsCredits: dice.random() < 0.5,
      flaky: () => dice.random() < 0.08,
      clickDelay: 250,
      startDelay: () => dice.between(20, 700),
      sliced: true,
      gap: dice.pick([0.6, 0.6, LONG_GAP_S]),
    },
  }))
}

function chooseMove(stage: Stage): [string, Move] {
  const entries = Object.entries(MOVES)
  let left = stage.sim.random() * entries.reduce((sum, [, move]) => sum + move.weight, 0)
  return entries.find(([, move]) => (left -= move.weight) < 0) ?? entries[0]!
}

function isWatchable(tab: Tab): boolean {
  return tab.video !== null && tab.video.readyState > 0 && !tab.site!.showsAd
}

/**
 * Плеер давно спокоен. Нажатие с наушников сразу после чужого действия от причуды сайта не отличить. Только что
 * начавшееся видео и плеер, который стоит впереди и ждёт комнату, тоже особые случаи, см. DESIGN.md.
 */
function isCalm(tab: Tab, stage: Stage): boolean {
  const { video, site } = tab
  // У кого-то связь только что вернулась, и его старые нажатия придут следом за этим.
  if (!video || !stage.tabs.every(one => isReachable(one, stage))) return false
  const rested = stage.sim.now - video.touchedAt > 1300 && video.readyState >= 3 && video.playbackRate > 0 && !video.ended
  const settled = ['together', 'paused'].includes(tab.view.state) && site!.videoOf === site!.episode
  return rested && settled && (video.paused || tab.second > 1) && tab.taste.net.speed >= 5
}

/**
 * Прямо перед видео щель в скачанном. Пуск с наушников упрётся в неё раньше, чем движок решит, чей он, и видео снова
 * встанет. Это известное слабое место, см. DESIGN.md.
 */
function facesGap({ buffered, currentTime }: FakeVideo): boolean {
  for (let i = 1; i < buffered.length; i++) {
    const left = buffered.end(i - 1) - currentTime
    if (left > -0.2 && left < 1) return true
  }
  return false
}

/** Связь есть, и давно. До него должны доходить новости. */
function isReachable(tab: Tab, stage: Stage): boolean {
  if (!tab.site || !isWatchable(tab) || tab.view.state === 'loading' || tab.view.link !== 'online') return false
  const rough = Math.max(tab.machine.isAsleep ? Infinity : tab.machine.wokeAt, ...tab.road.outages.map(([, to]) => to))
  return stage.sim.now - rough > 5000
}

/** Видео без данных ещё ничего не показывает, даже если paused у него false. */
function follows(tab: Tab, paused: boolean): boolean {
  return paused ? !tab.plays() : !tab.video!.paused || tab.video!.ended
}
