// Сколько у этого человека грузится место, которого ещё нет в скачанном. По этому числу выбираем, насколько
// вперёд целиться при перемотке.

/** Быстрее этого встаёт только то, что уже скачано. */
const HOT_MS = 60
/** Прыжок внутри скачанного длиннее этого только отбрасывает назад. */
const CHEAP_MS = 250
/** Дальше вперёд не целимся, даже если прошлая загрузка тянулась дольше. */
const COLD_MAX_MS = 8000
/** Столько ждём, пока скачанное дорастёт до комнаты. */
const GROW_MS = 700
/** Сразу после загрузки плеер ещё раскачивается. */
const ROUGH_MS = 3000
/** Перемотка внутри скачанного длится меньше, загрузкой её не считаем. */
const BLINK_MS = 200

export class Pace {
  /** Первая догадка нарочно короткая. Опоздать на быстрой сети дешевле, чем приехать рано и стоять. */
  coldMs = 200
  /**
   * Прыжок внутри скачанного почти ничего не стоит. На слабой сети бывает иначе, браузер знает
   * о скачанном только примерно, и тогда догонять такими прыжками можно вечно.
   */
  hotIsCheap = true
  /** С какого времени нет данных. null - есть. */
  unreadySince: number | null = 0
  private readyAt = -Infinity
  /** Когда догрузилось место последней перемотки. */
  private arrivedAt = -Infinity
  /** Последняя перемотка, которая ещё не закончилась. hot - на ходу и внутри скачанного. */
  private seek: { at: number; hot: boolean } | null = null
  /** Комнате уже сказали, что здесь грузится. */
  private admitted = true

  /** Новое видео, оно точно ещё не готово. */
  startOver(now: number): void {
    this.unreadySince = now
    this.seek = null
    this.admitted = true
  }

  /** Перемотали, своя это перемотка или чужая. */
  sought(now: number, hot: boolean): void {
    this.seek = { at: now, hot }
    this.unreadySince ??= now
  }

  watch(ready: boolean, now: number): void {
    if (!ready) {
      this.unreadySince ??= now
      return
    }
    if (this.unreadySince === null) return
    this.unreadySince = null
    this.admitted = false
    this.readyAt = now
    if (this.seek) {
      this.learn(now - this.seek.at, this.seek.hot)
      this.arrivedAt = now
    }
    this.seek = null
  }

  /** Сколько нет данных после последней перемотки. */
  waited(now: number): number {
    return this.unreadySince === null ? 0 : now - Math.max(this.unreadySince, this.seek?.at ?? 0)
  }

  isLoading(now: number): boolean {
    return this.unreadySince !== null && (this.admitted || now - this.unreadySince > BLINK_MS)
  }

  /** Место от человека, оно грузится, и комната подождёт. Говорить обратное, пока не догрузилось, нельзя. */
  admitLoading(): void {
    this.admitted = true
  }

  /** Данные только что пошли. Скачанное дорастёт до комнаты раньше, чем загрузится новое место. */
  isGrowing(now: number): boolean {
    return now - this.arrivedAt < GROW_MS
  }

  isRough(now: number): boolean {
    return now - this.readyAt < ROUGH_MS
  }

  /** Замедлению верим сразу, ускорению постепенно. */
  private learn(took: number, hot: boolean): void {
    if (hot) this.hotIsCheap = took < CHEAP_MS
    if (took <= HOT_MS) return
    this.coldMs = Math.min(COLD_MAX_MS, took > this.coldMs ? took : took * 0.7 + this.coldMs * 0.3)
  }
}
