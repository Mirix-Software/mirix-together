// Память одной вкладки в service worker. Сводит вместе сервер, меню, плеер и панель.
// Решения принимаются по нынешнему состоянию, а не по цепочке событий, поэтому потерянное или повторное
// сообщение, перезагрузка и перезапуск service worker чинятся сами на следующем шаге.
import type { ByeReason, Deed, Film, Item, Mode, Part, RoomState } from '../shared/protocol'
import { Chooser } from './chooser'
import { Substitutes, type SavedSubstitutes } from './choice'
import { Crew, type Script } from './crew'
import type { FromContent, PanelAsk, PlayerReport, Why } from './inner'
import { Member, type Place } from './member'
import type { Answer, PanelView, Refusal } from './panel'
import type { Host, PortLike, SocketLike, Stop } from './platform'
import { panelView } from './view'

const STEP_MS = 400
/** Ушедшая страница столько времени считается перезагрузкой. */
const RELOAD_MS = 5000
const JOIN_LIMIT_MS = 8000
/** Показания уходят при каждой перемене, но не чаще первого и не реже второго. */
const STATUS_GAP_MS = 120
const STATUS_MS = 2000
/** Панель обновляем сразу, если изменилось что-то кроме секунд. */
const VIEW_MS = 1000
const SAVE_MS = 5000
/** Комнату создали, а скрипты фреймов ещё рассказывают о себе. */
const GATHER_MS = 700
/** Нажатие старше этого уже ни к чему. */
const EARLY_MS = 3000

/** Всё, что переживает перезапуск service worker и перезагрузку страницы. */
export interface SavedTab {
  place: Place
  subs: SavedSubstitutes
  declined: string | null
}

export interface TabParts {
  host: Host
  open(): SocketLike
  save(saved: SavedTab | null): void
  log(who: string, what: string, why: Why): void
  logging(): boolean
}

export class Tab {
  private readonly crew: Crew
  private member: Member | null = null
  private subs = new Substitutes()
  private chooser: Chooser
  private film: Film | null = null
  private filmLostAt = -Infinity
  /**
   * Последняя страница с серией в адресе. shown - какая серия на ней была на самом деле, её могли сменить и внутри
   * плеера. script - где эта страница открыта, null - её уже закрыли.
   */
  private page: { film: string; address: string; shown: string; script: Script | null } | null = null
  /** Страница, на которой фильма пока нет. */
  private catalog: Script | null = null
  /** Нажатия, которые обогнали рассказ страницы о том, какой на ней фильм. */
  private early: { at: number; run: () => void }[] = []
  private declined: string | null = null
  private gone: PanelView['gone'] = null
  /** Ответ панели, которая создаёт комнату или входит. */
  private joining: ((answer: Answer) => void) | null = null
  /** Когда мы вошли в пустую комнату со своим фильмом. Покажем его, как только узнаем о плеере. */
  private sharing: number | null = null
  /** Фильм показали, когда его секунды ещё не было видно, на заставке или во время рекламы. Номер того выбора. */
  private leading: number | null = null
  /** Панель этой вкладки покажет снежок. */
  private snow = false

  private sentStatus = { key: '', at: -Infinity }
  private sentView = { key: '', text: '', at: -Infinity }
  private saved = { key: '', at: -Infinity }
  private timer: Stop = () => {}
  private nextStepAt = Infinity

  constructor(private readonly parts: TabParts) {
    this.crew = new Crew(parts.host)
    this.chooser = this.newChooser()
  }

  /** Service worker перезапустили, а место в комнате осталось. */
  restore(saved: SavedTab): void {
    this.declined = saved.declined
    this.subs = new Substitutes(saved.subs)
    this.enter(saved.place)
  }

  accept(id: number, port: PortLike): void {
    const script = this.crew.add(id, port)
    port.onMessage.addListener((message: FromContent) => {
      if (message.k === 'log') return this.parts.log(`${script.top ? 'page' : 'frame'}:${id}`, message.what, message.why)
      this.member?.watchClock()
      this.hear(script, message)
      this.step()
    })
    port.onDisconnect.addListener(() => {
      this.crew.remove(script)
      if (script.top && !this.crew.top) this.setFilm(null)
      this.step()
    })
  }

