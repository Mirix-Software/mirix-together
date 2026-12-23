// Серия, озвучка и плеер.
import { lengthOf } from '../world/doc'
import type { Kinopoisk } from '../world/sites'
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { ANIME, check, KINO, on, onAnime, watch, YUMMY, type Scenario } from './common'

export const selection: Scenario[] = [
  {
    name: 'следующая серия',
    seeds: 100,
    limits: { 'меню второго, мс': { usual: 120, worst: 250 }, 'серия у обоих, мс': { usual: 2500 }, 'разница на старте, с': { worst: 0.15 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.a.site!.pick('episode', '2')
      const menu = await stage.need(() => stage.b.site!.episode === '2', 'меню второго не сменилось')
      const took = await stage.need(() => stage.gap() < Infinity && stage.tabs.every(tab => tab.plays() && tab.site!.videoOf === '2'), 'серия не пошла')
      const gap = stage.gap()
      check(stage.a.second < 1, 'серия началась не с начала', stage)
      await stage.wait(2000)
      check(stage.together(), 'разошлись', stage)
      return { 'меню второго, мс': menu, 'серия у обоих, мс': menu + took, 'разница на старте, с': gap }
    },
  },
  {
    name: 'пуск рукой сразу после выбора серии',
    seeds: 200,
    limits: { 'серия у обоих, мс': { usual: 2500 }, 'отмен пуска': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      stage.a.site!.pick('episode', '3')
      const until = stage.sim.now + stage.sim.between(100, 2200)
      let moving = 0
      while (stage.sim.now < until && moving < 600) {
        await stage.wait(20)
        moving = stage.a.site!.videoOf === '3' && stage.a.plays() ? moving + 20 : 0
      }
      // Если видео уже полсекунды идёт само, пуск человек не нажимает.
      if (moving < 600) stage.a.click()
      await stage.need(() => stage.gap() < Infinity && stage.tabs.every(tab => tab.plays() && tab.site!.videoOf === '3'), 'серия не пошла')
      const took = stage.sim.now - start
      await stage.wait(4000)
      check(stage.together(), 'через 4 с не вместе', stage)
      // Отмена - это когда кадры уже пошли, а потом плеер встал сам хотя бы на десятую секунды.
      const history = stage.a.video!.history
      const stopped = history.filter((entry, i) => entry.what === 'pause' && entry.second > 0.1 && (history[i + 1]?.at ?? Infinity) - entry.at > 100)
      return { 'серия у обоих, мс': took, 'отмен пуска': stopped.length }
    },
  },
  {
    name: 'другая озвучка или плеер посреди серии',
    seeds: 120,
    limits: { 'плеер второго, мс': { usual: 120, worst: 250 }, 'секунда уехала, с': { worst: 0.5 }, 'оба смотрят, мс': { usual: 2500 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 400)
      const [part, key] = seed % 2 ? (['dub', 'studio'] as const) : (['player', 'aniboom'] as const)
      const second = stage.a.second
      const start = stage.sim.now
      stage.a.site!.pick(part, key)
      const swap = await stage.need(() => stage.b.site![part] === key, 'у второго не сменилось')
      await stage.wait(400)
      await stage.need(() => stage.a.plays() && stage.a.second > 1, 'первый не пошёл')
      const kept = stage.a.second
      await stage.need(() => stage.together(), 'не пошли дальше')
      const took = stage.sim.now - start
      check(stage.a.site!.player === stage.b.site!.player, 'плееры разные', stage)
      return { 'плеер второго, мс': swap, 'секунда уехала, с': Math.abs(kept - second), 'оба смотрят, мс': took }
    },
  },
  {
    name: 'озвучки у новой серии нет',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 2700, worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { favourite: -1 } }])
      stage.a.site!.pick('dub', 'dream')
      await stage.wait(300)
      await stage.need(() => stage.together() && stage.b.site!.dub === 'dream', 'озвучка не сменилась')
      const start = stage.sim.now
      stage.b.site!.pick('episode', '4')
      await stage.need(() => stage.together() && stage.a.site!.videoOf === '4' && stage.a.site!.dub === stage.b.site!.dub, 'серия не пошла')
      const took = stage.sim.now - start
      check(stage.a.site!.dub === stage.b.site!.dub && stage.a.site!.dub !== 'dream', 'озвучки разные', stage)
      await stage.wait(3000)
      check(stage.together(), 'разошлись', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'озвучки у новой серии нет, выбравший тут же уснул, и озвучку выбрал второй',
    seeds: 40,
    limits: { 'вместе после пробуждения, мс': { worst: 12_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      a.site!.pick('dub', 'dream')
      await stage.wait(4000)
      a.site!.pick('episode', '4')
      await stage.wait(60)
      a.machine.sleep(15_000)
      await stage.need(() => b.site!.episode === '4' && b.animego.look().settled, 'серия не сменилась у второго')
      await stage.wait(sim.between(500, 4000))
      b.site!.pick('dub', 'studio')
      await stage.need(() => !a.machine.isAsleep, 'не проснулся')
      const took = await stage.need(() => on(stage, '4') && a.site!.dub === b.site!.dub, 'озвучки разные')
      return { 'вместе после пробуждения, мс': took }
    },
  },
  {
    name: 'сменили озвучку, а секунда комнаты попала в щель',
    seeds: 60,
    limits: { 'оба смотрят, мс': { usual: 3500, worst: 5000 } },
    async run(seed) {
      const taste = { sliced: true, clickDelay: 250, startDelay: () => 20 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { a, b, sim } = stage
      // Комната встанет чуть раньше границы куска. Данные в новом видео начнутся с неё.
      const until = 606 - sim.between(0.15, 0.5)
      a.seek(601)
      await stage.need(() => a.second > until && a.second < 606, 'до границы не дошли')
      const start = sim.now
      b.site!.pick('dub', 'studio')
      await stage.need(() => stage.together() && stage.tabs.every(tab => tab.site!.dub === 'studio'), 'застряли в щели')
      return { 'оба смотрят, мс': sim.now - start }
    },
  },
  {
    name: 'двое выбрали разные серии',
    seeds: 150,
    limits: { 'меню одинаковые через, мс': { worst: 3000 }, 'обе серии идут, мс': { usual: 3500 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      stage.a.site!.pick('episode', '5')
      // Ближе тридцати миллисекунд «кто последний» уже не различить, там годится любая серия, лишь бы общая.
      await stage.wait(stage.sim.between(30, 300))
      stage.b.site!.pick('episode', '7')
      const menu = await stage.need(() => stage.a.site!.episode === '7' && stage.b.site!.episode === '7', 'меню не сошлись')
      await stage.need(() => stage.together() && stage.a.site!.videoOf === '7', 'серия не пошла')
      const took = stage.sim.now - start
      await stage.wait(5000)
      check(stage.together() && stage.a.site!.videoOf === '7', 'разошлись', stage)
      return { 'меню одинаковые через, мс': menu, 'обе серии идут, мс': took }
    },
  },
  {
    name: 'общий плеер у второго не работает',
    seeds: 80,
    limits: { 'вместе через, мс': { usual: 26_000, worst: 32_000 }, 'смен плеера у первого': { worst: 1 } },
    async run(seed) {
      const marks = seed % 2 === 0
      const stage = await onAnime(seed, [{}, { taste: { broken: ['aniboom'], marksBroken: marks } }], 300)
      const changes = stage.a.animego.frameChanges.length
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(1000)
      const took = await stage.need(() => stage.together(), 'не смотрят вместе', 35_000)
      await stage.wait(8000)
      check(stage.together(), 'потом разошлись', stage)
      check(stage.a.site!.player === 'aniboom' && stage.b.site!.player !== 'aniboom', 'плеер перетянули', stage)
      return { 'вместе через, мс': took + 1000, 'смен плеера у первого': stage.a.animego.frameChanges.length - changes }
    },
  },
  {
    name: 'у каждого работает только свой плеер, оба чинят руками',
    seeds: 80,
    limits: { 'смен плеера за минуту': { worst: 8 } },
    async run(seed) {
      const guests = [{ taste: { broken: ['aniboom', 'sibnet'], marksBroken: false } }, { taste: { broken: ['kodik', 'sibnet'], marksBroken: false } }]
      const stage = new Stage(seed, guests)
      await stage.gather(ANIME)
      stage.a.click()
      const works = ['kodik', 'aniboom']
      const start = stage.sim.now
      while (stage.sim.now - start < 60_000) {
        await stage.wait(stage.sim.between(2000, 5000))
        stage.tabs.forEach((tab, i) => {
          // Человек видит, что плеер молчит, и сам выбирает рабочий.
          if (!tab.video && tab.site!.player !== works[i]) tab.site!.pick('player', works[i]!)
        })
      }
      check(stage.together(), 'через минуту не вместе', stage)
      return { 'смен плеера за минуту': Math.max(...stage.tabs.map(tab => tab.animego.frameChanges.length)) }
    },
  },
  {
    name: 'серии нет у второго, он выбрал похожую сам',
    seeds: 60,
    limits: { 'первый ждал, мс': { worst: 3000 }, 'вместе после выбора, мс': { worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { missing: ['5'] } }])
      const start = stage.sim.now
      stage.a.site!.pick('episode', '5')
      await stage.need(() => stage.b.view.need?.what === 'pick', 'нет просьбы выбрать руками')
      await stage.need(() => stage.a.plays() && stage.a.site!.videoOf === '5', 'первый не пошёл')
      const alone = stage.sim.now - start
      await stage.wait(4000)
      stage.b.site!.pick('episode', '6')
      await stage.need(() => stage.b.plays() && Math.abs(stage.a.second - stage.b.second) < 0.15, 'второй не догнал')
      const took = stage.sim.now - start - alone - 4000
      await stage.wait(3000)
      check(stage.a.site!.episode === '5' && stage.b.site!.episode === '6', 'личный выбор переключил комнату', stage)
      // Серия у него появилась, и он вернулся на неё.
      stage.b.taste.missing = []
      stage.b.site!.pick('episode', '5')
      await stage.need(() => on(stage, '5'), 'на общую серию не вернулся')
      await stage.wait(3000)
      check(on(stage, '5'), 'с общей серии увело', stage)
      return { 'первый ждал, мс': alone, 'вместе после выбора, мс': took }
    },
  },
  {
    name: 'Кинопоиск, серия кончилась у обоих',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 4500, worst: 8000 }, 'лишних переходов': { worst: 0 } },
    async run(seed) {
      const stage = new Stage(seed, [{}, { taste: { autoNext: seed % 3 !== 0 } }])
      // Следующая серия бывает скачана заранее, тогда новое видео готово раньше, чем сменится адрес.
      if (seed % 2) for (const tab of stage.tabs) Object.assign(tab.taste.net, { delay: () => 0, setup: 0 })
      await stage.watching(KINO, lengthOf('3') - 12)
      await stage.need(() => stage.tabs.some(tab => tab.video!.ended), 'серия не кончилась', 20_000)
      const start = stage.sim.now
      await stage.need(() => stage.together() && stage.a.site!.videoOf === '4', 'следующая не пошла', 15_000)
      const took = stage.sim.now - start
      check(stage.a.second < 6, 'следующая началась не с начала', stage)
      await stage.wait(6000)
      check(stage.together() && stage.a.site!.videoOf === '4', 'перескочили лишнюю серию', stage)
      // Если оба плеера переключаются сами, движку нажимать нечего. На Кинопоиске это перезагрузка страницы.
      const pressed = seed % 3 === 0 ? 0 : stage.count('choose')
      return { 'обе идут, мс': took, 'лишних переходов': pressed }
    },
  },
  {
    name: 'Кинопоиск, следующая серия кнопкой плеера',
    seeds: 100,
    limits: { 'серия второго, мс': { usual: 1200 }, 'обе идут, мс': { usual: 2500 } },
    async run(seed) {
      const stage = new Stage(seed)
      await stage.watching(KINO, 200)
      const start = stage.sim.now
      stage.b.site!.pick('episode', '4')
      const swap = await stage.need(() => stage.a.site!.episode === '4', 'у первого серия не сменилась')
      await stage.need(() => stage.together() && stage.a.site!.videoOf === '4', 'серия не пошла')
      const took = stage.sim.now - start
      check(stage.a.second < 6, 'началась не с начала', stage)
      await stage.wait(5000)
      check(stage.together() && stage.a.site!.videoOf === '4', 'разошлись', stage)
      return { 'серия второго, мс': swap, 'обе идут, мс': took }
    },
  },
  {
    name: 'Кинопоиск, плеер меняет серию в два приёма',
    seeds: 100,
    limits: { 'у выбравшего серия шла одна, мс': { worst: 300 }, 'обе идут, мс': { usual: 2500 } },
    async run(seed) {
      const stage = await watch(seed, KINO, [{}, { taste: { twoSteps: true } }], 200)
      const { a, b, sim } = stage
      const plays = (tab: Tab) => tab.site!.videoOf === '4' && tab.plays()
      let alone = 0
      const start = sim.now
      b.site!.pick('episode', '4')
      while (!on(stage, '4')) {
        await stage.wait(20)
        if (plays(b) && !plays(a)) alone += 20
        check(sim.now - start < 15_000, 'серия не пошла', stage)
      }
      const took = sim.now - start
      check(a.second < 1, 'началась не с начала', stage)
      await stage.wait(5000)
      check(on(stage, '4'), 'разошлись', stage)
      return { 'у выбравшего серия шла одна, мс': alone, 'обе идут, мс': took }
    },
  },
  {
    name: 'Кинопоиск, видео следующей серии пришло раньше меню',
    seeds: 100,
    limits: { 'новую серию мотало к прошлой секунде': { worst: 0 }, 'обе идут, мс': { usual: 2500 } },
    async run(seed) {
      const stage = await watch(seed, KINO, undefined, 200)
      const { a, b, sim } = stage
      for (const tab of stage.tabs) tab.taste.resume = () => 0
      if (seed % 2) {
        // Страница только что загрузилась и сама вернулась почти на то же место.
        b.taste.resume = () => a.second
        b.reload()
        await stage.need(() => (b.video?.readyState ?? 0) > 0, 'страница не загрузилась')
        await stage.wait(sim.between(50, 1000))
        b.taste.resume = () => 0
      } else {
        // Серию на этой странице уже меняли.
        b.site!.pick('episode', '4')
        await stage.need(() => on(stage, '4'), 'серия не пошла')
        a.seek(300)
        await stage.wait(5000)
      }
      const start = sim.now
      const next = String(Number(b.site!.episode) + 1)
      b.site!.pick('episode', next)
      const took = await stage.need(() => on(stage, next), 'следующая не пошла')
      const thrown = b.video!.history.filter(entry => entry.what === 'seek' && entry.at >= start && entry.second > 100).length
      return { 'новую серию мотало к прошлой секунде': thrown, 'обе идут, мс': took }
    },
  },
  {
    name: 'AniBoom, следующая серия кнопкой внутри плеера',
    seeds: 100,
    limits: { 'меню второго, мс': { usual: 1200, worst: 2500 }, 'обе идут, мс': { usual: 5000, worst: 9000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(500)
      await stage.need(() => stage.together(), 'не пошли на AniBoom')
      await stage.wait(4000)
      const start = stage.sim.now
      stage.a.animego.frame!.nextInside('2')
      const menu = await stage.need(() => stage.b.site!.episode === '2', 'меню второго не сменилось')
      await stage.need(() => on(stage, '2'), 'серия не пошла')
      const took = stage.sim.now - start
      check(stage.a.second < 3, 'началась не с начала', stage)
      await stage.wait(8000)
      check(on(stage, '2'), 'разошлись', stage)
      return { 'меню второго, мс': menu, 'обе идут, мс': took }
    },
  },
  {
    name: 'YummyAnime, серия и озвучка из списка внутри плеера',
    seeds: 100,
    limits: { 'меню второго, мс': { usual: 120, worst: 250 }, 'обе идут, мс': { usual: 3500, worst: 6000 }, 'секунда уехала, с': { worst: 0.5 } },
    async run(seed) {
      const stage = await watch(seed, YUMMY, undefined, 300)
      const start = stage.sim.now
      stage.a.site!.pick('episode', '2')
      const menu = await stage.need(() => stage.b.site!.episode === '2', 'меню второго не сменилось')
      await stage.need(() => on(stage, '2'), 'серия не пошла')
      const took = stage.sim.now - start
      check(stage.a.second < 3, 'началась не с начала', stage)
      stage.b.seek(500)
      await stage.wait(3000)
      const before = stage.b.second
      stage.b.site!.pick('dub', 'studio')
      await stage.wait(500)
      await stage.need(() => stage.b.plays() && stage.b.second > 1, 'нажавший не пошёл')
      const kept = stage.b.second
      await stage.need(() => stage.together() && stage.a.site!.dub === 'studio', 'озвучка не сменилась')
      return { 'меню второго, мс': menu, 'обе идут, мс': took, 'секунда уехала, с': Math.abs(kept - before) }
    },
  },
  {
    name: 'YummyAnime, плеер сам включил следующую',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 3000, worst: 8000 }, 'движок жал меню': { worst: 0 }, 'скорость, %': { worst: 5 } },
    async run(seed) {
      const one = seed % 3 === 0
      const stage = await watch(seed, YUMMY, [{}, { taste: { autoNext: !one } }], lengthOf('1') - 12)
      await stage.need(() => stage.tabs.some(tab => tab.site!.videoOf === '2'), 'никто не ушёл на следующую', 25_000)
      const start = stage.sim.now
      await stage.need(() => on(stage, '2'), 'следующая не пошла', 15_000)
      const took = stage.sim.now - start
      check(stage.a.second < 6, 'началась не с начала', stage)
      await stage.wait(8000)
      check(on(stage, '2'), 'перескочили лишнюю серию', stage)
      const speed = Math.max(...stage.tabs.map(tab => Math.abs(tab.video!.playbackRate - 1)))
      return { 'обе идут, мс': took, 'движок жал меню': one ? 0 : stage.count('choose'), 'скорость, %': speed * 100 }
    },
  },
  {
    name: 'AnimeGO сам включил следующую',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 3500, worst: 8000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{ taste: { pageNext: true } }, { taste: { pageNext: seed % 3 !== 0 } }], lengthOf('1') - 12)
      await stage.need(() => stage.a.site!.episode === '2', 'сайт не ушёл на следующую', 25_000)
      const took = await stage.need(() => on(stage, '2'), 'следующая не пошла', 15_000)
      await stage.wait(8000)
      check(on(stage, '2'), 'перескочили лишнюю серию', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'плеер не смог, сайт сам ушёл на другой',
    seeds: 100,
    limits: { 'вместе через, мс': { usual: 7000, worst: 12_000 }, 'смен плеера у первого': { worst: 1 }, 'смен плеера у второго': { worst: 3 } },
    async run(seed) {
      // Половина случаев это плеер, половина озвучка, у которой не работает ни один плеер.
      const dub = seed % 2 === 0
      const broken = dub ? ['aniboom', 'sibnet'] : ['aniboom']
      const stage = await onAnime(seed, [{}, { taste: { broken, marksBroken: false, siteSwitches: true } }], 300)
      const [a, b] = stage.tabs.map(tab => tab.animego.frameChanges.length) as [number, number]
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(1000)
      const took = await stage.need(() => stage.together(), 'не смотрят вместе', 20_000)
      await stage.wait(15_000)
      check(stage.together(), 'потом разошлись', stage)
      check(stage.a.site!.player === 'aniboom' && stage.b.site!.player === 'kodik', 'плеер перетянули', stage)
      return {
        'вместе через, мс': took + 1000,
        'смен плеера у первого': stage.a.animego.frameChanges.length - a,
        'смен плеера у второго': stage.b.animego.frameChanges.length - b,
      }
    },
  },
  {
    name: 'какой плеер берём вместо общего',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 27_000, worst: 32_000 }, 'смен плеера у второго': { worst: 2 } },
    async run(seed) {
      // Куда ушёл сам сайт, там и остаёмся. Если молчит и сайт, берём тот, что уже показывал кадры.
      const siteSwitches = seed % 2 === 0
      const stage = new Stage(seed, [{}, { taste: { broken: ['aniboom'], marksBroken: false, siteSwitches } }])
      const { a, b } = stage
      await stage.gather(ANIME)
      a.site!.pick('player', 'sibnet')
      await stage.need(() => b.site!.player === 'sibnet', 'второй не перешёл на Sibnet')
      await stage.wait(1500)
      a.click()
      await stage.need(() => stage.together(), 'не начали смотреть вместе')
      await stage.wait(3000)
      const changes = b.animego.frameChanges.length
      a.site!.pick('player', 'aniboom')
      await stage.wait(1000)
      const took = await stage.need(() => stage.together(), 'не смотрят вместе', 35_000)
      await stage.wait(8000)
      check(stage.together() && b.site!.player === (siteSwitches ? 'kodik' : 'sibnet'), 'плеер не тот', stage)
      return { 'вместе через, мс': took + 1000, 'смен плеера у второго': b.animego.frameChanges.length - changes }
    },
  },
  {
    name: 'человек ушёл с плеера, который у него молчит, это личное',
    seeds: 60,
    limits: { 'вместе через, мс': { worst: 5000 }, 'смен плеера у первого': { worst: 1 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { broken: ['aniboom'], marksBroken: false } }], 300)
      const { a, b, sim } = stage
      const changes = a.animego.frameChanges.length
      a.site!.pick('player', 'aniboom')
      await stage.need(() => b.site!.player === 'aniboom', 'второй не перешёл на AniBoom')
      await stage.wait(sim.between(10_000, 15_000))
      b.site!.pick('player', 'kodik')
      const took = await stage.need(() => stage.together(), 'не смотрят вместе')
      await stage.wait(5000)
      check(stage.together() && a.site!.player === 'aniboom' && b.site!.player === 'kodik', 'плееры не те', stage)
      return { 'вместе через, мс': took, 'смен плеера у первого': a.animego.frameChanges.length - changes }
    },
  },
  {
    name: 'передумал насчёт плеера, пока тот грузился, а потом его выбрали снова',
    seeds: 60,
    limits: { 'вместе через, мс': { worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { a, b, sim } = stage
      a.site!.pick('player', 'aniboom')
      await stage.need(() => b.animego.frame?.look().canStart === false, 'второй не перешёл на AniBoom')
      await stage.wait(sim.between(50, 300))
      check(!b.video, 'плеер уже показывает', stage)
      b.site!.pick('player', 'kodik')
      await stage.wait(500)
      await stage.need(() => stage.together() && a.site!.player === 'kodik', 'не вернулись на Kodik')
      await stage.wait(3000)
      const start = sim.now
      a.site!.pick('player', 'aniboom')
      await stage.wait(500)
      await stage.need(() => stage.together(), 'не смотрят вместе')
      check(b.site!.player === 'aniboom', 'второй остался на другом плеере', stage)
      return { 'вместе через, мс': sim.now - start }
    },
  },
  {
    name: 'запасной плеер, который человек выбрал сам, помним и после перезагрузки',
    seeds: 60,
    limits: { 'вместе через, мс': { worst: 8000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { broken: ['aniboom'] } }], 300)
      const { a, b, sim } = stage
      a.site!.pick('player', 'aniboom')
      await stage.wait(1000)
      await stage.need(() => stage.together(), 'не смотрят вместе')
      b.site!.pick('player', 'sibnet')
      await stage.wait(1000)
      await stage.need(() => stage.together() && a.site!.player === 'aniboom', 'выбор второго переключил комнату')
      await stage.wait(3000)
      const start = sim.now
      b.reload()
      await stage.wait(1000)
      await stage.need(() => stage.together(), 'после перезагрузки не вместе')
      const took = sim.now - start
      check(b.site!.player === 'sibnet' && a.site!.player === 'aniboom', 'плееры не те', stage)
      return { 'вместе через, мс': took }
    },
  },
  {
    name: 'серию выбрал тот, у кого общего плеера нет',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 3000, worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { missing: ['sibnet'] } }], 300)
      const { a, b } = stage
      a.site!.pick('player', 'sibnet')
      await stage.wait(1000)
      await stage.need(() => stage.together(), 'не смотрят вместе')
      await stage.wait(3000)
      b.site!.pick('episode', '2')
      const took = await stage.need(() => on(stage, '2'), 'серия не пошла')
      await stage.wait(3000)
      check(on(stage, '2') && a.site!.player === 'sibnet', 'его замена стала общей', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'серию и озвучку выбрали сразу друг за другом',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 3500, worst: 6000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      const start = sim.now
      a.site!.pick('episode', '2')
      await stage.wait(sim.between(150, 600))
      b.taste.siteDelay = () => 800
      sim.pick([a, b]).site!.pick('dub', 'studio')
      await stage.need(() => on(stage, '2') && stage.tabs.every(tab => tab.site!.dub === 'studio'), 'серия не пошла')
      return { 'обе идут, мс': sim.now - start }
    },
  },
  {
    name: 'озвучку выбрал один, а серию в тот же миг другой',
    seeds: 150,
    limits: { 'обе идут, мс': { usual: 3500, worst: 7000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      const start = sim.now
      b.site!.pick('dub', 'studio')
      // Весть об озвучке как раз дошла до первого.
      await stage.wait(sim.between(36, 46))
      a.site!.pick('episode', '2')
      await stage.need(() => on(stage, '2') && stage.tabs.every(tab => tab.site!.dub === 'studio'), 'серия не пошла')
      return { 'обе идут, мс': sim.now - start }
    },
  },
  {
    name: 'YummyAnime, в другом плеере этой озвучки нет',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 3500, worst: 6000 } },
    async run(seed) {
      // Каждому плеер предлагает свою замену, общей станет та, что у выбравшего.
      const stage = await watch(seed, YUMMY, [{ taste: { secondPlayer: true } }, { taste: { secondPlayer: true, favourite: -1 } }])
      const { a, b, sim } = stage
      const start = sim.now
      a.site!.pick('player', 'alloha')
      await stage.wait(1000)
      await stage.need(() => stage.together() && stage.tabs.every(tab => tab.site!.player === 'alloha'), 'второй плеер не пошёл')
      const took = sim.now - start
      await stage.wait(3000)
      check(stage.together() && a.site!.dub === 'studio' && b.site!.dub === 'studio', 'озвучки разные', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'озвучка не работает у второго, сайт ушёл на другую',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 9000, worst: 16_000 }, 'смен плеера у второго': { worst: 4 } },
    async run(seed) {
      const stage = await onAnime(seed, [{}, { taste: { siteSwitches: true, marksBroken: false } }], 300)
      const changes = stage.b.animego.frameChanges.length
      // У озвучки dream плееры aniboom и kodik, и у второго она вся лежит.
      stage.b.taste.broken = ['aniboom', 'kodik']
      stage.a.site!.pick('dub', 'dream')
      await stage.need(() => stage.b.site!.dub !== 'dream' && stage.b.animego.frameChanges.length > changes + 2, 'сайт не ушёл с озвучки', 15_000)
      stage.b.taste.broken = []
      const took = await stage.need(() => stage.together(), 'не смотрят вместе', 20_000)
      await stage.wait(15_000)
      check(stage.together() && stage.a.site!.dub === 'dream', 'озвучку перетянули', stage)
      return { 'вместе через, мс': took, 'смен плеера у второго': stage.b.animego.frameChanges.length - changes }
    },
  },
  {
    name: 'лента серий длинная, полного списка нет',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 3000, worst: 6000 }, 'первый ждал, мс': { worst: 10_500 } },
    async run(seed) {
      const stage = await onAnime(seed, [{ taste: { longList: true } }, { taste: { longList: true, missing: ['9'] } }], 100)
      let start = stage.sim.now
      stage.a.site!.pick('episode', '7')
      await stage.need(() => on(stage, '7'), 'серия не пошла')
      const took = stage.sim.now - start
      await stage.wait(3000)
      start = stage.sim.now
      // Этой серии у второго нет, но узнать об этом можно, только попробовав.
      stage.a.site!.pick('episode', '9')
      await stage.need(() => stage.a.plays() && stage.a.site!.videoOf === '9' && stage.a.second > 0.5, 'первый не пошёл')
      const alone = stage.sim.now - start
      await stage.need(() => stage.b.view.need?.what === 'pick', 'нет просьбы выбрать руками', 15_000)
      await stage.wait(5000)
      check(stage.a.plays(), 'первого остановили', stage)
      return { 'обе идут, мс': took, 'первый ждал, мс': alone }
    },
  },
  {
    name: 'Кинопоиск, ушёл на следующую с титров',
    seeds: 100,
    limits: { 'обе идут, мс': { usual: 5000, worst: 9000 }, 'движок жал меню': { worst: 0 } },
    async run(seed) {
      const knows = seed % 2 === 0
      const stage = await watch(seed, KINO, [{ taste: { knowsCredits: knows } }, { taste: { knowsCredits: knows } }], lengthOf('3') - 80)
      await stage.wait(stage.sim.between(6000, 15_000))
      const both = seed % 4 < 2
      const over = (tab: Tab) => (tab.site as Kinopoisk).creditsOver()
      over(stage.a)
      if (both) stage.sim.after(stage.sim.between(0, 600), () => over(stage.b))
      const start = stage.sim.now
      await stage.need(() => on(stage, '4'), 'следующая не пошла', 15_000)
      const took = stage.sim.now - start
      check(stage.a.second < 8, 'началась не с начала', stage)
      await stage.wait(6000)
      check(on(stage, '4'), 'перескочили лишнюю серию', stage)
      return { 'обе идут, мс': took, 'движок жал меню': both ? stage.count('choose') : 0 }
    },
  },
  {
    name: 'прошлая серия доиграла сама, потом выбрали следующую',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 3000, worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, lengthOf('1') - 10)
      await stage.need(() => stage.tabs.every(tab => tab.video!.ended), 'серия не кончилась', 20_000)
      await stage.wait(5000)
      const start = stage.sim.now
      stage.b.site!.pick('episode', '2')
      await stage.need(() => on(stage, '2'), 'серия не пошла сама')
      return { 'обе идут, мс': stage.sim.now - start }
    },
  },
  {
    name: 'серию выбрали на паузе, потом нажали пуск',
    seeds: 60,
    limits: { 'обе идут после пуска, мс': { usual: 2500, worst: 5000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      stage.a.click()
      await stage.wait(2000)
      stage.b.site!.pick('episode', '2')
      await stage.wait(4000)
      check(stage.tabs.every(tab => tab.site!.episode === '2' && !tab.plays()), 'серия пошла без пуска', stage)
      const start = stage.sim.now
      stage.a.click()
      await stage.need(() => on(stage, '2'), 'серия не пошла')
      const took = stage.sim.now - start
      await stage.wait(4000)
      check(on(stage, '2'), 'разошлись', stage)
      return { 'обе идут после пуска, мс': took }
    },
  },
]
