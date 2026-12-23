// Плеер показал ошибку. Он должен ожить сам, а общий выбор остаться прежним.
import { lengthOf } from '../world/doc'
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { ANIME, check, jerks, on, onAnime, watch, YUMMY, type Scenario } from './common'

/** Столько пусков Kodik подряд кончаются ошибкой. */
const fails = (count: number) => (): boolean => count-- > 0

/** Сколько раз движок начинал плеер заново. */
const restarts = (tab: Tab): number => tab.browser.journal().filter(entry => entry.what === 'restart').length

const players = (tab: Tab, from: number): string[] => tab.animego.frameChanges.filter(change => change.at >= from).map(change => change.player)

export const failing: Scenario[] = [
  {
    name: 'Kodik не отдал видео одному из двоих',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 5000, worst: 10_000 }, 'перезапусков': { worst: 1 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const unlucky = stage.sim.pick(stage.tabs)
      const start = stage.sim.now
      unlucky.taste.flaky = fails(1)
      // Каждый третий раз фрейм перезагружается долго.
      if (seed % 3 === 0) unlucky.taste.reload = () => stage.sim.between(2000, 5000)
      stage.a.site!.pick('episode', '2')
      const took = await stage.need(() => on(stage, '2'), 'серия не пошла')
      check(stage.tabs.every(tab => !players(tab, start).includes('aniboom')), 'сменился плеер', stage)
      return { 'обе идут, мс': took, 'перезапусков': restarts(unlucky) }
    },
  },
  {
    name: 'Kodik у второго так и не ожил, а в следующей серии ожил',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 15_000, worst: 20_000 }, 'следующая вместе, мс': { worst: 6000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.b.taste.flaky = () => true
      stage.a.site!.pick('episode', '2')
      const took = await stage.need(() => on(stage, '2'), 'второй остался без плеера', 40_000)
      await stage.wait(5000)
      check(on(stage, '2') && stage.a.site!.player === 'kodik' && stage.b.site!.player === 'aniboom', 'плееры не те', stage)
      stage.b.taste.flaky = () => false
      stage.b.site!.pick('episode', '3')
      const next = await stage.need(() => on(stage, '3') && stage.b.site!.player === 'kodik', 'общий плеер не вернулся')
      check(stage.a.site!.player === 'kodik', 'общий плеер сменился', stage)
      return { 'обе идут, мс': took, 'следующая вместе, мс': next }
    },
  },
  {
    name: 'человек сам ушёл с плеера, который показал ошибку',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 6000 }, 'следующая вместе, мс': { worst: 6000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      b.taste.flaky = () => true
      a.site!.pick('episode', '2')
      await stage.need(() => b.animego.frame?.look().failed === true, 'плеер не сломался')
      await stage.wait(sim.between(200, 5000))
      b.site!.pick('player', 'aniboom')
      const took = await stage.need(() => on(stage, '2'), 'серия не пошла')
      await stage.wait(5000)
      check(on(stage, '2') && a.site!.player === 'kodik' && b.site!.player === 'aniboom', 'плееры не те', stage)
      b.taste.flaky = () => false
      a.site!.pick('episode', '3')
      const next = await stage.need(() => on(stage, '3') && b.site!.player === 'kodik', 'общий плеер не вернулся')
      return { 'обе идут, мс': took, 'следующая вместе, мс': next }
    },
  },
  {
    name: 'ушёл с Kodik из-за ошибки, а в другой озвучке кроме него ничего нет',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 6000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { broken: ['aniboom'], marksBroken: true } }])
      const { a, b } = stage
      b.taste.flaky = fails(1)
      a.site!.pick('episode', '2')
      await stage.need(() => b.animego.frame?.look().failed === true, 'плеер не сломался')
      b.site!.pick('player', 'sibnet')
      await stage.need(() => on(stage, '2'), 'серия не пошла')
      // Через раз общим становится плеер, которого в другой озвучке нет ни у кого.
      if (seed % 2) a.site!.pick('player', 'sibnet')
      await stage.wait(3000)
      // Sibnet в ней нет, а AniBoom у второго сайт пометил ошибкой.
      a.site!.pick('dub', 'dream')
      await stage.wait(500)
      const took = await stage.need(() => on(stage, '2') && b.site!.player === 'kodik', 'второй остался без плеера')
      check(stage.tabs.every(tab => tab.site!.dub === 'dream'), 'озвучки разные', stage)
      return { 'обе идут, мс': took + 500 }
    },
  },
  {
    name: 'у второго из-за сети замолчали все плееры, снова пробуем общий',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 75_000 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      // Общий не первый в списке сайта.
      a.site!.pick('player', 'aniboom')
      await stage.wait(500)
      await stage.need(() => stage.together() && b.site!.player === 'aniboom', 'не перешли на AniBoom')
      const start = sim.now
      Object.assign(b.taste, { broken: ['kodik', 'aniboom', 'sibnet'], marksBroken: false })
      a.site!.pick('episode', '2')
      await stage.need(() => a.site!.videoOf === '2' && a.plays() && a.second > 1, 'первый не пошёл')
      const moved = sim.now
      await stage.need(() => players(b, start).length === 3, 'третий плеер не попробовали', 60_000)
      await stage.wait(sim.between(1000, 15_000))
      b.taste.broken = []
      await stage.need(() => on(stage, '2'), 'второй остался без плеера', 40_000)
      const took = sim.now - start
      await stage.wait(5000)
      check(on(stage, '2') && stage.tabs.every(tab => tab.site!.player === 'aniboom'), 'плеер не общий', stage)
      return { 'обе идут, мс': took, 'первого дёрнуло': jerks(a, moved) }
    },
  },
  {
    name: 'YummyAnime, кроме сломанного Kodik плееров нет, ожил с седьмого раза',
    seeds: 40,
    limits: { 'обе идут, мс': { worst: 50_000 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await watch(seed, YUMMY)
      const { a, b } = stage
      b.taste.flaky = fails(6)
      a.site!.pick('episode', '2')
      const start = stage.sim.now
      await stage.need(() => a.site!.videoOf === '2' && a.plays() && a.second > 1, 'первый не пошёл')
      const moved = stage.sim.now
      await stage.need(() => b.view.need?.what === 'no-player', 'второму не сказали, что плеер не работает')
      await stage.need(() => on(stage, '2'), 'плеер не ожил', 60_000)
      check(b.view.need === null, 'второго всё ещё просят сменить плеер', stage)
      return { 'обе идут, мс': stage.sim.now - start, 'первого дёрнуло': jerks(a, moved) }
    },
  },
  {
    name: 'YummyAnime, Kodik сам перешёл на следующую серию и не смог',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 7000 } },
    async run(seed) {
      const stage = await watch(seed, YUMMY, undefined, lengthOf('1') - 12)
      const unlucky = stage.sim.pick(stage.tabs)
      unlucky.taste.flaky = fails(1)
      await stage.need(() => stage.a.site!.episode === '2', 'серия не кончилась')
      // Фрейм перезагрузится на прошлой серии, она у него в адресе.
      const took = await stage.need(() => on(stage, '2'), 'вторая не пошла')
      await stage.wait(5000)
      check(on(stage, '2'), 'разошлись', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'вошёл в комнату, когда Kodik у него уже показал ошибку',
    seeds: 40,
    limits: { 'обе идут, мс': { worst: 5000 } },
    async run(seed) {
      const stage = new Stage(seed)
      const { a, b } = stage
      for (const tab of stage.tabs) {
        tab.open(ANIME)
        tab.activated = true
      }
      b.taste.flaky = fails(1)
      await stage.wait(1500)
      a.click()
      b.click()
      await stage.need(() => a.plays() && b.animego.frame!.look().failed === true, 'первый не смотрит')
      void a.site!.panel.create(a.name)
      await stage.need(() => a.view.code !== null, 'комната не создалась')
      await stage.wait(3000)
      void b.site!.panel.join(a.view.code!, b.name)
      const took = await stage.need(() => stage.together(), 'плеер не ожил')
      check(b.site!.player === 'kodik', 'сменился плеер', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'Kodik сломался посреди серии',
    seeds: 60,
    limits: { 'второй вернулся, мс': { worst: 6000 }, 'первого дёрнуло': { worst: 0 }, 'перезапусков': { worst: 1 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 700)
      const start = stage.sim.now
      stage.b.animego.frame!.fail()
      await stage.wait(500)
      const took = await stage.need(() => stage.together(), 'второй не вернулся')
      await stage.wait(3000)
      check(stage.together() && stage.tabs.every(tab => tab.site!.player === 'kodik'), 'разошлись', stage)
      return { 'второй вернулся, мс': took + 500, 'первого дёрнуло': jerks(stage.a, start), 'перезапусков': restarts(stage.b) }
    },
  },
  {
    name: 'Kodik сломался, потому что пропала сеть',
    seeds: 40,
    limits: { 'вместе после обрыва, мс': { worst: 14_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { b, sim } = stage
      const start = sim.now
      const outage = sim.between(3000, 20_000)
      b.road.outages.push([start, start + outage])
      b.animego.frame!.fail()
      await stage.wait(outage)
      const took = await stage.need(() => stage.together(), 'второй не вернулся', 40_000)
      check(!players(b, start).includes('aniboom'), 'сменился плеер', stage)
      return { 'вместе после обрыва, мс': took }
    },
  },
  {
    name: 'Kodik у второго каждый раз играет пару секунд и ломается',
    seeds: 40,
    limits: { 'перезапусков': { worst: 4 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      const start = sim.now
      let playing = 0
      const spoil = (): void => {
        const { frame, player } = b.animego
        playing = b.plays() && player === 'kodik' ? playing + 50 : 0
        if (playing > 2000) frame!.fail()
        sim.after(50, spoil)
      }
      spoil()
      await stage.need(() => stage.together() && b.site!.player === 'aniboom', 'второй остался без плеера', 60_000)
      await stage.wait(10_000)
      check(stage.together() && a.site!.player === 'kodik', 'разошлись', stage)
      return { 'перезапусков': restarts(b), 'первого дёрнуло': jerks(a, start) }
    },
  },
]
