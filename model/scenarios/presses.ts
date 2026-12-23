// Нажатия на плеере. Дошло, сошлось, ничего не пропало и не отменилось.
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { ANIME, check, jerks, KINO, on, onAnime, stops, type Scenario } from './common'

/**
 * Плеер Yummy. После перемотки останавливает видео сам, пока нет места или отдельной дорожки озвучки, а пуск в это время
 * отменяет в тот же миг. Когда всё готово, пускает видео сам, но порой об этом забывает. Щелчок он сверяет со своим
 * признаком «идёт», и если видео пустили мимо кнопки, первый щелчок пропадает.
 */
function likeYummy({ sim, video, animego }: Tab, stopsOnSeek = true): void {
  const it = video!
  let plays = !it.paused
  let soughtAt = 0
  let soundAt = 0
  const isReady = () => !it.seeking && it.readyState >= 3 && sim.now >= soundAt
  const start = () => {
    plays = true
    void it.play()
    if (isReady()) return
    it.pause()
    plays = sim.random() < 0.7
  }
  const stop = () => {
    plays = false
    it.pause()
  }
  it.addEventListener('seeking', () => {
    soughtAt = it.history.at(-1)!.at
    if (stopsOnSeek) it.pause()
  })
  it.addEventListener('seeked', () => {
    // Рядом с прежним местом дорожка уже скачана.
    const cold = sim.now - soughtAt > 40
    soundAt = sim.now + (!cold ? sim.between(1, 60) : sim.random() < 0.7 ? sim.between(20, 300) : sim.between(300, 600))
    sim.after(soundAt - sim.now, () => plays && isReady() && void it.play())
  })
  const frame = animego.frame!
  const toggle = () => {
    Object.assign(frame, { clicking: false })
    if (it.paused) start()
    else if (plays) stop()
    else plays = true
  }
  Object.assign(frame, { play: () => it.paused && start(), pause: stop, toggle })
}

/** Все переходят на AniBoom. */
async function toAniboom(stage: Stage): Promise<void> {
  stage.a.site!.pick('player', 'aniboom')
  await stage.wait(500)
  await stage.need(() => stage.together(), 'не пошли на AniBoom')
  await stage.wait(4000)
}

/** Скорость у всех такая. Разницу до 5 % вносит сама подстройка. */
export const goAt = (stage: Stage, speed: number): boolean => stage.tabs.every(tab => Math.abs(tab.video!.playbackRate / speed - 1) < 0.055)