  /** Вкладку закрыли. */
  close(): void {
    this.member?.leave()
    this.forget()
  }

  tellState(script?: Script): void {
    const inRoom = this.member !== null
    for (const one of script ? [script] : this.crew.all) {
      this.crew.tell(one, { k: 'state', inRoom, log: this.parts.logging() })
    }
  }

  // Скрипты вкладки

  private hear(script: Script, message: Exclude<FromContent, { k: 'log' }>): void {
    switch (message.k) {
      case 'hello':
        script.top = message.top
        script.hasMenu = message.menu
        if (script.top) this.sentView = { key: '', text: '', at: -Infinity }
        return this.tellState(script)
      case 'film':
        this.noticeCatalog(script, message.film)
        script.film = message.film
        this.setFilm(message.film)
        return this.noticePage(script)
      case 'menu': {
        const was = script.menu
        const guessed = this.crew.menu()
        this.crew.hearMenu(script, message.look)
        const room = this.ownRoom()
        if (room) this.chooser.menuCleared(room, guessed)
        if (was && room) this.chooser.menuChanged(room, script, was, this.parts.host.now())
        return this.noticePage(script)
      }
      case 'pick':
        return this.whenFilmIsKnown(() => this.picked(script, message.part, message.item, message.at))
      case 'player':
        this.crew.hearPlayer(script, message.report)
        return this.chooser.hearPlayer(script)
      case 'press':
        if (message.n <= script.seen) return
        script.seen = message.n
        script.usedAt = this.now()
        return this.whenFilmIsKnown(() => this.pressed(script, message.deed, message.at))
      case 'gesture':
        this.chooser.touched()
        for (const one of this.crew.all) if (one.report?.mode === 'blocked' && one !== script) this.crew.tell(one, { k: 'gesture' })
        return
      case 'jump':
        return this.member?.distrustClock()
      case 'snow':
        this.snow = message.on
        return this.member?.showSnowballs(message.on)
      case 'ask':
        void this.answer(message.ask).then(answer => {
          this.crew.tell(script, { k: 'answer', id: message.id, answer })
          this.step()
        })
        return
    }
  }

  private setFilm(film: Film | null): void {
    this.film = film
    // Без верхнего скрипта страница, скорее всего, перезагружается. С ним она уже точно такая, как он говорит.
    this.filmLostAt = this.crew.top ? -Infinity : this.now()
    if (!this.crew.top) return
    for (const { at, run } of this.early.splice(0)) if (this.now() - at < EARLY_MS) run()
  }

  /** Человек уходил из фильма. Серию, на которой он вернётся, выбором за всех считать нельзя. */
  private noticeCatalog(script: Script, film: Film | null): void {
    // Новая страница сначала может не знать, какой на ней фильм. Каталог это та, что так и не узнала.
    const unsure = !film && !script.film
    const returned = film !== null && film.id === this.page?.film && (!this.catalog || this.catalog === script)
    if (!unsure && !returned) this.page = null
    this.catalog = unsure ? script : null
  }

  /** Там, где серия это адрес, её меняют ссылкой. О таком выборе говорит уже новая страница. */
  private noticePage(script: Script): void {
    const { film, menu } = script
    const { page } = this
    const address = menu?.episode?.fromAddress ? menu.episode.chosen : null
    if (!address && page?.script === script) page.script = null
    if (address && film && page?.script === script) page.address = address.key
    else if (address && film) {
      this.page = { film: film.id, address: address.key, shown: address.key, script }
      const room = this.ownRoom()
      // Адрес прежний, значит страницу перезагрузили.
      if (page && room && page.address !== address.key) this.chooser.pageOpened(room, page.shown, address, this.parts.host.now())
    }
    const shown = this.crew.menu().chosen.episode
    if (shown && this.page && this.page.script === this.crew.top) this.page.shown = shown.key
  }

