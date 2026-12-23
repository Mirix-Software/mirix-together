// Обычные сайты, под которые отдельного кода нет. Серия в адресе страницы, два плеера рядом.
import { lengthOf } from '../world/doc'
import type { Kinopoisk, Serial, TwoPlayers } from '../world/sites'
import { Stage } from '../world/stage'
import type { Tab } from '../world/tab'
import { check, FILMS, jerks, KINO, on, SERIAL, TWO, watch, type Scenario } from './common'

const open = (tab: Tab, episode: string): void => tab.open(FILMS.replace(/\d+$/, episode))

export const plain: Scenario[] = [
  {
    name: 'серия это адрес страницы, человек открыл другую ссылкой',
    seeds: 100,
    limits: { 'обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await watch(seed, FILMS)
      const me = stage.sim.pick(stage.tabs)
      // Иногда страница сначала показывает серию и только потом понимает, какой на ней фильм.
      if (seed % 2) me.taste.filmDelay = stage.sim.between(20, 600)
      me.site!.pick('episode', '3')
      let last = '3'
      if (seed % 3 === 0) {
        // Передумал, как только страница открылась.
        await stage.need(() => me.site?.episode === '3', 'страница не открылась')
        await stage.wait(stage.sim.between(100, 1500))
        me.site!.pick('episode', (last = '5'))
      }
      const took = await stage.need(() => on(stage, last), 'серия не сменилась')
      await stage.wait(6000)
      check(on(stage, last), 'разошлись', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'серия это адрес страницы, один перезагрузил старую, а комната ушла дальше',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 11_000 } },
    async run(seed) {
      const stage = await watch(seed, FILMS)
      const { a, b, sim } = stage
      a.taste.pageLoad = () => sim.between(1500, 4000)
      b.site!.pick('episode', '4')
      await stage.need(() => b.site?.episode === '4', 'страница не открылась')
      await stage.wait(sim.between(0, 1500))
      a.reload()
      const took = await stage.need(() => on(stage, '4'), 'первый увёл всех обратно')
      await stage.wait(6000)
      check(on(stage, '4'), 'разошлись', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'серия это адрес страницы, ушёл в каталог и вернулся на первую серию',
    seeds: 60,
    limits: { 'панель на новой странице, мс': { worst: 100 }, 'вместе после возвращения, мс': { worst: 4000 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await watch(seed, FILMS)
      const { a, b, sim } = stage
      const start = sim.now
      b.taste.unload = sim.between(0, 500)
      b.open('https://films.test/')
      const shown = await stage.need(() => b.view.code !== null, 'панель на новой странице пустая')
      await stage.wait(sim.between(1500, 9000))
      open(b, '1')
      const took = await stage.need(() => on(stage, '2'), 'не вернулся к общей серии')
      await stage.wait(5000)
      check(on(stage, '2'), 'разошлись', stage)
      return { 'панель на новой странице, мс': shown, 'вместе после возвращения, мс': took, 'первого дёрнуло': jerks(a, start) }
    },
  },
  {
    name: 'серия это адрес страницы, вышел из комнаты, открыл другую серию и вошёл снова',
    seeds: 40,
    limits: { 'вместе после входа, мс': { worst: 9000 }, 'первого дёрнуло': { worst: 0 } },
    async run(seed) {
      const stage = await watch(seed, FILMS)
      const { a, b, sim } = stage
      const code = a.view.code!
      const start = sim.now
      void b.site!.panel.leave()
      await stage.wait(1000)
      b.site!.pick('episode', '7')
      await stage.need(() => b.site?.episode === '7', 'страница не открылась')
      await stage.wait(2000)
      void b.site!.panel.join(code, b.name)
      const took = await stage.need(() => on(stage, '2'), 'не пришёл к общей серии')
      await stage.wait(5000)
      check(on(stage, '2'), 'разошлись', stage)
      return { 'вместе после входа, мс': took, 'первого дёрнуло': jerks(a, start) }
    },
  },
  {
    name: 'серия это адрес страницы, в конце сайт сам открыл следующую',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await watch(seed, FILMS, [{ taste: { pageNext: true } }, { taste: { pageNext: seed % 2 === 0 } }], lengthOf('2') - 8)
      const { a } = stage
      await stage.need(() => a.site?.episode === '3', 'сайт не открыл следующую', 15_000)
      const took = await stage.need(() => on(stage, '3'), 'следующая не пошла')
      await stage.wait(6000)
      check(on(stage, '3'), 'перескочили', stage)
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'Кинопоиск, закрыл плеер и открыл серию с карточки фильма',
    seeds: 80,
    limits: { 'обе идут, мс': { worst: 6000 }, 'первого дёрнуло, пока выбирали': { worst: 0 } },
    async run(seed) {
      const stage = await watch(seed, KINO, undefined, 400)
      const { a, b, sim } = stage
      const site = b.site as Kinopoisk
      const start = sim.now
      site.closePlayer()
      await stage.wait(sim.between(300, 25_000))
      const moved = jerks(a, start)
      // Иногда это та же серия.
      const next = seed % 4 === 0 ? '3' : '6'
      site.openFromCard(next)
      const took = await stage.need(() => on(stage, next), 'серия с карточки не открылась')
      await stage.wait(5000)
      check(on(stage, next), 'разошлись', stage)
      return { 'обе идут, мс': took, 'первого дёрнуло, пока выбирали': moved }
    },
  },
  {
    name: 'страница о серии только гадает, а список внутри плеера',
    seeds: 80,
    limits: { 'обе идут, мс': { worst: 6000 }, 'вернулся после перезагрузки, мс': { worst: 6500 }, 'просили нажать страницу': { worst: 0 } },
    async run(seed) {
      const stage = await watch(seed, SERIAL)
      const { a, b } = stage
      let asked = 0
      const count = () => (asked += stage.tabs.reduce((sum, tab) => sum + (tab.site as Serial).asked, 0))
      a.site!.pick('episode', '3')
      const took = await stage.need(() => on(stage, '3'), 'серия из списка не дошла')
      await stage.wait(3000)
      count()
      // Плеер бывает и на верной серии, пока страница называет первую.
      if (seed % 2) Object.assign(b.taste, { remembers: true, listDelay: stage.sim.between(100, 600) })
      b.reload()
      await stage.wait(700)
      const back = await stage.need(() => on(stage, '3'), 'после перезагрузки не та серия')
      await stage.wait(3000)
      b.site!.pick('episode', '5')
      await stage.need(() => on(stage, '5'), 'вторая серия из списка не дошла')
      await stage.wait(5000)
      ;(a.site as Serial).guessAgain('5')
      await stage.wait(5000)
      ;(a.site as Serial).guessAgain('7')
      await stage.wait(5000)
      check(on(stage, '5'), 'разошлись', stage)
      count()
      return { 'обе идут, мс': took, 'вернулся после перезагрузки, мс': back + 700, 'просили нажать страницу': asked }
    },
  },
  {
    name: 'комнату создали, пока страница о серии ещё гадает',
    seeds: 60,
    limits: { 'обе идут, мс': { worst: 6000 } },
    async run(seed) {
      const stage = new Stage(seed)
      const { a, b, sim } = stage
      for (const tab of stage.tabs) {
        tab.open(SERIAL)
        tab.activated = true
      }
      a.taste.listDelay = sim.between(0, 600)
      await stage.wait(sim.between(50, 500))
      void a.site!.panel.create(a.name)
      await stage.need(() => a.view.code !== null, 'комната не создалась')
      await stage.wait(sim.between(0, 3000))
      void b.site!.panel.join(a.view.code!, b.name)
      await stage.wait(3500)
      check(a.view.watching?.picked.episode?.key === '1', 'в комнате осталась догадка', stage)
      check(stage.tabs.every(tab => tab.view.need === null), 'просят выбрать серию руками', stage)
      a.click()
      const took = await stage.need(() => on(stage, '1'), 'не пошли')
      return { 'обе идут, мс': took }
    },
  },
  {
    name: 'серия есть и в адресе страницы, и в списке внутри плеера',
    seeds: 80,
    limits: { 'после перезагрузки вместе, мс': { worst: 9000 }, 'по ссылке обе идут, мс': { worst: 9000 } },
    async run(seed) {
      const stage = await watch(seed, `${SERIAL}/2`)
      const { a } = stage
      check(on(stage, '2'), 'начали не с той серии', stage)
      a.site!.pick('episode', '3')
      await stage.need(() => on(stage, '3'), 'серия из списка не дошла')
      await stage.wait(3000)
      // В адресе так и осталась вторая.
      a.reload()
      await stage.wait(700)
      const back = await stage.need(() => on(stage, '3'), 'перезагрузка увела с общей серии')
      await stage.wait(3000)
      ;(a.site as Serial).openLink('6')
      await stage.need(() => a.site?.episode === '6', 'страница не открылась')
      const took = await stage.need(() => on(stage, '6'), 'серия по ссылке не дошла')
      await stage.wait(5000)
      check(on(stage, '6'), 'разошлись', stage)
      return { 'после перезагрузки вместе, мс': back + 700, 'по ссылке обе идут, мс': took }
    },
  },
  {
    name: 'на странице два плеера, смотрят верхний',
    seeds: 60,
    limits: { 'второй плеер трогали': { worst: 0 }, 'пауза дошла, мс': { worst: 60 }, 'свой плеер догнал, мс': { worst: 3000 } },
    async run(seed) {
      const stage = await watch(seed, TWO)
      const { a, b } = stage
      const spares = stage.tabs.map(tab => (tab.site as TwoPlayers).spare)
      await stage.toggle(a)
      const paused = await stage.need(() => b.video!.paused, 'пауза не дошла', 3000)
      await stage.wait(1500)
      b.click()
      await stage.wait(1500)
      check(stage.together(), 'после пуска не вместе', stage)
      const touched = spares.filter(spare => spare.video!.history.length > 0).length
      // Человек сам включил нижний. Значит, теперь он смотрит его.
      const own = spares[1]!
      own.click()
      const took = await stage.need(() => Math.abs(own.video!.currentTime - a.second) < 0.15, 'плеер, который включил человек, не ведут')
      return { 'второй плеер трогали': touched, 'пауза дошла, мс': paused, 'свой плеер догнал, мс': took }
    },
  },
]
