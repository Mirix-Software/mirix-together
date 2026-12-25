// Панель со стороны страницы. Хранит последний снимок и ждёт ответов service worker.
import { cleanName, LIMITS } from '../shared/protocol'
import type { FromContent, PanelAsk } from './inner'
import type { Answer, Panel, PanelView } from './panel'
import type { Host, Stop } from './platform'

const ANSWER_LIMIT_MS = 10_000

const UNKNOWN: PanelView = {
  link: 'connecting', code: null, people: [], watching: null, state: 'none', drift: null, ping: null,
  waitingFor: [], need: null, offer: null, canShare: false, gone: null,
}

export class Desk implements Panel {
  view = UNKNOWN
  private readonly listeners = new Set<(view: PanelView) => void>()
  private readonly waiting = new Map<number, (answer: Answer) => void>()
  private readonly targets = new Set<(from: string) => void>()
  private asks = 0
  /** Покажет ли панель снежок. null - она ещё не сказала. */
  private snow: boolean | null = null

  constructor(
    private readonly host: Host,
    private readonly send: (message: FromContent) => void,
  ) {}

  onView(listener: (view: PanelView) => void): Stop {
    this.listeners.add(listener)
    listener(this.view)
    return () => this.listeners.delete(listener)
  }

  create(name: string): Promise<Answer> {
    const fit = fitName(name)
    return fit ? this.ask({ do: 'create', name: fit }) : refuse('bad-name')
  }

  join(code: string, name: string): Promise<Answer> {
    const fit = fitName(name)
    if (!fit) return refuse('bad-name')
    const clean = code.replace(/[\s-]/g, '').toUpperCase()
    const good = clean.length === LIMITS.codeLength && [...clean].every(sign => LIMITS.codeAlphabet.includes(sign))
    return good ? this.ask({ do: 'join', code: clean, name: fit }) : refuse('bad-code')
  }

  rename(name: string): Promise<Answer> {
    const fit = fitName(name)
    return fit ? this.ask({ do: 'rename', name: fit }) : refuse('bad-name')
  }

  leave = (): Promise<Answer> => this.ask({ do: 'leave' })
  kick = (id: string): Promise<Answer> => this.ask({ do: 'kick', id })
  share = (): Promise<Answer> => this.ask({ do: 'share' })
  acceptOffer = (): Promise<Answer> => this.ask({ do: 'acceptOffer' })
  declineOffer = (): Promise<Answer> => this.ask({ do: 'declineOffer' })
  throwSnowball = (id: string): Promise<Answer> => this.ask({ do: 'snowball', id })

  showSnowballs(on: boolean): void {
    this.snow = on
    this.tellSnow()
  }

  /** Новый канал ведёт в worker, который о панели ничего не знает. */
  tellSnow(): void {
    if (this.snow !== null) this.send({ k: 'snow', on: this.snow })
  }

  onSnowball(listener: (from: string) => void): Stop {
    this.targets.add(listener)
    return () => this.targets.delete(listener)
  }

  hit(from: string): void {
    for (const listener of this.targets) listener(from)
  }

  show(view: PanelView): void {
    this.view = view
    for (const listener of this.listeners) listener(view)
  }

  hear(id: number, answer: Answer): void {
    this.waiting.get(id)?.(answer)
    this.waiting.delete(id)
  }

  private ask(ask: PanelAsk): Promise<Answer> {
    return new Promise(resolve => {
      const id = ++this.asks
      const giveUp = this.host.after(ANSWER_LIMIT_MS, () => this.hear(id, { ok: false, why: 'offline' }))
      this.waiting.set(id, answer => {
        giveUp()
        resolve(answer)
      })
      this.send({ k: 'ask', id, ask })
    })
  }
}

function fitName(name: string): string {
  return cleanName(name).slice(0, LIMITS.name).trim()
}

function refuse(why: 'bad-name' | 'bad-code'): Promise<Answer> {
  return Promise.resolve({ ok: false, why })
}