  /** После перезапуска worker каналы окон открываются вразнобой, и нажатие в плеере приходит раньше фильма. */
  private whenFilmIsKnown(run: () => void): void {
    if (this.crew.top?.film !== undefined) run()
    else this.early.push({ at: this.now(), run })
  }

  /** Человек нажал на пункт меню. */
  private picked(script: Script, part: Part, item: Item, at: number): void {
    const before = this.crew.menu().chosen
    this.crew.switching(script, part, item)
    const room = this.member?.view()
    if (!room) return this.act({ do: 'pick', part, item }, at)
    if (!room.film) return this.share(at)
    if (this.isOurFilm(room) && this.chooser.picked(room, part, item, before)) this.act({ do: 'pick', part, item }, at)
  }

  /** Человек сделал что-то с плеером. */
  private pressed(script: Script, deed: Deed, at: number): void {
    const room = this.member?.view()
    // Worker только что поднялся и комнаты ещё не видел, но нажатие терять нельзя.
    if (!room) return this.act(deed, at)
    if (!room.film) return deed.do === 'play' ? this.share(at, true) : undefined
    if (!this.isOurFilm(room)) return
    // Видео прошлой серии ещё живо, но комнаты уже не касается. Кроме пуска, им плеер отзывает паузу,
    // которую сайт поставил перед самой сменой серии.
    if (script.of === null || script === this.player(room) || deed.do === 'play') this.act(deed, at)
  }

  private act(deed: Deed, at?: number): void {
    this.member?.act(deed, at)
  }

  // Комната

  private enter(place: Place): void {
    const { host, open } = this.parts
    this.member = new Member(host, open, place, {
      change: () => this.step(),
      entered: () => {
        this.sentStatus.key = ''
        this.answerJoining({ ok: true })
        if (this.member!.view()!.film === null) this.sharing ??= this.now()
      },
      out: why => this.exit(why),
      hit: from => this.crew.top && this.crew.tell(this.crew.top, { k: 'snowball', from }),
    })
    this.member.showSnowballs(this.snow)
    this.chooser = this.newChooser()
    this.tellState()
  }

  /** Сервер попрощался. */
  private exit(why: ByeReason): void {
    const { joining } = this
    this.forget()
    if (joining) this.answerJoining({ ok: false, why: why === 'kicked' || why === 'replaced' || why === 'rude' ? 'busy' : why })
    else if (why === 'kicked' || why === 'no-room' || why === 'version') this.gone = why
    this.step()
  }

  private forget(): void {
    this.member?.stop()
    this.member = null
    this.subs = new Substitutes()
    this.chooser = this.newChooser()
    this.declined = this.sharing = this.leading = this.gone = null
    this.saved.key = ''
    this.parts.save(null)
    this.tellState()
  }

  private newChooser(): Chooser {
    const { host } = this.parts
    return new Chooser({
      host,
      crew: this.crew,
      subs: this.subs,
      me: () => this.member?.me ?? '',
      act: (deed, at) => this.act(deed, at),
      log: (what, why) => this.log(what, why),
    })
  }

  // Шаг

  /** Приводит всё к нынешнему состоянию. Лишний вызов ничего не портит. */
  private step(): void {
    this.timer()
    this.nextStepAt = Infinity
    this.member?.watchClock()
    const room = this.member?.view() ?? null
    if (room) {
      if (this.isOurFilm(room)) this.chooser.step(room)
      this.lead(room)
      this.shareWhenReady(room)
      this.sendOrders()
      this.sendStatus()
      this.save()
      this.stepIn(STEP_MS)
    }
    this.sendView()
  }

  private stepIn(ms: number): void {
    const at = this.now() + ms
    if (at >= this.nextStepAt) return
    this.timer()
    this.nextStepAt = at
    this.timer = this.parts.host.after(ms, () => this.step())
  }

  private sendOrders(): void {
    const member = this.member!
    const room = member.view()!
    const player = this.player(room)
    for (const script of this.crew.all) {
      if (!script.report) continue
      const order = {
        room, me: member.me, seen: script.seen, offset: member.offset,
        follow: script === player, lead: this.leading === room.sel,
      }
      const text = JSON.stringify(order)
      if (text !== script.lastOrder) this.crew.tell(script, { k: 'order', order })
      else if (script.report.hidden) this.crew.tell(script, { k: 'tick' })
      script.lastOrder = text
    }
  }

