// Плохая сеть, обрывы и перезапуски.
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { ANIME, check, jerks, neverBack, onAnime, stops, type Scenario } from './common'

export const network: Scenario[] = [
  {
    name: 'слабая сеть у второго, первый перемотал',
    seeds: 100,
    limits: { 'догнал через, мс': { worst: 20_000 }, 'остановок у первого': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      Object.assign(stage.b.taste.net, { delay: () => stage.sim.between(1500, 4000), speed: 1.6, blur: seed % 2 ? 5 : 0 })
      const start = stage.sim.now
      stage.a.seek(stage.sim.between(500, 900))
      await stage.wait(200)
      const took = await neverBack(stage, stage.a, 40_000, () => stage.together())
      check(took !== null, 'не догнал', stage)
      await stage.wait(3000)
      check(stage.together(), 'догнал и снова отстал', stage)
      return { 'догнал через, мс': took! + 200, 'остановок у первого': stops(stage.a, start) }
    },
  },
  {
    name: 'перемотал тот, у кого слабая сеть',
    seeds: 60,
    limits: { 'потерял, с': { worst: 0.5 }, 'второй ушёл вперёд, с': { worst: 0.3 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      const { a, b } = stage
      Object.assign(a.taste.net, { delay: () => stage.sim.between(2000, 5000), speed: 2 })
      const to = stage.sim.between(500, 900)
      a.seek(to)
      let ahead = 0
      await stage.wait(300)
      while (!a.plays()) {
        await stage.wait(20)
        ahead = Math.max(ahead, b.second - to)
      }
      const from = stage.sim.now
      await stage.wait(1500)
      check(stage.together(), 'не вместе после загрузки', stage)
      return { 'потерял, с': a.second - to - (stage.sim.now - from) / 1000, 'второй ушёл вперёд, с': ahead }
    },
  },
  {
    name: 'две перемотки подряд, у второго каждое место грузится долго',
    seeds: 60,
    limits: { 'после второй вместе через, мс': { usual: 1700, worst: 2100 }, 'перемоток у второго': { worst: 4 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      const { sim, a, b } = stage
      const paused = seed % 4 === 0
      if (paused) {
        a.click()
        await stage.wait(1000)
      }
      b.taste.net.delay = () => sim.between(900, 1300)
      const start = sim.now
      a.seek(sim.between(500, 700))
      await stage.wait(sim.between(300, 700))
      const to = sim.between(800, 1000)
      a.seek(to)
      const ready = () => (paused ? stage.allPaused() && b.video!.readyState >= 3 : stage.together())
      const took = await stage.need(() => ready() && Math.abs(b.second - to) < 5, 'не сошлись')
      return { 'после второй вместе через, мс': took, 'перемоток у второго': b.video!.history.filter(entry => entry.what === 'seek' && entry.at > start).length }
    },
  },
  {
    name: 'серия у второго открывалась долго, и о скачанном браузер врёт',
    seeds: 60,
    limits: { 'вместе через, мс': { worst: 25_000 }, 'перемоток у второго': { usual: 4, worst: 6 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { sim, a, b } = stage
      const { net } = b.taste
      Object.assign(net, { delay: () => sim.between(11_000, 14_000), speed: 1.6, blur: 5 })
      a.site!.pick('episode', '2')
      await stage.need(() => b.site!.videoOf === '2' && b.video !== null && b.video.readyState > 0, 'серия у второго не открылась')
      net.delay = () => sim.between(2000, 3000)
      const start = sim.now
      const took = await stage.need(() => stage.together(), 'не догнал', 40_000)
      return { 'вместе через, мс': took, 'перемоток у второго': b.video!.history.filter(entry => entry.what === 'seek' && entry.at >= start).length }
    },
  },
  {
    name: 'место второго догрузилось чуть позже, чем первого',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 1200 }, 'перемоток у второго': { worst: 2 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      const { sim, a, b } = stage
      a.taste.net.delay = () => sim.between(300, 400)
      b.taste.net.delay = () => sim.between(600, 900)
      const start = sim.now
      const to = sim.between(500, 700)
      a.seek(to)
      const took = await stage.need(() => stage.together() && Math.abs(b.second - to) < 5, 'не сошлись')
      return { 'вместе через, мс': took, 'перемоток у второго': b.video!.history.filter(entry => entry.what === 'seek' && entry.at > start).length }
    },
  },
  {
    name: 'сеть просела у обоих сразу',
    seeds: 60,
    limits: { 'пропустили, с': { worst: 1 }, 'вместе после, мс': { worst: 20_000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const before = stage.a.second
      const start = stage.sim.now
      // Обе картинки встают на перемотке, и никто не должен потерять кусок серии.
      for (const tab of stage.tabs) Object.assign(tab.taste.net, { delay: () => 6000 + stage.sim.random() * 1500, speed: 3 })
      stage.a.seek(before + 200)
      await stage.need(() => stage.tabs.some(tab => tab.plays() && tab.second > before + 195), 'никто не пошёл')
      const moved = stage.sim.now
      await stage.need(() => stage.together(), 'не сошлись')
      const skipped = stage.a.second - (before + 200) - (stage.sim.now - moved) / 1000
      check(moved - start > 5000, 'сеть не просела', stage)
      return { 'пропустили, с': skipped, 'вместе после, мс': stage.sim.now - moved }
    },
  },
  {
    name: 'поток встал у обоих посреди серии',
    seeds: 60,
    limits: { 'потеряли, с': { worst: 1 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const good = { ...stage.a.taste.net }
      for (const tab of stage.tabs) Object.assign(tab.taste.net, { delay: () => 60, speed: 0 })
      await stage.need(() => stage.tabs.every(tab => tab.video!.readyState < 3), 'картинка не встала', 60_000)
      const stood = Math.max(...stage.tabs.map(tab => tab.second))
      await stage.wait(stage.sim.between(4000, 12_000))
      for (const tab of stage.tabs) Object.assign(tab.taste.net, good)
      const from = stage.sim.now
      await stage.need(() => stage.together(), 'не пошли дальше')
      return { 'потеряли, с': stage.a.second - stood - (stage.sim.now - from) / 1000 }
    },
  },
  {
    name: 'один смотрит в комнате, поток встал',
    seeds: 40,
    limits: { 'потерял, с': { worst: 1 } },
    async run(seed) {
      const stage = new Stage(seed, [{}])
      await stage.watching(ANIME, 300)
      const good = { ...stage.a.taste.net }
      Object.assign(stage.a.taste.net, { delay: () => 60, speed: 0 })
      await stage.need(() => stage.a.video!.readyState < 3, 'картинка не встала', 60_000)
      const stood = stage.a.second
      await stage.wait(8000)
      Object.assign(stage.a.taste.net, good)
      await stage.need(() => stage.a.plays(), 'не пошёл дальше')
      await stage.wait(1500)
      return { 'потерял, с': stage.a.second - stood - 1.5 }
    },
  },
  {
    name: 'сеть второго не тянет поток, картинка встаёт сама',
    seeds: 60,
    limits: { 'рывков у первого': { worst: 0 }, 'вместе после, мс': { usual: 1000, worst: 20_000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      const good = { ...stage.b.taste.net }
      Object.assign(stage.b.taste.net, { delay: () => 1500, speed: 0 })
      // Скачанного хватает на полминуты, потом картинка встаёт на несколько секунд.
      await stage.need(() => stage.b.video!.readyState < 3, 'картинка не встала', 60_000)
      await stage.wait(stage.sim.between(1000, 6000))
      Object.assign(stage.b.taste.net, { ...good, speed: 2 })
      const from = stage.sim.now
      await stage.need(() => stage.together(), 'не догнал', 30_000)
      const took = stage.sim.now - from
      await stage.wait(3000)
      check(stage.together(), 'догнал и снова отстал', stage)
      return { 'рывков у первого': jerks(stage.a, start), 'вместе после, мс': took }
    },
  },
  {
    name: 'связь пропала на 3 с, в это время нажали',
    seeds: 200,
    limits: { 'сошлись после возвращения, мс': { worst: 3000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      const end = sim.now + 3000
      b.road.outages.push([sim.now, end])
      await stage.wait(sim.between(200, 1200))
      let paused = false
      let sought: number | null = null
      const press = (tab: Tab) => {
        if (sim.random() < 0.5) {
          paused = !tab.video!.paused
          tab.click()
        } else {
          sought = sim.between(400, 900)
          tab.seek(sought)
        }
      }
      if (seed % 2) press(a)
      await stage.wait(sim.between(300, 1200))
      const before = { paused, sought }
      press(b)
      // Второй не видел паузы первого и сам выбрал паузу. Обе паузы это пауза.
      if (before.paused && !b.video!.paused) paused = true
      await sim.run(Math.max(0, end - sim.now))
      const done = () => {
        const near = sought === null || Math.abs(a.second - sought) < 8
        return near && (paused ? stage.allPaused() : stage.together())
      }
      const took = await stage.need(done, `последнее нажатие потеряно, ждали ${paused ? 'паузу' : 'ход'} и секунду ${sought ?? 'прежнюю'}`, 8000)
      return { 'сошлись после возвращения, мс': took }
    },
  },
  {
    name: 'связь пропала на полминуты',
    seeds: 60,
    limits: { 'сошлись после возвращения, мс': { worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      const end = sim.now + 30_000
      b.road.outages.push([sim.now, end])
      await stage.wait(sim.between(5000, 25_000))
      const second = a.second
      b.click()
      await sim.run(end - sim.now)
      const took = await stage.need(() => stage.allPaused(), 'пауза не дошла', 10_000)
      check(a.second > second, 'первого отбросило к моменту паузы', stage)
      return { 'сошлись после возвращения, мс': took }
    },
  },
  {
    name: 'в обрыве перемотали оба, побеждает последний',
    seeds: 100,
    limits: { 'сошлись после возвращения, мс': { worst: 3000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      const end = sim.now + 3000
      b.road.outages.push([sim.now, end])
      await stage.wait(sim.between(200, 900))
      // Без связи нажал раньше, его весть придёт позже. Последнее нажатие всё равно у первого.
      b.seek(900)
      await stage.wait(sim.between(300, 1200))
      a.seek(600)
      await sim.run(Math.max(0, end - sim.now))
      const took = await stage.need(() => stage.together(), 'не сошлись', 8000)
      await stage.wait(2000)
      check(stage.together() && a.second < 620, 'победило более раннее нажатие', stage)
      return { 'сошлись после возвращения, мс': took }
    },
  },
  {
    name: 'друг в другой стране, круг 300 мс',
    seeds: 100,
    limits: { 'разница на паузе, с': { worst: 0.12 }, 'разница через 8 с после пуска, с': { worst: 0.12 }, 'перемотка вместе, мс': { usual: 900 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { road: { rtt: 300, jitter: 15, spike: 400 } }], 300)
      stage.a.click()
      await stage.wait(1200)
      const gap = stage.gap()
      stage.b.click()
      await stage.wait(8000)
      const moving = stage.gap()
      const to = stage.a.second + 30
      stage.a.seek(to)
      const took = await stage.need(() => stage.together() && stage.b.second > to - 1, 'не сошлись')
      return { 'разница на паузе, с': gap, 'разница через 8 с после пуска, с': moving, 'перемотка вместе, мс': took }
    },
  },
  {
    name: 'сменил своё имя посреди серии',
    seeds: 80,
    limits: { 'друг видит новое имя, мс': { worst: 200 }, 'то же при обрыве и перезапуске, мс': { worst: 4000 }, 'дёрнуло от самой смены': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { sim } = stage
      const me = sim.pick(stage.tabs)
      const friend = stage.tabs.find(tab => tab !== me)!
      const nameIn = (tab: Tab) => tab.view.people.find(person => person.me === (tab === me))?.name
      const start = sim.now
      // У половины сеансов тут же что-нибудь случается.
      const trouble = seed % 8 < 4 ? null : (['обрыв', 'обрыв', 'worker', 'сервер'] as const)[seed % 4]
      if (trouble === 'обрыв') me.road.outages.push([start, start + 1500])
      const answered: { name?: string | undefined }[] = []
      void me.site!.panel.rename(' Новое имя ').then(() => answered.push({ name: nameIn(me) }))
      await stage.need(() => answered.length > 0, 'ответа нет', 500)
      check(answered[0]!.name === 'Новое имя', `ответ пришёл, а у себя ещё «${answered[0]!.name}»`, stage)
      if (trouble === 'worker') me.browser.stopWorker()
      if (trouble === 'сервер') stage.server.restart()
      await stage.need(() => nameIn(friend) === 'Новое имя', 'друг не увидел новое имя', 8000)
      const took = sim.now - start
      const end = sim.now + 5000
      while (sim.now < end) {
        await stage.wait(20)
        check(nameIn(me) !== me.name && nameIn(friend) !== me.name, 'вернулось прежнее имя', stage)
      }
      check(nameIn(me) === 'Новое имя' && nameIn(friend) === 'Новое имя' && stage.together(), 'имя или серия разошлись', stage)
      if (trouble) return { 'друг видит новое имя, мс': 0, 'то же при обрыве и перезапуске, мс': took, 'дёрнуло от самой смены': 0 }
      return { 'друг видит новое имя, мс': took, 'то же при обрыве и перезапуске, мс': 0, 'дёрнуло от самой смены': jerks(me, start) + jerks(friend, start) }
    },
  },
  {
    name: 'перезапуск сервера',
    seeds: 60,
    limits: { рывков: { worst: 2 }, 'пауза после него, мс': { worst: 60 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      stage.server.restart()
      await stage.wait(6000)
      const shakes = jerks(stage.a, start) + jerks(stage.b, start)
      check(stage.together(), 'разошлись', stage)
      await stage.toggle(stage.a)
      const took = await stage.need(() => stage.b.video!.paused, 'пауза не дошла', 3000)
      return { рывков: shakes, 'пауза после него, мс': took }
    },
  },
]