export const presses: Scenario[] = [
  {
    name: 'пауза и пуск',
    seeds: 100,
    limits: { 'пауза дошла, мс': { worst: 60 }, 'пуск дошёл, мс': { worst: 60 }, 'разница на паузе, с': { worst: 0.12 } },
    async run(seed) {
      const stage = await onAnime(seed)
      await stage.toggle(stage.a)
      const paused = await stage.need(() => stage.b.video!.paused, 'второй не встал')
      await stage.wait(600)
      const gap = stage.gap()
      await stage.wait(1000)
      await stage.toggle(stage.b)
      const played = await stage.need(() => !stage.a.video!.paused, 'первый не пошёл')
      await stage.wait(1500)
      check(stage.together(), 'после пуска не вместе', stage)
      return { 'пауза дошла, мс': paused, 'пуск дошёл, мс': played, 'разница на паузе, с': gap }
    },
  },
  {
    name: 'пауза и пуск с наушников',
    seeds: 60,
    limits: { 'пауза дошла, мс': { worst: 100 }, 'пуск дошёл, мс': { worst: 100 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.b.mediaKey()
      const paused = await stage.need(() => stage.a.video!.paused, 'первый не встал')
      await stage.wait(1500)
      stage.a.mediaKey()
      const played = await stage.need(() => !stage.b.video!.paused, 'второй не пошёл')
      await stage.wait(1500)
      check(stage.together(), 'после пуска не вместе', stage)
      return { 'пауза дошла, мс': paused, 'пуск дошёл, мс': played }
    },
  },
  {
    name: 'двойное нажатие на весь экран',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 400, worst: 1500 } },
    async run(seed) {
      const stage = await onAnime(seed)
      stage.a.click()
      await stage.wait(stage.sim.between(90, 280))
      stage.a.click()
      const took = await stage.need(() => stage.together(), 'не пошли дальше вместе')
      await stage.wait(2000)
      check(stage.together(), 'разошлись', stage)
      return { 'вместе через, мс': took }
    },
  },
  {
    name: 'сам нажал пуск и почти сразу паузу',
    seeds: 120,
    limits: { 'пауза потерялась': { worst: 0 } },
    async run(seed) {
      // Видео на самой странице, браузер не дал ему начать без нажатия. Или заставка, за которой видео ещё грузится,
      // тогда человек в комнате пока один, иначе его плеер подождал бы друга.
      const plain = seed % 2 === 0
      const stage = new Stage(seed, plain ? [{ taste: { soundAllowed: false } }, { taste: { soundAllowed: false } }] : [{}])
      const { a, sim } = stage
      await stage.gather(plain ? KINO : ANIME)
      await stage.wait(1500)
      check(!a.plays(), 'видео пошло само', stage)
      a.click()
      if (plain) await stage.wait(sim.between(120, 1100))
      else {
        await stage.need(() => a.plays(), 'серия не пошла')
        await stage.wait(sim.between(450, 1100))
      }
      a.click()
      await stage.wait(1500)
      const lost = stage.tabs.some(tab => tab.video && !tab.video.paused)
      await stage.wait(1500)
      return { 'пауза потерялась': Number(lost || a.view.state !== 'paused') }
    },
  },
  {
    name: 'перемотка',
    seeds: 100,
    limits: { 'вместе через, мс': { usual: 400 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const to = seed % 2 ? stage.a.second + 10 : stage.sim.between(100, 1200)
      stage.a.seek(to)
      const took = await stage.need(() => stage.gap() < 0.15 && stage.together() && Math.abs(stage.b.second - to) < 5, 'не сошлись')
      return { 'вместе через, мс': took }
    },
  },
  {
    name: 'ползунок и стрелки',
    seeds: 60,
    limits: { 'вместе через, мс': { usual: 500 }, 'перемоток у второго': { worst: 3 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const start = stage.sim.now
      let to = 0
      if (seed % 2) {
        const points = Array.from({ length: 12 }, (_, i) => 200 + i * 15)
        await stage.a.drag(points)
        to = points.at(-1)!
      } else {
        for (let i = 0; i < 4; i++) {
          stage.a.arrow(5)
          await stage.wait(90)
        }
        to = stage.a.second
      }
      const took = await stage.need(() => stage.together() && Math.abs(stage.b.second - to) < 4, 'не сошлись')
      return { 'вместе через, мс': took, 'перемоток у второго': stage.b.video!.history.filter(entry => entry.what === 'seek' && entry.at > start).length }
    },
  },
  {
    name: 'AniBoom, щелчок по полосе времени',
    seeds: 80,
    limits: { 'вместе через, мс': { worst: 4000 }, 'лишних нажатий': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      const { sim, a, b } = stage
      a.site!.pick('player', 'aniboom')
      await stage.need(() => stage.together() && stage.tabs.every(tab => tab.site!.player === 'aniboom'), 'не пошли на AniBoom')
      await stage.wait(4000)
      const { acts } = stage.server
      const pressed = acts.length
      const to = sim.between(300, 1000)
      a.seek(to)
      const took = await stage.need(() => stage.together() && Math.abs(a.second - to) < 6, 'не сошлись', 8000)
      await stage.wait(2000)
      check(stage.together(), 'встали потом', stage)
      b.seek(to + 200)
      await stage.need(() => stage.together() && a.second > to + 199, 'первый не пошёл за вторым', 8000)
      return { 'вместе через, мс': took, 'лишних нажатий': acts.length - pressed - 2 }
    },
  },
  {
    name: 'ползунок придержали, а на отпускании плеер поставил место чуть дальше',
    seeds: 60,
    limits: { 'мимо места, с': { worst: 0.3 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 100)
      const { sim, a } = stage
      a.taste.net.delay = () => sim.between(400, 900)
      const to = sim.between(500, 800)
      await a.drag([200, 300, to])
      a.site!.playerDoc!.touch('down')
      await stage.wait(300)
      a.site!.playerDoc!.touch('up')
      const last = to + sim.between(0.5, 2)
      a.video!.currentTime = last
      await stage.need(() => stage.together() && a.second > last - 0.3, 'место не то')
      const sought = stage.server.acts.filter(deed => deed.do === 'seek').at(-1)!
      return { 'мимо места, с': Math.abs(sought.to - last) }
    },
  },
  {
    name: 'час без нажатий',
    seeds: 4,
    limits: { 'в среднем, с': { worst: 0.06 }, '95 % времени, с': { worst: 0.12 }, 'видимых рывков': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed)
      // Серия короче часа, поэтому берём длинный фильм.
      for (const tab of stage.tabs) tab.video!.duration = 5000
      const from = stage.sim.now
      const gaps: number[] = []
      for (let i = 0; i < 3600; i++) {
        await stage.wait(1000)
        gaps.push(stage.gap())
      }
      gaps.sort((x, y) => x - y)
      return {
        'в среднем, с': gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length,
        '95 % времени, с': gaps[Math.floor(gaps.length * 0.95)]!,
        'видимых рывков': jerks(stage.a, from) + jerks(stage.b, from),
      }
    },
  },
  {
    name: 'двое действуют одновременно',
    seeds: 300,
    limits: { 'сошлись через, мс': { worst: 3000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      const paused = seed % 3 === 0
      if (paused) {
        a.click()
        await stage.wait(2000)
      }
      const toggle = (tab: Tab) => tab.click()
      const deeds: { seek: number | null }[] = []
      const act = (tab: Tab) => {
        if (sim.random() < 0.5) {
          toggle(tab)
          deeds.push({ seek: null })
        } else {
          const to = sim.random() < 0.5 ? tab.second + 5 : sim.between(100, 1000)
          tab.seek(to)
          deeds.push({ seek: to })
        }
      }
      const first = sim.pick([a, b])
      act(first)
      // Кто был раньше, если между нажатиями пара миллисекунд, не знает никто.
      await stage.wait(sim.between(5, 300))
      act(first === a ? b : a)
      const toggled = deeds.some(deed => deed.seek === null)
      const mustPlay = toggled ? paused : !paused
      const sought = deeds.filter(deed => deed.seek !== null).at(-1)?.seek
      const done = () => {
        const near = sought === undefined || Math.abs(a.second - sought!) < (mustPlay ? 5 : 0.8)
        return near && (mustPlay ? stage.together() : stage.allPaused())
      }
      const took = await stage.need(done, `нажатие пропало, ждали ${mustPlay ? 'пуск' : 'паузу'} и секунду ${sought ?? 'прежнюю'}`, 6000)
      await stage.wait(3000)
      check(mustPlay ? stage.together() : stage.allPaused(), 'разошлись потом', stage)
      return { 'сошлись через, мс': took }
    },
  },
  {
    name: 'перемотал и тут же нажал паузу или пуск',
    seeds: 120,
    limits: { 'сошлись через, мс': { worst: 3000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a } = stage
      const paused = seed % 3 === 0
      if (paused) {
        await stage.toggle(a)
        await stage.wait(2000)
      }
      const byKeys = seed % 4 < 2
      const to = byKeys ? a.second + 5 : sim.between(100, 1000)
      if (byKeys) a.arrow(5)
      else a.seek(to)
      await stage.wait(sim.between(60, 600))
      if (byKeys) a.space()
      else a.click()
      const done = () => Math.abs(a.second - to) < 4 && (paused ? stage.together() : stage.allPaused())
      const took = await stage.need(done, `нажатие пропало, ждали ${paused ? 'пуск' : 'паузу'}`, 6000)
      await stage.wait(3000)
      check(paused ? stage.together() : stage.allPaused(), 'нажатие отменилось', stage)
      return { 'сошлись через, мс': took }
    },
  },
  {
    name: 'плеер встаёт после перемотки сам, а человек тут же нажал паузу или пуск',
    seeds: 120,
    limits: { 'сошлись через, мс': { worst: 3000 } },
    async run(seed) {
      const taste = { clickDelay: 250 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a } = stage
      const paused = seed % 3 === 0
      if (paused) {
        await stage.toggle(a)
        await stage.wait(2000)
      }
      for (const tab of stage.tabs) likeYummy(tab)
      for (const tab of stage.tabs) tab.taste.net.delay = () => (seed % 2 ? sim.between(200, 600) : sim.between(30, 90))
      const to = sim.between(500, 1000)
      a.seek(to)
      await stage.wait(sim.between(60, 1000))
      a.click()
      const done = () => Math.abs(a.second - to) < 4 && (paused ? stage.together() : stage.allPaused())
      await stage.wait(400)
      const took = await stage.need(done, `нажатие пропало, ждали ${paused ? 'пуск' : 'паузу'}`, 6000)
      await stage.wait(3000)
      check(paused ? stage.together() : stage.allPaused(), 'нажатие отменилось', stage)
      return { 'сошлись через, мс': took + 400 }
    },
  },
  {
    name: 'плеер встаёт после перемотки сам, а человек нажал дважды',
    seeds: 40,
    limits: { 'пропало из восьми': { worst: 1 } },
    async run(seed) {
      const taste = { clickDelay: 250 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a } = stage
      for (const tab of stage.tabs) likeYummy(tab)
      for (const tab of stage.tabs) tab.taste.net.delay = () => sim.between(200, 600)
      let lost = 0
      for (let i = 0; i < 8; i++) {
        const { paused } = a.video!
        a.seek(sim.between(500, 1000))
        await stage.wait(sim.between(100, 500))
        a.click()
        await stage.wait(sim.between(300, 900))
        a.click()
        await stage.wait(4000)
        // Второе нажатие изредка пропадает, см. слабые места в DESIGN.md.
        if (a.video!.paused !== paused) lost++
        check(stage.allPaused() || stage.together(), 'разошлись', stage)
        if (i === 3) await stage.toggle(a)
        await stage.wait(2000)
      }
      return { 'пропало из восьми': lost }
    },
  },
  {
    name: 'друг перемотал и поставил паузу, а человек вскоре пустил',
    seeds: 100,
    limits: { 'пошли, мс': { worst: 1500 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      a.taste.net.delay = () => sim.between(300, 600)
      a.seek(sim.between(500, 1000))
      await stage.wait(sim.between(200, 500))
      a.click()
      await stage.need(() => b.view.state === 'paused', 'второй не увидел паузу', 3000)
      await stage.wait(sim.between(400, 1000))
      b.click()
      const took = await stage.need(() => stage.together(), 'пуск пропал', 5000)
      await stage.wait(2000)
      check(stage.together(), 'пуск отменился', stage)
      return { 'пошли, мс': took }
    },
  },
  {
    name: 'щёлкнул по видео и тут же по полосе времени, потом ещё раз по видео',
    seeds: 120,
    limits: { 'сошлись через, мс': { worst: 3000 } },
    async run(seed) {
      // Kodik отвечает на первый щелчок через четверть секунды, когда видео уже перемотано.
      const taste = { clickDelay: 250 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a } = stage
      const paused = seed % 3 === 0
      if (paused) {
        await stage.toggle(a)
        await stage.wait(2000)
      }
      const twice = seed % 2 === 0
      const to = sim.between(100, 1000)
      a.click()
      await stage.wait(sim.between(60, 240))
      a.seek(to)
      if (twice) {
        await stage.wait(sim.between(150, 500))
        a.click()
      }
      const plays = paused !== twice
      const done = () => Math.abs(a.second - to) < 4 && (plays ? stage.together() : stage.allPaused())
      await stage.wait(700)
      const took = await stage.need(done, `ждали ${plays ? 'пуск' : 'паузу'}`, 6000)
      await stage.wait(3000)
      check(plays ? stage.together() : stage.allPaused(), 'нажатие отменилось', stage)
      return { 'сошлись через, мс': took + 700 }
    },
  },
  {
    name: 'один щёлкнул по видео, другой в тот же миг перемотал, а плеер спрятал ответ на щелчок',
    seeds: 100,
    limits: { 'сошлись через, мс': { worst: 3000 } },
    async run(seed) {
      const taste = { clickDelay: 250 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a, b } = stage
      const paused = seed % 3 === 0
      if (paused) {
        await stage.toggle(a)
        await stage.wait(2000)
      }
      for (const tab of stage.tabs) tab.taste.net.delay = () => (seed % 2 ? sim.between(200, 600) : sim.between(30, 90))
      for (const tab of stage.tabs) likeYummy(tab)
      const to = sim.between(500, 1000)
      a.seek(to)
      await stage.wait(sim.between(0, 180))
      b.click()
      const done = () => Math.abs(b.second - to) < 4 && (paused ? stage.together() : stage.allPaused())
      const took = await stage.need(done, `нажатие пропало, ждали ${paused ? 'пуск' : 'паузу'}`, 6000)
      await stage.wait(3000)
      check(paused ? stage.together() : stage.allPaused(), 'нажатие отменилось', stage)
      return { 'сошлись через, мс': took }
    },
  },
  {
    name: 'плеер отложил пуск после чужой перемотки, а потом человек щёлкнул',
    seeds: 100,
    limits: { 'вместе после перемотки, мс': { usual: 1000, worst: 2500 }, 'пауза дошла, мс': { worst: 60 } },
    async run(seed) {
      const stage = await onAnime(seed, [{ taste: { clickDelay: 250 } }, { taste: { clickDelay: 250 } }], 200)
      const { sim, a, b } = stage
      for (const tab of stage.tabs) likeYummy(tab)
      const to = sim.between(500, 1000)
      a.seek(to)
      const took = await stage.need(() => stage.together() && Math.abs(b.second - to) < 5, 'не сошлись')
      await stage.wait(sim.between(1500, 4000))
      check(stage.together(), 'разошлись', stage)
      await stage.toggle(b)
      return { 'вместе после перемотки, мс': took, 'пауза дошла, мс': await stage.need(() => a.video!.paused, 'пауза не дошла', 2000) }
    },
  },
  {
    name: 'плеер встаёт, пока тянут ползунок, а отпустили - сначала идёт, потом перематывает',
    seeds: 80,
    limits: { 'вместе через, мс': { worst: 3000 }, 'второй вставал, пока тянули': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { sim, a, b } = stage
      for (const tab of stage.tabs) likeYummy(tab)
      const start = sim.now
      const doc = a.site!.playerDoc!
      doc.touch('down')
      a.video!.pause()
      await stage.wait(sim.between(100, 2500))
      const stopped = stops(b, start)
      doc.touch('up')
      void a.video!.play()
      await stage.wait(sim.between(1, 4))
      const to = sim.between(500, 1000)
      a.video!.currentTime = to
      const took = await stage.need(() => stage.together() && Math.abs(b.second - to) < 5, 'не пошли дальше')
      await stage.wait(2000)
      check(stage.together(), 'разошлись', stage)
      return { 'вместе через, мс': took, 'второй вставал, пока тянули': stopped }
    },
  },
  {
    name: 'плеер отменил пуск движка, а человек в это время трогал громкость',
    seeds: 60,
    limits: { 'нажатий придумано': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { sim, a, b } = stage
      // Собственную остановку плеера в этот миг от щелчка не отличить, здесь её нет.
      likeYummy(b, false)
      const before = stage.server.acts.length
      for (let i = 0; i < 5; i++) {
        a.seek(sim.between(100, 1000))
        await stage.wait(sim.between(100, 500))
        b.site!.playerDoc!.tap()
        await stage.need(() => stage.together(), 'не сошлись')
        await stage.wait(2000)
      }
      return { 'нажатий придумано': stage.server.acts.length - before - 5 }
    },
  },
  {
    name: 'поставил паузу, пока место грузится, а плеер потом запустил видео сам',
    seeds: 100,
    limits: { 'оба встали, мс': { worst: 1500 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      b.taste.net.delay = () => sim.between(200, 500)
      const video = b.video!
      let wasPlaying = false
      video.addEventListener('seeking', () => (wasPlaying = !video.paused))
      // Пауза и пуск в одну и ту же миллисекунду со стороны не видны, такое совпадение пропускаем.
      const resume = () => wasPlaying && sim.now - video.touchedAt > 10 && void video.play()
      video.addEventListener('seeked', () => sim.after(30, resume))
      a.seek(sim.between(500, 1000))
      await stage.wait(sim.between(170, 500))
      b.click()
      const took = await stage.need(() => stage.allPaused(), 'пауза пропала', 5000)
      await stage.wait(3000)
      check(stage.allPaused(), 'пауза отменилась', stage)
      return { 'оба встали, мс': took }
    },
  },
  {
    name: 'перемотал туда, где у hls.js щель',
    seeds: 100,
    limits: { 'вместе через, мс': { usual: 900 }, 'лишних нажатий': { worst: 0 }, 'дёргало потом': { worst: 0 }, 'пошли после паузы, мс': { usual: 300, worst: 2000 } },
    async run(seed) {
      const taste = { sliced: true }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a, b } = stage
      const paused = seed % 2 === 0
      if (paused) {
        a.click()
        await stage.wait(1500)
      }
      const to = 6 * Math.round(sim.between(80, 200)) - sim.between(0.05, 0.55)
      const pressed = stage.server.acts.length
      a.seek(to)
      const near = () => stage.tabs.every(tab => Math.abs(tab.second - to) < (paused ? 0.7 : 4))
      const took = await stage.need(() => near() && (paused ? stage.allPaused() : stage.together()), 'не сошлись')
      await stage.wait(1000)
      const calm = sim.now
      await stage.wait(4000)
      check(paused ? stage.allPaused() : stage.together(), 'разошлись', stage)
      const numbers = { 'вместе через, мс': took, 'лишних нажатий': stage.server.acts.length - pressed - 1, 'дёргало потом': jerks(a, calm) + jerks(b, calm) }
      if (!paused) return { ...numbers, 'пошли после паузы, мс': 0 }
      // Секунда комнаты внутри щели, а стоят оба за ней. Нажавшего не должно унести на загрузку нового места.
      b.taste.net.delay = () => sim.between(1500, 2500)
      await stage.toggle(b)
      return { ...numbers, 'пошли после паузы, мс': await stage.need(() => stage.together(), 'не пошли') }
    },
  },
  {
    name: 'перемотал на паузе туда, где щель длиннее двух секунд',
    seeds: 100,
    limits: { 'оба готовы, мс': { usual: 900, worst: 1500 }, 'пошли после паузы, мс': { usual: 300, worst: 500 }, 'дёргало потом': { worst: 0 } },
    async run(seed) {
      const taste = { sliced: true, gap: 5 }
      // С триста второй секунды, чтобы пауза не пришлась ровно на стык кусков.
      const stage = await onAnime(seed, [{ taste }, { taste }], 302)
      const { sim, a } = stage
      await stage.toggle(a)
      await stage.wait(1500)
      const to = 6 * Math.round(sim.between(80, 200)) - sim.between(2.1, 4.9)
      a.seek(to)
      const ready = await stage.need(() => stage.tabs.every(tab => tab.second > to + 2 && tab.video!.readyState >= 3) && stage.allPaused(), 'застряли у щели', 8000)
      await stage.wait(1000)
      // Видно конец щели, с него и должно пойти.
      await stage.toggle(sim.pick(stage.tabs))
      const took = await stage.need(() => stage.together(), 'не пошли')
      const calm = sim.now
      await stage.wait(3000)
      check(stage.together(), 'разошлись', stage)
      return { 'оба готовы, мс': ready, 'пошли после паузы, мс': took, 'дёргало потом': stage.tabs.reduce((sum, tab) => sum + jerks(tab, calm), 0) }
    },
  },
  {
    name: 'перемотка на паузе, а чуть впереди лежит кусок не отсюда',
    seeds: 60,
    limits: { 'разница на паузе, с': { worst: 0.12 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      const { sim, a, b } = stage
      // Остался с прошлого раза, то же на слабой сети, о которой движок уже знает, или его докачали в миг перемотки.
      const [late, delay] = ([[0, 2500], [0, 4500], [100, 400]] as const)[seed % 3]!
      if (delay === 4500) {
        b.taste.net.delay = () => sim.between(3500, delay)
        a.seek(400)
        await stage.wait(1000)
        await stage.need(() => stage.together(), 'не сошлись после первой перемотки')
      }
      await stage.toggle(a)
      await stage.wait(1500)
      const to = sim.between(500, 900)
      const start = to + sim.between(1, 5)
      const video = b.video!
      const fresh = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(video), 'buffered')!.get!
      const old = { start: () => start, end: () => to + 20 }
      const seen = () => late === 0 || (Math.abs(b.second - to) < 0.01 && sim.now - video.touchedAt > late)
      Object.defineProperty(video, 'buffered', {
        get: () => {
          const now: TimeRanges = fresh.call(video)
          if (!seen()) return now
          const pick = (i: number) => (i < now.length ? now : old)
          return { length: now.length + 1, start: (i: number) => pick(i).start(i), end: (i: number) => pick(i).end(i) }
        },
      })
      if (delay !== 4500) b.taste.net.delay = () => sim.between(200, delay)
      a.seek(to)
      await stage.need(() => video.seeking, 'второй не перемотался')
      await stage.need(() => !video.seeking, 'место не загрузилось', delay + 1000)
      check(stage.allPaused() && Math.abs(b.second - to) < 0.12, 'второй встал не туда', stage)
      return { 'разница на паузе, с': stage.gap() }
    },
  },
  {
    name: 'поставил паузу, пока видео стояло у щели',
    seeds: 100,
    limits: { 'дёргало на паузе': { worst: 0 }, 'пуск дошёл, мс': { worst: 200 } },
    async run(seed) {
      const taste = { sliced: true, clickDelay: 0 }
      const stage = await onAnime(seed, [{ taste }, { taste }], 300)
      const { sim, a, b } = stage
      const late = seed % 2 ? 0 : sim.between(0, 240)
      a.seek(602)
      await stage.need(() => stage.together() && a.second > 602, 'не сошлись')
      await stage.need(() => a.video!.readyState < 3, 'до щели не дошли', 8000)
      await stage.wait(late)
      await stage.toggle(a)
      await stage.need(() => stage.tabs.every(tab => tab.video!.paused), 'не встали', 1000)
      await stage.wait(1000)
      const calm = sim.now
      await stage.wait(4000)
      const shakes = jerks(a, calm) + jerks(b, calm)
      await stage.toggle(b)
      const took = await stage.need(() => !a.video!.paused, 'пуск не дошёл', 3000)
      await stage.wait(1500)
      check(stage.together(), 'после пуска не вместе', stage)
      return { 'дёргало на паузе': shakes, 'пуск дошёл, мс': took }
    },
  },
  {
    name: 'сайт сам ставит паузу после перемотки',
    seeds: 60,
    limits: { 'комната встала': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 300)
      stage.a.seek(700)
      await stage.wait(300)
      // Плеер второго отвечает на чужую перемотку своей паузой.
      stage.b.video!.pause()
      await stage.need(() => stage.together(), 'не пошли дальше', 5000)
      await stage.wait(2000)
      const stopped = stage.a.video!.history.filter(entry => entry.what === 'pause' && entry.second > 699).length
      check(stage.together(), 'разошлись', stage)
      return { 'комната встала': stopped }
    },
  },
  {
    name: 'Кинопоиск, перемотка на паузе, плеер запускается сам',
    seeds: 100,
    limits: { 'разница на паузе, с': { worst: 0.12 } },
    async run(seed) {
      const stage = new Stage(seed)
      await stage.watching(KINO, 200)
      stage.a.click()
      await stage.wait(2000)
      stage.a.seek(stage.sim.between(300, 900))
      await stage.wait(6000)
      check(stage.allPaused(), 'комната поехала сама', stage)
      check(Math.abs(stage.a.second - stage.b.second) < 0.12, 'разошлись', stage)
      stage.b.click()
      await stage.need(() => stage.together(), 'не пошли', 5000)
      return { 'разница на паузе, с': stage.gap() }
    },
  },
  {
    name: 'перемотка на паузе, а через секунду плеер пускает видео сам',
    seeds: 80,
    limits: { 'разница на паузе, с': { worst: 0.12 }, 'пуск дошёл, мс': { worst: 200 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { sim, a, b } = stage
      await stage.toggle(a)
      await stage.wait(2000)
      // Так делает плеер Yummy, у того, кто перематывал, и у того, кого перемотал движок.
      for (const { video } of stage.tabs) {
        const wake = () => {
          video!.removeEventListener('seeked', wake)
          sim.after(sim.between(100, 1000), () => void video!.play().catch(() => {}))
        }
        video!.addEventListener('seeked', wake)
      }
      a.seek(sim.between(300, 900))
      await stage.wait(5000)
      check(stage.allPaused(), 'комната поехала сама', stage)
      const gap = stage.gap()
      await stage.toggle(b)
      const took = await stage.need(() => !a.video!.paused, 'пуск не дошёл')
      return { 'разница на паузе, с': gap, 'пуск дошёл, мс': took }
    },
  },
  {
    name: 'плеер сам останавливает видео на пару миллисекунд',
    seeds: 60,
    limits: { 'нажатий придумано': { worst: 0 }, 'пауза с наушников дошла, мс': { worst: 90 } },
    async run(seed) {
      const stage = await onAnime(seed)
      const { sim, a, b } = stage
      const before = stage.server.acts.length
      // Так плеер Yummy сводит картинку с отдельной дорожкой озвучки.
      for (let i = 0; i < 6; i++) {
        await stage.wait(sim.between(2000, 4000))
        const video = sim.pick(stage.tabs).video!
        video.pause()
        await stage.wait(sim.between(1, 8))
        void video.play()
      }
      await stage.wait(2000)
      const invented = stage.server.acts.length - before
      check(stage.together(), 'разошлись', stage)
      a.mediaKey()
      const took = await stage.need(() => b.video!.paused, 'пауза не дошла', 2000)
      return { 'нажатий придумано': invented, 'пауза с наушников дошла, мс': took }
    },
  },
  {
    name: 'скорость из меню плеера',
    seeds: 60,
    limits: { 'у второго через, мс': { worst: 100 }, 'разошлись, с': { worst: 0.15 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      // AniBoom, пока грузится, сам ставит скорость 0. Это не человек.
      if (seed % 2) await toAniboom(stage)
      stage.a.setSpeed(1.5)
      const took = await stage.need(() => Math.abs(stage.b.video!.playbackRate - 1.5) < 0.08, 'скорость не дошла', 3000)
      stage.b.seek(700)
      await stage.need(() => stage.together(), 'не сошлись после перемотки')
      await stage.wait(10_000)
      check(stage.tabs.every(tab => Math.abs(tab.video!.playbackRate - 1.5) < 0.08), 'скорость потерялась', stage)
      return { 'у второго через, мс': took, 'разошлись, с': stage.gap() }
    },
  },
  {
    name: 'скорость из меню туда и обратно',
    seeds: 60,
    limits: { 'обычная у обоих через, мс': { worst: 100 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      if (seed % 2) await toAniboom(stage)
      stage.a.setSpeed(1.5)
      await stage.need(() => goAt(stage, 1.5), 'скорость не дошла', 3000)
      await stage.wait(stage.sim.between(300, 6000))
      stage.a.setSpeed(1)
      const took = await stage.need(() => goAt(stage, 1), 'обычная скорость не вернулась', 3000)
      await stage.wait(5000)
      check(goAt(stage, 1) && stage.together(), 'обычная скорость не удержалась', stage)
      return { 'обычная у обоих через, мс': took }
    },
  },
  {
    name: 'держит кнопку, плеер ускоряет вдвое',
    seeds: 120,
    limits: { 'обычная у обоих через, мс': { worst: 100 }, 'разошлись, с': { worst: 0.15 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a, b, sim } = stage
      await toAniboom(stage)
      const ms = seed % 2 ? sim.between(310, 700) : sim.between(1000, 6000)
      const release = a.holdVideo()
      await stage.wait(ms)
      check(ms < 1000 || goAt(stage, 2), 'ускорились не оба', stage)
      release()
      const took = await stage.need(() => goAt(stage, 1), 'осталась двойная скорость', 3000)
      await stage.wait(4000)
      check(goAt(stage, 1) && stage.together(), 'обычная скорость не удержалась', stage)
      check(!b.video!.paused, 'второй встал', stage)
      return { 'обычная у обоих через, мс': took, 'разошлись, с': stage.gap() }
    },
  },
  {
    name: 'медленный щелчок на паузе, плеер ускоряет вдвое',
    seeds: 120,
    limits: { 'обычная у обоих через, мс': { worst: 100 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a, b, sim } = stage
      await toAniboom(stage)
      await stage.toggle(a)
      await stage.need(() => stage.allPaused(), 'не встали')
      await stage.wait(sim.between(500, 5000))
      const release = a.holdVideo()
      await stage.wait(sim.between(310, 1500))
      release()
      await stage.need(() => stage.allPaused(), 'пауза не вернулась', 3000)
      // Быстрее человек на чужую паузу не отвечает.
      await stage.wait(sim.between(500, 3000))
      await stage.toggle(seed % 2 ? a : b)
      const took = await stage.need(() => stage.together() && goAt(stage, 1), 'поехали не с обычной скоростью', 3000)
      await stage.wait(4000)
      check(goAt(stage, 1) && stage.together(), 'обычная скорость не удержалась', stage)
      return { 'обычная у обоих через, мс': took }
    },
  },
  {
    name: 'отпустил кнопку ускорения, пока плеер грузился',
    seeds: 60,
    // Пока плеер держит ноль, какую скорость он вернёт, не знает никто.
    limits: { 'обычная у обоих через, мс': { usual: 2500, worst: 4000 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a } = stage
      await toAniboom(stage)
      // Вдвое быстрее эта сеть не успевает, и видео встаёт прямо под нажатой кнопкой.
      Object.assign(a.taste.net, { speed: 1.3 })
      a.seek(700)
      await stage.wait(500)
      await stage.need(() => stage.together(), 'не сошлись после перемотки')
      await stage.wait(1500)
      const release = a.holdVideo()
      await stage.wait(400)
      await stage.need(() => a.video!.playbackRate === 0, 'плеер так и не встал на загрузку', 30_000)
      await stage.wait(stage.sim.between(0, 400))
      release()
      const took = await stage.need(() => goAt(stage, 1), 'осталась двойная скорость', 10_000)
      Object.assign(a.taste.net, { speed: 8 })
      await stage.wait(10_000)
      check(goAt(stage, 1) && stage.together(), 'обычная скорость не удержалась', stage)
      return { 'обычная у обоих через, мс': took }
    },
  },
  {
    name: 'плеер вернул скорость, а страница занята, и новость об этом опоздала',
    seeds: 60,
    limits: { 'обычная у обоих через, мс': { worst: 400 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a, sim } = stage
      await toAniboom(stage)
      const release = a.holdVideo()
      await stage.wait(sim.between(1000, 3000))
      a.taste.busy = () => sim.between(60, 250)
      release()
      const took = await stage.need(() => goAt(stage, 1), 'осталась двойная скорость', 3000)
      a.taste.busy = () => 0
      await stage.wait(4000)
      check(goAt(stage, 1) && stage.together(), 'обычная скорость не удержалась', stage)
      return { 'обычная у обоих через, мс': took }
    },
  },
  {
    name: 'плеер ускорял и вернул нашу подстройку вместо обычной скорости',
    seeds: 80,
    limits: { 'скорость потом, %': { worst: 0.5 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a, sim } = stage
      // Картинка замерла на миг, и движок догоняет скоростью. Её плеер и запомнит как прежнюю.
      a.video!.sleep(true)
      await stage.wait(700)
      a.video!.sleep(false)
      await stage.need(() => Math.abs(a.video!.playbackRate - 1) > 0.01, 'движок не догоняет', 3000)
      const release = a.holdVideo(true)
      await stage.wait(seed % 2 ? sim.between(400, 1500) : sim.between(4000, 8000))
      release()
      await stage.wait(20_000)
      check(stage.together(), 'разошлись', stage)
      return { 'скорость потом, %': Math.max(...stage.tabs.map(tab => Math.abs(tab.video!.playbackRate - 1))) * 100 }
    },
  },
  {
    name: 'следующая серия внутри плеера не меняет скорость комнаты',
    seeds: 60,
    limits: { 'смен скорости придумано': { worst: 0 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      const { a, sim } = stage
      await toAniboom(stage)
      a.setSpeed(1.5)
      await stage.need(() => goAt(stage, 1.5), 'скорость не дошла', 3000)
      await stage.wait(3000)
      const before = stage.count('speed')
      for (const tab of stage.tabs) Object.assign(tab.taste.net, { delay: () => sim.between(200, 3000) })
      a.animego.frame!.nextInside('2')
      await stage.need(() => on(stage, '2'), 'следующая не пошла')
      const invented = stage.count('speed') - before
      await stage.wait(5000)
      check(goAt(stage, 1.5) && stage.together(), 'скорость комнаты потерялась', stage)
      return { 'смен скорости придумано': invented }
    },
  },
  {
    name: 'пробел зажат на пять секунд',
    seeds: 40,
    limits: { 'сошлись через, мс': { worst: 1500 } },
    async run(seed) {
      const stage = await onAnime(seed, undefined, 200)
      for (let i = 0; i < 150; i++) {
        stage.a.site!.playerDoc!.touch('key')
        stage.a.mediaKey()
        await stage.wait(33)
      }
      const plays = !stage.a.video!.paused
      const took = await stage.need(() => (plays ? stage.together() : stage.allPaused()), 'не сошлись', 5000)
      await stage.wait(3000)
      check(plays ? stage.together() : stage.allPaused(), 'разошлись', stage)
      return { 'сошлись через, мс': took }
    },
  },
]