  private sendStatus(): void {
    const member = this.member!
    const room = member.view()!
    if (!member.online || member.offset === null) return
    const now = this.now()
    const player = this.player(room)
    const report = player?.report ?? null
    if (player && (report!.at < member.actedAt || player.heardAt < member.trustedSince)) return
    const mode = this.mode(room, report)
    const key = [room.sel, mode, report?.duration, room.wait && room.rev, member.place.n].join()
    const passed = now - this.sentStatus.at
    if (passed < (key === this.sentStatus.key ? STATUS_MS : STATUS_GAP_MS)) {
      if (key !== this.sentStatus.key) this.stepIn(Math.ceil(STATUS_GAP_MS - passed))
      return
    }
    this.sentStatus = { key, at: now }
    member.tell({
      t: 'status', sel: room.sel, mode, position: report?.position ?? null,
      at: member.toServer(report?.at ?? this.parts.host.now()), duration: report?.duration ?? null,
    })
  }

  private mode(room: RoomState, report: PlayerReport | null): Mode {
    if (room.film && !this.isOurFilm(room)) return this.now() - this.filmLostAt < RELOAD_MS ? 'loading' : 'away'
    if (this.chooser.need) return 'stuck'
    return report?.mode ?? 'loading'
  }

  private sendView(): void {
    const { top } = this.crew
    if (!top) return
    const view = this.view()
    const text = JSON.stringify(view)
    if (text === this.sentView.text) return
    // Секунды меняются всегда, ради них одних будить панель чаще раза в секунду незачем.
    const key = JSON.stringify({ ...view, drift: null, people: view.people.map(person => ({ ...person, position: null })) })
    const now = this.now()
    if (key === this.sentView.key && now - this.sentView.at < VIEW_MS) return
    this.sentView = { key, text, at: now }
    this.crew.tell(top, { k: 'view', view })
  }

  private view(): PanelView {
    const { member } = this
    const room = member?.view() ?? null
    const report = (room && this.player(room)?.report) ?? null
    return panelView({
      link: !member ? 'none' : member.online ? 'online' : this.joining ? 'connecting' : 'lost',
      code: member?.code ?? null,
      room,
      me: member?.me ?? '',
      name: member?.place.name ?? '',
      people: member?.people ?? new Map(),
      mode: room && this.mode(room, report),
      report,
      need: room && this.isOurFilm(room) ? this.chooser.need : null,
      ping: member?.ping ?? null,
      film: this.film,
      declined: this.declined,
      gone: this.gone,
      now: member?.serverNow() ?? 0,
    })
  }

  private save(): void {
    const { place } = this.member!
    const now = this.now()
    const subs = this.subs.save()
    // Секунда в запасной копии меняется всегда, ради неё одной пишем раз в пять секунд, а нажатия сразу.
    const key = JSON.stringify([place.room, place.name, place.n, place.pending.length, subs, this.declined])
    if (key === this.saved.key && now - this.saved.at < SAVE_MS) return
    this.saved = { key, at: now }
    place.backup = this.member!.takeBackup()
    this.parts.save({ place, subs, declined: this.declined })
  }

  // Просьбы панели

  private async answer(ask: PanelAsk): Promise<Answer> {
    const { member } = this
    const room = member?.view() ?? null
    switch (ask.do) {
      case 'create':
        return this.join({ do: 'create' }, ask.name)
      case 'join':
        return this.join({ do: 'join', code: ask.code }, ask.name)
      case 'leave':
        member?.leave()
        this.answerJoining({ ok: false, why: 'not-now' })
        this.forget()
        return { ok: true }
      case 'rename':
        return this.may(member, () => member!.rename(ask.name))
      case 'kick':
        return this.may(room?.people.some(person => person.id === ask.id), () => member!.kick(ask.id))
      case 'snowball':
        return this.may(room?.people.some(person => person.id === ask.id && person.snow), () => member!.throwSnowball(ask.id))
      case 'share':
        return this.may(room && this.film && !this.isOurFilm(room), () => this.share(this.parts.host.now()))
      case 'acceptOffer':
        return this.may(room?.film, () => this.crew.tell(this.crew.top!, { k: 'open', url: room!.film!.url }))
      case 'declineOffer':
        return this.may(room?.film, () => (this.declined = room!.film!.id))
    }
  }

