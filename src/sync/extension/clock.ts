// Часы сервера. Верим самым быстрым кругам, медленные врут на половину своей задержки.
interface Sample {
  offset: number
  rtt: number
  at: number
}

const KEEP_MS = 60_000
/** Столько новая проба может не сходиться со старыми, если часы никто не трогал. */
const TOLERANCE_MS = 30

export class ServerClock {
  /** Часы сервера минус часы машины. */
  offset = 0
  /** Обычный круг последних секунд, для показа. */
  rtt: number | null = null
  private samples: Sample[] = []

  /** rtt - сколько шёл круг, server - часы сервера в ответе, received - часы машины при получении. */
  add(rtt: number, server: number, received: number): void {
    const sample = { rtt, offset: server + rtt / 2 - received, at: received }
    // Правда лежит не дальше половины круга от пробы. Старые числа туда не попали, значит часы перевели.
    const impossible = Math.abs(sample.offset - this.offset) > rtt / 2 + TOLERANCE_MS
    if (impossible) this.samples = []
    this.samples = [...this.samples, sample].filter(one => received - one.at < KEEP_MS).slice(-30)

    const fastest = Math.min(...this.samples.map(one => one.rtt))
    // Среднее по кругам, которые почти так же быстры, гасит дрожь.
    const good = this.samples.filter(one => one.rtt <= fastest * 1.1 + 2)
    const offset = good.reduce((sum, one) => sum + one.offset, 0) / good.length
    // Доли миллисекунды никому не важны, а лишний раз будить плееры незачем.
    if (Math.abs(offset - this.offset) > 1) this.offset = offset

    const recent = this.samples.slice(-5).map(one => one.rtt).sort((a, b) => a - b)
    this.rtt = Math.round(recent[Math.floor(recent.length / 2)]!)
  }
}

/** Замечает, что часы машины перевели или она спала. Ровные часы в этот миг расходятся с обычными. */
export class JumpWatch {
  private gap: number | null = null

  jumped(now: number, steady: number): boolean {
    const gap = now - steady
    const jumped = this.gap !== null && Math.abs(gap - this.gap) > 100
    this.gap = gap
    return jumped
  }
}
