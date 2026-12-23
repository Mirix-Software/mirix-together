// Реклама, перезагрузки, вход и уход.
import { Stage } from '../world/stage'
import { ANIME, check, jerks, KINO, neverBack, onAnime, stops, type Scenario } from './common'

export const pages: Scenario[] = [
  {
    name: 'реклама перед серией у одного',
    seeds: 60,
    limits: { 'первый убежал, с': { worst: 0.5 }, 'разница на старте, с': { worst: 0.2 }, 'рывков у первого': { worst: 3 } },
    async run(seed) {
      const stage = new Stage(seed, [{}, { taste: { ads: [15_000, 20_000] } }])
      await stage.watching(ANIME, 60)
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(1000)
      await stage.need(() => stage.b.plays() && stage.b.second > 30, 'реклама не кончилась', 90_000)
      stage.a.site!.pick('episode', '2')
      await stage.wait(3000)
      const start = stage.sim.now
      let ahead = 0
      while (!stage.b.plays() && stage.sim.now - start < 90_000) {
        ahead = Math.max(ahead, stage.a.video?.currentTime ?? 0)
        await stage.wait(50)
      }
      await stage.wait(300)
      const gap = stage.gap()
      await stage.wait(2000)
      check(stage.together(), 'после рекламы не вместе', stage)
      return { 'первый убежал, с': ahead, 'разница на старте, с': gap, 'рывков у первого': jerks(stage.a, start) }
    },
  },
  {
    name: 'реклама посреди серии у одного',
    seeds: 60,
    limits: { 'первый убежал, с': { worst: 0.5 }, 'рывков у первого': { worst: 3 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const second = stage.b.second
      const start = stage.sim.now
      stage.b.animego.frame!.interrupt(20_000)
      await stage.wait(19_900)
      const ahead = stage.a.second - second
      check(stage.a.video!.paused, 'первый не ждёт', stage)
      await stage.need(() => stage.together(), 'после рекламы не пошли', 5000)
      await stage.wait(2000)
      check(stage.together(), 'разошлись', stage)
      return { 'первый убежал, с': ahead, 'рывков у первого': jerks(stage.a, start) }
    },
  },
  {
    name: 'реклама посреди серии, признак опоздал',
    seeds: 60,
    limits: { 'пошли после рекламы, мс': { worst: 1000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      stage.b.animego.frame!.interrupt(20_000, stage.sim.between(50, 1200))
      await stage.wait(10_000)
      check(stage.a.video!.paused, 'первый не ждёт', stage)
      await stage.need(() => stage.sim.now - start > 20_000 && stage.together(), 'после рекламы все остались на паузе', 15_000)
      return { 'пошли после рекламы, мс': stage.sim.now - start - 20_000 }
    },
  },
  {
    name: 'реклама у одного, второй решил не ждать',
    seeds: 40,
    limits: { 'пошёл через, мс': { worst: 350 }, 'вместе после рекламы, мс': { worst: 4000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      stage.b.animego.frame!.interrupt(20_000)
      await stage.wait(5000)
      stage.a.click()
      const took = await stage.need(() => stage.a.plays(), 'пуск не подействовал', 3000)
      await stage.wait(5000)
      check(stage.a.plays(), 'пуск отменился сам', stage)
      await stage.wait(10_000 - took)
      const joined = await stage.need(() => stage.together(), 'не догнал после рекламы', 10_000)
      return { 'пошёл через, мс': took, 'вместе после рекламы, мс': joined }
    },
  },
  {
    name: 'перезагрузка страницы, звук разрешён',
    seeds: 100,
    limits: { 'вместе через, мс': { usual: 4000, worst: 8000 }, 'остановок у первого': { worst: 0 }, 'первому сказали, что второй ушёл': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      stage.a.site!.pick('episode', '4')
      await stage.need(() => stage.together() && stage.a.site!.videoOf === '4', 'серия не пошла')
      await stage.wait(5000)
      const start = stage.sim.now
      stage.b.reload()
      let left = 0
      const done = () => {
        if (stage.a.view.people.some(person => person.mode === 'away')) left = 1
        return stage.sim.now - start > 700 && stage.b.site !== null && stage.together()
      }
      const took = await neverBack(stage, stage.a, 20_000, done)
      check(took !== null, 'не вернулся', stage)
      return { 'вместе через, мс': took!, 'остановок у первого': stops(stage.a, start), 'первому сказали, что второй ушёл': left }
    },
  },
  {
    name: 'перезагрузка, браузер звук не разрешил',
    seeds: 60,
    limits: { 'вместе после нажатия, мс': { worst: 500 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { soundAllowed: false } }], 300)
      stage.b.reload()
      await stage.need(() => stage.b.site !== null && stage.b.view.need?.what === 'any-press', 'нет просьбы нажать')
      check(stage.a.plays(), 'первый встал из-за чужого запрета', stage)
      await stage.wait(stage.sim.between(300, 1500))
      if (seed % 2) stage.b.animego.doc.tap()
      else stage.b.click()
      const took = await stage.need(() => stage.together(), 'не пошёл после нажатия', 10_000)
      await stage.wait(1000)
      check(stage.together(), 'нажатие остановило комнату', stage)
      return { 'вместе после нажатия, мс': took }
    },
  },
  {
    name: 'перезагрузка, звук не разрешён, но плеер выключил его сам',
    seeds: 40,
    limits: { 'вместе без нажатия, мс': { worst: 4000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { soundAllowed: false } }], 300)
      const { a, b, sim } = stage
      b.reload()
      await stage.need(() => b.site !== null && b.view.need?.what === 'any-press', 'нет просьбы нажать')
      await stage.wait(sim.between(300, 3000))
      // Без звука браузер разрешает всё.
      b.taste.soundAllowed = true
      const took = await stage.need(() => stage.together(), 'ждёт нажатия, хотя уже можно', 10_000)
      check(a.plays(), 'первый встал', stage)
      return { 'вместе без нажатия, мс': took }
    },
  },
  {
    name: 'перезапуск service worker',
    seeds: 60,
    limits: { 'рывков': { worst: 0 }, 'пауза после него, мс': { worst: 60 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      stage.b.browser.stopWorker()
      await stage.wait(4000)
      const shakes = jerks(stage.a, start) + jerks(stage.b, start)
      check(stage.together(), 'разошлись', stage)
      await stage.toggle(stage.b)
      const took = await stage.need(() => stage.a.video!.paused, 'пауза не дошла', 3000)
      return { рывков: shakes, 'пауза после него, мс': took }
    },
  },
  {
    name: 'вошёл посреди серии',
    seeds: 80,
    limits: { 'вместе через, мс': { usual: 4000, worst: 8000 }, 'рывков у первого': { worst: 0 } },
    async run(seed) {
      const stage = new Stage(seed)
      stage.a.open(ANIME)
      await stage.wait(1500)
      stage.a.activated = true
      void stage.a.site!.panel.create('первый')
      await stage.need(() => stage.a.view.link === 'online', 'комната не создалась')
      stage.a.site!.pick('episode', '3')
      await stage.need(() => stage.a.site!.videoOf === '3', 'сайт не открыл серию')
      await stage.wait(200)
      stage.a.click()
      await stage.need(() => stage.a.plays(), 'первый не смотрит')
      await stage.wait(20_000)
      stage.b.open(ANIME)
      await stage.wait(1500)
      // До входа второй смотрел своё, его секунда и пауза никого не касаются.
      stage.b.click()
      await stage.wait(2500)
      const start = stage.sim.now
      void stage.b.site!.panel.join(stage.a.view.code!, 'второй')
      await stage.need(() => stage.together() && stage.b.site!.videoOf === '3', 'второй не присоединился')
      return { 'вместе через, мс': stage.sim.now - start, 'рывков у первого': jerks(stage.a, start) }
    },
  },
  {
    name: 'ушёл в каталог, потом вернулся',
    seeds: 60,
    limits: { 'рывков у первого': { worst: 0 }, 'вместе после возвращения, мс': { usual: 4000, worst: 8000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      stage.b.open('https://animego.test/onepiece')
      await stage.need(() => stage.b.view.state === 'away' && stage.b.view.offer !== null, 'нет предложения вернуться', 10_000)
      // Смотрит там своё, комнату это не трогает.
      await stage.wait(1500)
      stage.b.click()
      await stage.wait(3000)
      stage.b.seek(500)
      await stage.wait(5000)
      check(stage.a.plays(), 'первого остановили', stage)
      void stage.b.site!.panel.acceptOffer()
      await stage.wait(100)
      const back = stage.sim.now
      await stage.need(() => stage.b.site !== null && stage.together(), 'не вернулся')
      return { 'рывков у первого': jerks(stage.a, start), 'вместе после возвращения, мс': stage.sim.now - back }
    },
  },
  {
    name: 'AniBoom молчит перед рекламой, у второго рекламы нет',
    seeds: 60,
    limits: { 'рывков у второго': { worst: 2 }, 'второй ушёл, с': { worst: 0.5 }, 'первый потерял, с': { worst: 0.5 } },
    async run(seed) {
      const slow = seed % 2 === 0
      const quiet = { ads: [6000, 48_000], adSilence: () => (slow ? 7000 : 5000) }
      const stage = await onAnime(seed, [{ taste: quiet }, {}], 400)
      const { a, b } = stage
      const second = b.second
      a.site!.pick('player', 'aniboom')
      await stage.wait(4000)
      const start = stage.sim.now
      let ahead = 0
      while (!a.plays()) {
        await stage.wait(50)
        ahead = Math.max(ahead, b.second - second)
        check(stage.sim.now - start < 90_000, 'реклама не кончилась', stage)
      }
      const lost = Math.abs(a.second - second)
      await stage.need(() => stage.together(), 'после рекламы не вместе', 6000)
      check(a.site!.player === 'aniboom', 'плеер посчитали сломанным', stage)
      return { 'рывков у второго': jerks(b, start), 'второй ушёл, с': ahead, 'первый потерял, с': lost }
    },
  },
  {
    name: 'Кинопоиск, у каждого своя реклама в потоке',
    seeds: 80,
    limits: { 'вместе через, мс': { worst: 4000 }, 'разница на паузе, с': { worst: 0.12 } },
    async run(seed) {
      const stage = new Stage(seed, [{ taste: { preroll: 12 } }, { taste: { preroll: 5 } }])
      for (const tab of stage.tabs) tab.open(KINO)
      await stage.wait(1500)
      for (const tab of stage.tabs) tab.activated = true
      void stage.a.site!.panel.create('первый')
      await stage.need(() => stage.a.view.code !== null, 'комната не создалась')
      void stage.b.site!.panel.join(stage.a.view.code!, 'второй')
      await stage.need(() => stage.tabs.every(tab => tab.view.link === 'online'), 'не все вошли')
      await stage.need(() => stage.tabs.every(tab => !tab.site!.showsAd), 'реклама не кончилась', 25_000)
      check(stage.b.second < 1 || !stage.b.plays(), 'второй убежал', stage)
      const took = await stage.need(() => stage.together(), 'не вместе после рекламы')
      await stage.wait(4000)
      stage.b.seek(700)
      await stage.need(() => stage.together() && Math.abs(stage.a.second - 700) < 5, 'перемотка не дошла')
      await stage.wait(2000)
      stage.a.click()
      await stage.wait(1500)
      check(stage.allPaused(), 'пауза не дошла', stage)
      return { 'вместе через, мс': took, 'разница на паузе, с': stage.gap() }
    },
  },
  {
    name: 'комнату создали во время рекламы, у сайта есть сохранённая секунда',
    seeds: 60,
    limits: { 'секунда уехала, с': { worst: 2 } },
    async run(seed) {
      const saved = seed % 3 ? 300 : 0
      const stage = new Stage(seed, [{ taste: { preroll: 8, resume: () => saved } }, {}])
      stage.a.open(KINO)
      await stage.wait(1500)
      stage.a.activated = true
      void stage.a.site!.panel.create('первый')
      await stage.need(() => stage.a.view.code !== null, 'комната не создалась')
      await stage.need(() => !stage.a.site!.showsAd, 'реклама не кончилась', 20_000)
      await stage.need(() => stage.a.plays(), 'первый не пошёл')
      const from = stage.sim.now
      await stage.wait(1000)
      stage.b.open(KINO)
      await stage.wait(1500)
      stage.b.activated = true
      void stage.b.site!.panel.join(stage.a.view.code!, 'второй')
      await stage.need(() => stage.together(), 'не сошлись', 15_000)
      return { 'секунда уехала, с': Math.abs(stage.a.second - saved - (stage.sim.now - from) / 1000) }
    },
  },
  {
    name: 'вне комнаты расширение молчит',
    seeds: 10,
    limits: { 'будили worker, раз': { worst: 2 }, 'не дали worker уснуть, раз': { worst: 0 }, 'сообщений серверу': { worst: 0 } },
    async run(seed) {
      const stage = new Stage(seed, [{}])
      stage.a.open(ANIME)
      await stage.wait(1000)
      stage.a.click()
      await stage.need(() => stage.a.plays(), 'видео не пошло')
      let awake = 0
      for (let i = 0; i < 20; i++) {
        await stage.wait(60_000)
        if (stage.a.browser.isWorking) awake++
        stage.a.click()
        if (i === 10) stage.a.site!.pick('episode', '2')
        if (i === 11) stage.a.click()
      }
      return { 'будили worker, раз': stage.a.browser.starts, 'не дали worker уснуть, раз': awake, 'сообщений серверу': stage.server.heard }
    },
  },
  {
    name: 'комнату создали, когда service worker давно уснул',
    seeds: 60,
    limits: { 'вместе через, мс': { worst: 6000 } },
    async run(seed) {
      const stage = new Stage(seed)
      for (const tab of stage.tabs) tab.open(ANIME)
      await stage.wait(1000)
      stage.a.click()
      await stage.wait(5000)
      stage.b.click()
      await stage.wait(90_000)
      check(stage.tabs.every(tab => !tab.browser.isWorking), 'worker не уснул', stage)
      void stage.a.site!.panel.create('первый')
      await stage.need(() => stage.a.view.code !== null, 'комната не создалась')
      await stage.wait(1000)
      const second = stage.a.second
      check(stage.a.plays() && second > 80, 'своё видео сбилось', stage)
      void stage.b.site!.panel.join(stage.a.view.code!, 'второй')
      const took = await stage.need(() => stage.together(), 'не сошлись', 15_000)
      check(stage.a.second > second, 'первого откинуло', stage)
      await stage.wait(500)
      stage.b.click()
      await stage.need(() => stage.a.video!.paused, 'пауза не дошла', 2000)
      return { 'вместе через, мс': took }
    },
  },
  {
    name: 'ушёл и вернулся кнопкой «назад»',
    seeds: 60,
    limits: { 'рывков у первого': { worst: 0 }, 'вместе после возвращения, мс': { worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      stage.b.goAway('https://animego.test/')
      await stage.need(() => stage.b.view.state === 'away', 'не видно, что второй ушёл', 10_000)
      await stage.wait(5000)
      const back = stage.sim.now
      stage.b.goBack()
      await stage.need(() => stage.together(), 'не вернулся')
      const took = stage.sim.now - back
      await stage.wait(100)
      const shakes = jerks(stage.a, start)
      stage.b.click()
      await stage.need(() => stage.a.video!.paused, 'пауза не дошла', 2000)
      return { 'рывков у первого': shakes, 'вместе после возвращения, мс': took }
    },
  },
  {
    name: 'расширение обновили, старые скрипты осиротели',
    seeds: 30,
    limits: { 'рывков у осиротевшего': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      stage.b.browser.update()
      await stage.wait(2000)
      ;[stage.b.animego.running, stage.b.animego.frame!.running].forEach(running => running.stop())
      await stage.wait(20_000)
      check(stage.a.plays(), 'первый встал', stage)
      return { 'рывков у осиротевшего': jerks(stage.b, start) }
    },
  },
  {
    name: 'вкладка второго в фоне',
    seeds: 60,
    limits: { 'дошло через, мс': { usual: 600, worst: 3000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      stage.b.hide(seed % 2 ? 60_000 : 1000)
      await stage.wait(3000)
      const took: number[] = []
      for (const deed of ['pause', 'play', 'seek', 'pause', 'seek', 'play']) {
        const to = stage.sim.between(100, 1000)
        if (deed === 'seek') stage.a.seek(to)
        else stage.a.click()
        const start = stage.sim.now
        await stage.need(() => (stage.a.plays() ? stage.together() : stage.allPaused()) && (deed !== 'seek' || Math.abs(stage.b.second - to) < 5), `${deed} не дошло`, 6000)
        took.push(stage.sim.now - start)
        await stage.wait(2000)
      }
      return { 'дошло через, мс': Math.max(...took) }
    },
  },
  {
    name: 'ноутбук второго уснул',
    seeds: 80,
    limits: { 'проснулся и вместе, мс': { usual: 2000, worst: 5000 }, 'рывков у первого': { worst: 2 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const start = stage.sim.now
      const nap = seed % 2 ? 12_000 : 600_000
      stage.b.machine.sleep(nap)
      await stage.wait(4000)
      const paused = seed % 3 === 0
      stage.a.seek(500)
      if (paused) {
        await stage.wait(3000)
        stage.a.click()
      }
      await stage.wait(start + nap - stage.sim.now)
      const took = await stage.need(() => (paused ? stage.allPaused() : stage.together()), 'не сошлись', 15_000)
      await stage.wait(3000)
      check(paused ? stage.allPaused() : stage.together(), 'разошлись', stage)
      return { 'проснулся и вместе, мс': took, 'рывков у первого': jerks(stage.a, start) - 1 }
    },
  },
  {
    name: 'часы компьютера перевели на ходу',
    seeds: 100,
    limits: { рывков: { worst: 0 }, 'разница, с': { worst: 0.12 }, 'пауза после, мс': { worst: 60 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      await stage.wait(3000)
      const start = stage.sim.now
      stage.b.machine.moveClock(stage.sim.pick([-3_600_000, -30_000, -800, 700, 45_000, 7_200_000]))
      let gap = 0
      while (stage.sim.now - start < 8000) {
        await stage.wait(100)
        gap = Math.max(gap, stage.gap())
      }
      const shakes = jerks(stage.a, start) + jerks(stage.b, start)
      await stage.toggle(stage.b)
      const took = await stage.need(() => stage.a.video!.paused, 'пауза не дошла', 3000)
      return { рывков: shakes, 'разница, с': gap, 'пауза после, мс': took }
    },
  },
]