  private may(sense: unknown, run: () => void): Answer {
    if (!sense) return { ok: false, why: 'not-now' }
    run()
    return { ok: true }
  }

  private join(room: Place['room'], name: string): Promise<Answer> {
    this.member?.leave()
    this.answerJoining({ ok: false, why: 'not-now' })
    this.forget()
    return new Promise(resolve => {
      const giveUp = this.parts.host.after(JOIN_LIMIT_MS, () => {
        this.forget()
        this.answerJoining({ ok: false, why: 'offline' })
      })
      this.joining = answer => {
        giveUp()
        resolve(answer)
      }
      this.enter({ room, name, key: crypto.randomUUID(), n: 0, pending: [], backup: null })
    })
  }

  private answerJoining(answer: { ok: true } | { ok: false; why: Refusal }): void {
    this.joining?.(answer)
    this.joining = null
  }

  // Свой фильм для комнаты

  /** Комната пустая, а у нас открыт фильм. Ждём, пока плеер расскажет о себе, но недолго. */
  private shareWhenReady(room: RoomState): void {
    if (this.sharing === null) return
    const waited = this.now() - this.sharing
    if (room.film || waited > 2 * GATHER_MS) this.sharing = null
    else if (this.film && (this.crew.anyPlayer() || waited > GATHER_MS)) this.share(this.parts.host.now())
  }

  /** Комната переходит на то, что открыто здесь. pressedPlay - человек только что нажал пуск. */
  private share(at: number, pressedPlay = false): void {
    if (!this.film) return
    this.sharing = null
    const { chosen } = this.crew.menu()
    const script = this.crew.anyPlayer()
    const report = script?.report
    if (script) script.of = chosen
    const known = report?.mode === 'moving' || report?.mode === 'still'
    const goes = report?.mode === 'moving' || report?.mode === 'ad' || (report?.mode === 'loading' && report.started)
    const playing = pressedPlay || goes
    // Плеер рассказывал о себе до секунды назад и с тех пор ушёл вперёд.
    const passed = report?.mode === 'moving' ? Math.max(0, at - report.at) / 1000 : 0
    const position = (report?.position ?? 0) + passed
    this.act({ do: 'watch', film: this.film, picked: chosen, playing, position, duration: report?.duration ?? null }, at)
    if (!known) this.leading = this.member!.view()!.sel
  }

  /** Плеер того, кто показал фильм, пошёл со своего места, например с сохранённого. Комната едет туда же. */
  private lead(room: RoomState): void {
    if (this.leading === null) return
    const report = this.player(room)?.report
    if (this.leading !== room.sel) this.leading = null
    if (this.leading === null || report?.mode !== 'moving' || report.position === null) return
    this.leading = null
    if (Math.abs(report.position - room.position) < 3) return
    this.log('lead', { to: Math.round(report.position) })
    this.act({ do: 'seek', to: report.position, sel: room.sel, loading: false }, report.at)
  }

  // Мелочи

  private player(room: RoomState): Script | null {
    return this.isOurFilm(room) ? this.crew.playerOf(this.chooser.target(room)) : null
  }

  /** Комната, если эта вкладка смотрит то же, что и она. */
  private ownRoom(): RoomState | null {
    const room = this.member?.view()
    return room && this.isOurFilm(room) ? room : null
  }

  private isOurFilm(room: RoomState): boolean {
    return this.film !== null && this.film.id === room.film?.id
  }

  private log(what: string, why: Why): void {
    this.parts.log('tab', what, why)
  }

  private now(): number {
    return this.parts.host.steady()
  }
}
