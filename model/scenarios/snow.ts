// Снежки. Долетают до того, в кого бросили, и ни видео, ни комнату не трогают.
import type { Answer } from '../../src/sync/extension/panel'
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { ANIME, check, jerks, onAnime, type Scenario } from './common'

/** Панель человека показывает снежки. Возвращает, кто в него попал. */
function catches(tab: Tab): string[] {
  const hits: string[] = []
  tab.site!.panel.onSnowball(from => hits.push(from))
  tab.site!.panel.showSnowballs(true)
  return hits
}

const seen = (by: Tab, whom: Tab) => by.view.people.find(person => person.name === whom.name)!
const canHit = (by: Tab, whom: Tab): boolean => seen(by, whom).snow

/** Бросок. Ответ придёт, когда пойдёт время. */
function toss(by: Tab, whom: Tab): Answer[] {
  const answers: Answer[] = []
  void by.site!.panel.throwSnowball(seen(by, whom).id).then(answer => answers.push(answer))
  return answers
}

async function hit(stage: Stage, by: Tab, whom: Tab, hits: string[]): Promise<number> {
  const before = hits.length
  const answers = toss(by, whom)
  const took = await stage.need(() => hits.length > before, 'снежок не долетел', 5000)
  await stage.need(() => answers.length > 0, 'на бросок не ответили', 1000)
  check(answers[0]!.ok && hits.at(-1) === by.name, `попал не тот, ${hits}`, stage)
  return took
}

export const snow: Scenario[] = [
  {
    name: 'снежок долетел только до того, в кого бросили',
    seeds: 60,
    limits: { 'летел, мс': { usual: 60, worst: 120 }, 'видео дёрнулось': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, {}, {}])
      const [a, b, c] = stage.tabs as [Tab, Tab, Tab]
      check(!canHit(a, b), 'второй снежков не ждёт, а бросить в него можно', stage)
      const hits = stage.tabs.map(catches)
      await stage.need(() => canHit(a, b) && canHit(b, a), 'бросить не в кого')
      check(!canHit(a, a), 'человек может бросить в себя', stage)
      const start = stage.sim.now
      const took = await hit(stage, a, b, hits[1]!)
      await stage.wait(2000)
      check(hits[0]!.length + hits[2]!.length === 0 && hits[1]!.length === 1, 'снежок увидел кто-то ещё', stage)
      return { 'летел, мс': took, 'видео дёрнулось': jerks(a, start) + jerks(b, start) + jerks(c, start) }
    },
  },
  {
    name: 'снежки бросают без остановки',
    seeds: 20,
    limits: { 'долетело за девять секунд': { usual: 6, worst: 7 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b } = stage
      const hits = catches(b)
      await stage.need(() => canHit(a, b), 'бросить не в кого')
      for (let i = 0; i < 90; i++) {
        toss(a, b)
        await stage.wait(100)
      }
      check(stage.together() && hits.length >= 5, 'комната это заметила', stage)
      return { 'долетело за девять секунд': hits.length }
    },
  },
  {
    name: 'снежки помнят после перезапуска worker, сервера и страницы',
    seeds: 60,
    limits: { 'снова можно бросить через, мс': { worst: 15_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b } = stage
      const hits = catches(b)
      await stage.need(() => canHit(a, b), 'бросить не в кого')
      if (seed % 3 === 0) b.browser.stopWorker()
      else if (seed % 3 === 1) stage.server.restart()
      else {
        b.reload()
        await stage.need(() => b.site !== null, 'страница не открылась')
        b.site!.panel.onSnowball(from => hits.push(from))
        b.site!.panel.showSnowballs(true)
      }
      await stage.wait(3000)
      const took = await stage.need(() => a.view.link === 'online' && b.view.link === 'online' && canHit(a, b), 'во второго больше не бросить')
      await hit(stage, a, b, hits)
      return { 'снова можно бросить через, мс': took + 3000 }
    },
  },
  {
    name: 'снежки выключили, бросить нельзя, включили обратно, снова можно',
    seeds: 40,
    limits: { 'узнали через, мс': { usual: 60, worst: 120 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b } = stage
      const hits = catches(b)
      await stage.need(() => canHit(a, b), 'бросить не в кого')
      const { panel } = b.site!
      // Передумал на ходу, верно последнее.
      if (seed % 2) for (const on of [false, true]) panel.showSnowballs(on)
      panel.showSnowballs(false)
      const took = await stage.need(() => !canHit(a, b), 'об этом не узнали')
      await stage.wait(500)
      check(!canHit(a, b), 'об этом забыли', stage)
      const answers = toss(a, b)
      await stage.wait(500)
      check(answers[0]?.ok === false && hits.length === 0, 'снежок всё равно долетел', stage)
      panel.showSnowballs(true)
      await stage.need(() => canHit(a, b), 'снова бросить нельзя')
      await hit(stage, a, b, hits)
      return { 'узнали через, мс': took }
    },
  },
  {
    name: 'снежки включены ещё до входа в комнату',
    seeds: 20,
    limits: { 'летел, мс': { worst: 120 } },
    async run(seed) {
      const stage = new Stage(seed)
      const { a, b } = stage
      for (const tab of stage.tabs) tab.open(ANIME)
      await stage.wait(1000)
      const hits = catches(b)
      // Вне комнаты worker успевает уснуть и всё забыть.
      if (seed % 2) await stage.wait(40_000)
      await stage.enter()
      await stage.need(() => canHit(a, b), 'бросить не в кого')
      return { 'летел, мс': await hit(stage, a, b, hits) }
    },
  },
  {
    name: 'снежки и старый сервер',
    seeds: 10,
    limits: { 'секунд разницы': { worst: 0.15 } },
    async run(seed) {
      const stage = new Stage(seed)
      stage.server.knowsSnow = false
      await stage.watching(ANIME)
      const { a, b } = stage
      stage.tabs.forEach(catches)
      await stage.wait(1000)
      check(!canHit(a, b) && !canHit(b, a), 'снежки обещаны, а сервер их не знает', stage)
      const answers = toss(a, b)
      await stage.wait(3000)
      check(answers[0]?.ok === false && stage.together(), 'старый сервер мешает смотреть', stage)
      return { 'секунд разницы': stage.gap() }
    },
  },
]
