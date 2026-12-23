// Редкие совпадения. Каждое держит одно свойство, которое остальные сценарии не заметили бы.
import { lengthOf } from '../world/doc'
import type { Tab } from '../world/tab'
import { Stage } from '../world/stage'
import { ADDRESS } from '../world/wires'
import { ANIME, check, jerks, KINO, on, onAnime, stops, watch, YUMMY, type Scenario } from './common'

const seeks = (tab: Tab, from: number): number => tab.video!.history.filter(entry => entry.what === 'seek' && entry.at >= from).length

export const corners: Scenario[] = [
  {
    name: 'пуск рукой, пока серия ещё грузится',
    seeds: 60,
    limits: { 'обе идут после загрузки, мс': { worst: 4000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.a.taste.net.delay = () => stage.sim.between(2500, 3500)
      stage.a.site!.pick('episode', '3')
      // Видео уже попросили играть, кадров всё нет, и человек жмёт на плеер ещё раз.
      await stage.need(() => stage.a.site!.videoOf === '3' && stage.a.video !== null && !stage.a.video.paused, 'плеер не попробовал играть')
      await stage.wait(stage.sim.between(900, 1800))
      stage.a.click()
      await stage.need(() => stage.a.video!.readyState >= 3, 'серия не загрузилась')
      const took = await stage.need(() => on(stage, '3'), 'пуск отменился')
      return { 'обе идут после загрузки, мс': took }
    },
  },
  {
    name: 'пуск рукой, а у второго серия грузится дольше',
    seeds: 60,
    limits: { 'остановок у нажавшего': { worst: 0 }, 'вместе через, мс': { worst: 12_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.b.taste.net.delay = () => stage.sim.between(1000, 4000)
      stage.a.site!.pick('episode', '3')
      const { frame } = stage.a.animego
      await stage.need(() => stage.a.animego.frame !== null && stage.a.animego.frame !== frame, 'фрейм не сменился')
      const start = stage.sim.now
      const canStart = () => stage.a.animego.frame!.look().canStart
      let byHand = false
      while (canStart()) {
        stage.a.click()
        byHand = !canStart()
        await stage.wait(5)
      }
      await stage.need(() => on(stage, '3'), 'второй не догнал')
      // Иногда движок успевает нажать раньше человека, тогда серия общим порядком ждёт второго.
      const stopped = byHand ? stage.a.video!.history.filter(entry => entry.what === 'pause' && entry.second > 0.1).length : 0
      return { 'остановок у нажавшего': stopped, 'вместе через, мс': stage.sim.now - start }
    },
  },
  {
    name: 'у второго новая серия не грузится совсем',
    seeds: 40,
    limits: { 'первый ждал, мс': { worst: 11_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.b.taste.net.delay = () => Infinity
      const start = stage.sim.now
      stage.a.site!.pick('episode', '2')
      await stage.need(() => stage.a.site!.videoOf === '2' && stage.a.plays() && stage.a.second > 0.5, 'первый не пошёл', 60_000)
      return { 'первый ждал, мс': stage.sim.now - start }
    },
  },
  {
    name: 'серия у второго открывается почти минуту, но плеер рабочий',
    seeds: 30,
    limits: { 'смен плеера у второго': { worst: 1 }, 'вместе после загрузки, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      Object.assign(stage.b.taste.net, { setup: 50_000, delay: () => 600, speed: 2 })
      const changes = stage.b.animego.frameChanges.length
      stage.a.site!.pick('episode', '2')
      await stage.need(() => stage.b.site!.videoOf === '2' && (stage.b.video?.readyState ?? 0) > 0, 'серия не открылась', 60_000)
      const took = await stage.need(() => on(stage, '2'), 'второй не догнал', 30_000)
      return { 'смен плеера у второго': stage.b.animego.frameChanges.length - changes, 'вместе после загрузки, мс': took }
    },
  },
  {
    name: 'видео у второго есть, но так и не загрузилось',
    seeds: 30,
    limits: { 'вместе на другом плеере, мс': { worst: 70_000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { b, sim } = stage
      const { net } = b.taste
      const isStuck = () => b.site!.player === 'kodik'
      // Не пришло совсем ничего, или пришёл один заголовок, и длина серии уже известна.
      if (seed % 2) net.delay = () => (isStuck() ? Infinity : sim.between(30, 90))
      else Object.defineProperty(net, 'speed', { get: () => (isStuck() ? 0 : 8) })
      stage.a.site!.pick('episode', '2')
      const took = await stage.need(() => on(stage, '2'), 'второй остался без серии', 90_000)
      check(stage.a.site!.player === 'kodik' && b.site!.player === 'aniboom', 'плееры не те', stage)
      return { 'вместе на другом плеере, мс': took }
    },
  },
  {
    name: 'кусок серии не пришёл, плеер ждёт его вечно',
    seeds: 40,
    limits: { 'второй догнал, мс': { worst: 16_000 }, 'остановок у первого': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { net } = stage.b.taste
      const { delay } = net
      net.delay = () => {
        net.delay = delay
        return Infinity
      }
      const start = stage.sim.now
      stage.a.seek(stage.sim.between(400, 900))
      await stage.wait(300)
      const took = await stage.need(() => stage.together(), 'второй завис насовсем', 40_000)
      return { 'второй догнал, мс': took + 300, 'остановок у первого': stops(stage.a, start) }
    },
  },
  {
    name: 'перемотал тот, у кого и сеть слабая, и сервер далеко',
    seeds: 60,
    limits: { 'лишних перемоток у него': { worst: 0 }, 'остановок у него': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, [{ road: { rtt: 900 } }, {}], 100)
      const { a } = stage
      a.taste.net.delay = () => stage.sim.between(1500, 3000)
      const start = stage.sim.now
      a.seek(stage.sim.between(500, 900))
      await stage.wait(300)
      await stage.need(() => a.plays(), 'не загрузилось')
      const moved = stage.sim.now
      await stage.need(() => stage.together(), 'не сошлись')
      await stage.wait(3000)
      return { 'лишних перемоток у него': seeks(a, start) - 1, 'остановок у него': stops(a, moved) }
    },
  },
  {
    name: 'перемотка меньше секунды',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 400, worst: 1000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const to = stage.a.second + stage.sim.pick([-1, 1]) * stage.sim.between(0.3, 0.9)
      stage.a.seek(to)
      const took = await stage.need(() => stage.together(0.1) && Math.abs(stage.b.second - to) < 1.5, 'не сошлись')
      return { 'вместе через, мс': took }
    },
  },
  {
    name: 'ползунок, плеер встаёт на паузу, пока его тянут',
    seeds: 60,
    limits: { 'второй встал, пока тянули': { worst: 0 }, 'вместе через, мс': { usual: 500, worst: 1500 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      const start = sim.now
      const doc = a.site!.playerDoc!
      doc.touch('down')
      a.video!.pause()
      for (let i = 0; i < 10; i++) {
        await stage.wait(60)
        a.video!.currentTime = 300 + i * 15
      }
      const stopped = stops(b, start)
      doc.touch('up')
      void a.video!.play()
      const took = await stage.need(() => stage.together() && b.second > 430, 'не сошлись')
      await stage.wait(2000)
      check(stage.together(), 'разошлись', stage)
      return { 'второй встал, пока тянули': stopped, 'вместе через, мс': took }
    },
  },
  {
    name: 'поставил паузу, пока его плеер чуть отставал',
    seeds: 40,
    limits: { 'перемоток у нажавшего': { worst: 0 }, 'разница на паузе, с': { worst: 0.12 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      // Картинка замерла на миг, и движок догоняет скоростью.
      b.video!.sleep(true)
      await stage.wait(sim.between(150, 400))
      b.video!.sleep(false)
      await stage.wait(200)
      const start = sim.now
      b.click()
      await stage.need(() => a.video!.paused, 'первый не встал')
      await stage.wait(1000)
      return { 'перемоток у нажавшего': seeks(b, start), 'разница на паузе, с': stage.gap() }
    },
  },
  {
    name: 'поставил паузу, а друг тут же выбрал другую серию',
    seeds: 60,
    limits: { 'серия пошла сама': { worst: 0 } },
    async run(seed) {
      const kino = seed % 2 === 0
      const stage = await watch(seed, kino ? KINO : ANIME, undefined, 100)
      const next = kino ? '4' : '2'
      await stage.toggle(stage.a)
      await stage.wait(stage.sim.between(100, 700))
      stage.b.site!.pick('episode', next)
      await stage.wait(6000)
      check(stage.tabs.every(tab => tab.site!.episode === next), 'серия не сменилась', stage)
      return { 'серия пошла сама': stage.tabs.filter(tab => tab.plays()).length }
    },
  },
  {
    name: 'перемотал прошлую серию, когда друг уже выбрал новую',
    seeds: 60,
    limits: { 'новая серия с начала, с': { worst: 3 } },
    async run(seed) {
      const stage = await onAnime(seed)
      // Перемотка уходит через 0,12 с тишины, и в пути её обгоняет чужой выбор.
      stage.b.seek(700)
      await stage.wait(stage.sim.between(70, 140))
      stage.a.site!.pick('episode', '2')
      await stage.need(() => on(stage, '2'), 'серия не пошла')
      return { 'новая серия с начала, с': stage.a.second }
    },
  },
  {
    name: 'серия кончилась, один выбрал другую, у второго плеер сам включил следующую',
    seeds: 80,
    limits: { 'обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await watch(seed, YUMMY, [{ taste: { autoNext: false } }, {}], lengthOf('1') - 12)
      await stage.need(() => stage.b.video!.ended, 'серия не кончилась', 20_000)
      await stage.wait(stage.sim.between(0, 260))
      stage.a.site!.pick('episode', '5')
      const took = await stage.need(() => on(stage, '5'), 'выбор человека пропал', 15_000)
      await stage.wait(6000)
      check(on(stage, '5'), 'серия сменилась ещё раз', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'плеер перенёс нашу подстройку скорости в новую серию',
    seeds: 60,
    limits: { 'скорость потом, %': { worst: 0.5 } },
    async run(seed) {
      const stage = await watch(seed, YUMMY, undefined, lengthOf('1') - 12)
      // Картинка второго замерла на полсекунды, и движок догоняет скоростью. Тут серия и кончилась.
      await stage.need(() => stage.b.second > lengthOf('1') - 4, 'до конца не дошли')
      stage.b.video!.sleep(true)
      await stage.wait(600)
      stage.b.video!.sleep(false)
      await stage.need(() => on(stage, '2'), 'следующая не пошла', 20_000)
      await stage.wait(20_000)
      return { 'скорость потом, %': Math.max(...stage.tabs.map(tab => Math.abs(tab.video!.playbackRate - 1))) * 100 }
    },
  },
  {
    name: 'плеер упрямо запускает видео на паузе',
    seeds: 40,
    limits: { 'пусков за десять секунд': { worst: 30 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b } = stage
      const video = b.video!
      video.addEventListener('pause', () => stage.sim.after(80, () => void video.play()))
      await stage.toggle(a)
      await stage.wait(200)
      const start = stage.sim.now
      await stage.wait(10_000)
      return { 'пусков за десять секунд': video.history.filter(entry => entry.what === 'play' && entry.at > start).length, 'первого дёрнуло': jerks(a, start) }
    },
  },
  {
    name: 'Кинопоиск, собственная кнопка плеера не сработала',
    seeds: 40,
    limits: { 'пауза дошла, мс': { worst: 700 }, 'пуск дошёл, мс': { worst: 700 } },
    async run(seed) {
      const stage = await watch(seed, KINO, undefined, 200)
      // Плеер нажатие запомнил, а видео не тронул.
      const site = stage.b.site as unknown as { shouldPlay: boolean; play(): void; pause(): void }
      site.play = () => void (site.shouldPlay = true)
      site.pause = () => void (site.shouldPlay = false)
      stage.a.click()
      const paused = await stage.need(() => stage.b.video!.paused, 'второй не встал')
      await stage.wait(1500)
      stage.a.click()
      const played = await stage.need(() => !stage.b.video!.paused, 'второй не пошёл')
      return { 'пауза дошла, мс': paused, 'пуск дошёл, мс': played }
    },
  },
  {
    name: 'AniBoom с рекламой, следующая серия кнопкой внутри плеера',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 22_000, worst: 30_000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(500)
      await stage.need(() => stage.together(), 'не пошли на AniBoom')
      await stage.wait(4000)
      for (const tab of stage.tabs) tab.taste.ads = [8000]
      const start = stage.sim.now
      stage.a.animego.frame!.nextInside('2')
      // Перед сменой серии плеер сам ставит прошлую на паузу. Комната из-за этого встать не должна.
      await stage.need(() => on(stage, '2'), 'серия не пошла сама', 60_000)
      return { 'обе идут, мс': stage.sim.now - start }
    },
  },
  {
    name: 'AniBoom, две следующие серии подряд, первая и загрузиться не успела',
    seeds: 60,
    limits: { 'обе идут, мс': { usual: 6000, worst: 12_000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      stage.a.site!.pick('player', 'aniboom')
      await stage.wait(500)
      await stage.need(() => stage.together(), 'не пошли на AniBoom')
      await stage.wait(4000)
      stage.a.taste.net.delay = () => 1500
      const { frame } = stage.a.animego
      frame!.nextInside('2')
      await stage.wait(stage.sim.between(700, 1500))
      frame!.nextInside('3')
      const took = await stage.need(() => on(stage, '3'), 'не сошлись на третьей', 30_000)
      await stage.wait(5000)
      check(on(stage, '3'), 'разошлись', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'сайт проглотил первое нажатие движка в меню',
    seeds: 40,
    limits: { 'меню второго, мс': { worst: 2500 }, 'обе идут, мс': { worst: 6000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const site = stage.b.animego
      const press = site.press.bind(site)
      let swallowed = false
      site.press = (part, key) => {
        if (swallowed) press(part, key)
        swallowed = true
      }
      stage.a.site!.pick('episode', '2')
      const menu = await stage.need(() => site.episode === '2', 'меню второго не сменилось')
      const took = await stage.need(() => on(stage, '2'), 'серия не пошла')
      return { 'меню второго, мс': menu, 'обе идут, мс': menu + took }
    },
  },
  {
    name: 'озвучка в меню сменилась, а плеер сайт оставил прежним',
    seeds: 40,
    limits: { 'снова вместе, мс': { worst: 8000 }, 'пауза дошла, мс': { worst: 60 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      for (const tab of stage.tabs) Object.assign(tab.site!, { newFrame: () => {} })
      stage.a.site!.pick('dub', 'studio')
      await stage.need(() => stage.b.site!.dub === 'studio', 'озвучка у второго не сменилась')
      const took = await stage.need(() => stage.tabs.every(tab => tab.view.state === 'together'), 'плеер так и не признали')
      await stage.wait(1500)
      await stage.toggle(stage.b)
      const paused = await stage.need(() => stage.a.video!.paused, 'пауза не дошла', 3000)
      return { 'снова вместе, мс': took, 'пауза дошла, мс': paused }
    },
  },
  {
    name: 'в новой озвучке нет общего плеера, а браузер тут же убил service worker',
    seeds: 60,
    limits: { 'плееры разные': { worst: 0 }, 'обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      a.site!.pick('player', 'sibnet')
      await stage.wait(6000)
      // Сайт автора поставит другой плеер, а сказать об этом сразу не выйдет, связь пропала вместе с worker.
      a.site!.pick('dub', 'dream')
      await stage.wait(sim.between(5, 300))
      a.browser.stopWorker()
      await stage.wait(3000)
      // После перезагрузки сайт второго сам встаёт на другой плеер, чем у первого.
      b.reload()
      await stage.wait(1500)
      const took = await stage.need(() => on(stage, '1') && b.site!.dub === 'dream', 'не сошлись')
      await stage.wait(5000)
      return { 'плееры разные': Number(a.site!.player !== b.site!.player), 'обе идут, мс': took + 1500 }
    },
  },
  {
    name: 'Кинопоиск, следующая серия уже скачана',
    seeds: 80,
    limits: { 'лишних перемоток': { worst: 0 }, 'обе идут, мс': { worst: 4000 } },
    async run(seed) {
      const stage = await watch(seed, KINO, undefined, 400)
      for (const { taste } of stage.tabs) {
        Object.assign(taste.net, { delay: () => 0, setup: 0 })
        taste.resume = () => 0
      }
      const start = stage.sim.now
      stage.a.site!.pick('episode', '4')
      await stage.need(() => on(stage, '4'), 'серия не пошла')
      const took = stage.sim.now - start
      await stage.wait(3000)
      const extra = stage.tabs.map(tab => tab.video!.history.filter(entry => entry.what === 'seek' && entry.at >= start && entry.second > 20).length)
      return { 'лишних перемоток': Math.max(...extra), 'обе идут, мс': took }
    },
  },
  {
    name: 'нажал в тот миг, когда браузер убил service worker',
    seeds: 60,
    limits: { 'нажатие дошло, мс': { worst: 1000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { a, b, sim } = stage
      const took: number[] = []
      for (let i = 0; i < 6; i++) {
        const paused = !b.video!.paused
        const kill = () => b.browser.stopWorker()
        // Нажатие уходит в умирающий канал или обгоняет в новом рассказ страницы о фильме.
        if (i % 2) sim.after(sim.between(1, 6), kill)
        else {
          kill()
          await stage.wait(sim.between(0, 12))
        }
        b.click()
        took.push(await stage.need(() => a.video!.paused === paused, 'нажатие пропало', 3000))
        await stage.wait(2500)
        check(paused ? stage.allPaused() : stage.together(), 'нажатие отменилось', stage)
      }
      return { 'нажатие дошло, мс': Math.max(...took) }
    },
  },
  {
    name: 'фрейм серии открылся в тот миг, когда браузер убил service worker',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { b, sim } = stage
      const { frame } = b.animego
      stage.a.site!.pick('episode', '2')
      while (b.animego.frame === null || b.animego.frame === frame) await stage.wait(1)
      // Скрипт фрейма уже поздоровался, а ответить ему некому.
      await stage.wait(sim.between(0, 4))
      b.browser.stopWorker()
      const took = await stage.need(() => on(stage, '2'), 'серия не пошла')
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'у второго забита отдача, до сервера дольше, чем обратно',
    seeds: 30,
    limits: { 'разница в среднем, с': { worst: 0.06 }, 'разница, 95 % времени, с': { worst: 0.12 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.b.road.queue = () => (stage.sim.random() < 0.4 ? 0 : stage.sim.between(100, 500))
      await stage.wait(20_000)
      const gaps: number[] = []
      for (let i = 0; i < 120; i++) {
        await stage.wait(500)
        gaps.push(stage.gap())
      }
      gaps.sort((x, y) => x - y)
      return { 'разница в среднем, с': gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length, 'разница, 95 % времени, с': gaps[Math.floor(gaps.length * 0.95)]! }
    },
  },
  {
    name: 'вкладка второго давно в фоне, сеть небыстрая, worker перезапускают',
    seeds: 40,
    limits: { 'догнал через, мс': { usual: 2000, worst: 4000 }, 'пауза после перезапуска, мс': { worst: 1000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { a, b, sim } = stage
      b.taste.net.delay = () => sim.between(200, 900)
      b.hide(60_000)
      await stage.wait(3000)
      const took: number[] = []
      for (let i = 0; i < 5; i++) {
        const to = sim.between(100, 1200)
        a.seek(to)
        took.push(await stage.need(() => stage.together() && Math.abs(b.second - to) < 8, 'второй не догнал', 15_000))
        await stage.wait(2000)
      }
      b.browser.stopWorker()
      await stage.wait(sim.between(20, 400))
      a.click()
      const paused = await stage.need(() => b.video!.paused, 'пауза не дошла', 5000)
      return { 'догнал через, мс': Math.max(...took), 'пауза после перезапуска, мс': paused }
    },
  },
  {
    name: 'сервер перезапустили, и он пока не принимает с этого адреса',
    seeds: 30,
    limits: { 'пауза после возвращения, мс': { worst: 60 }, 'картинка вставала': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      stage.server.restart()
      const { visitors } = stage.server.hall
      while (visitors.mayCreate(ADDRESS));
      await stage.wait(20_000)
      check(stage.tabs.every(tab => tab.view.link === 'lost'), 'сервер впустил раньше срока', stage)
      const stood = stops(stage.a, start) + stops(stage.b, start)
      await stage.need(() => stage.tabs.every(tab => tab.view.link === 'online'), 'не вернулись', 70_000)
      await stage.wait(3000)
      await stage.toggle(stage.a)
      const took = await stage.need(() => stage.b.video!.paused, 'пауза не дошла', 3000)
      return { 'пауза после возвращения, мс': took, 'картинка вставала': stood }
    },
  },
  {
    name: 'второй вошёл, пока у первого серия только грузится',
    seeds: 60,
    limits: { 'разница на старте, с': { worst: 0.5 }, 'пропустил, с': { worst: 0.5 } },
    async run(seed) {
      const stage = new Stage(seed)
      const { a, b, sim } = stage
      for (const tab of stage.tabs) {
        tab.open(ANIME)
        tab.activated = true
      }
      await stage.wait(1500)
      void a.site!.panel.create(a.name)
      await stage.need(() => a.view.code !== null, 'комната не создалась')
      a.taste.net.delay = b.taste.net.delay = () => sim.between(1500, 2500)
      a.click()
      await stage.wait(sim.between(0, 700))
      void b.site!.panel.join(a.view.code!, b.name)
      await stage.need(() => a.plays() && b.plays(), 'не пошли')
      return { 'разница на старте, с': stage.gap(), 'пропустил, с': b.second }
    },
  },
]
