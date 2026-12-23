// Что движок берёт у браузера. В расширении всё это готовые объекты Chrome, в тестах подделки.

export type Stop = () => void

/** Подходит обычный `chrome.runtime.Port`. */
export interface PortLike {
  readonly name: string
  readonly sender?: { tab?: { id?: number }; frameId?: number }
  postMessage(message: unknown): void
  disconnect(): void
  readonly onMessage: { addListener(listener: (message: any) => void): void }
  readonly onDisconnect: { addListener(listener: () => void): void }
}

/** Подходит `chrome.storage.session`. */
export interface StorageLike {
  get(key: string): Promise<Record<string, unknown>>
  set(items: Record<string, unknown>): Promise<void>
  remove(key: string): Promise<void>
}

/** Подходит обычный `WebSocket`. */
export interface SocketLike {
  readonly readyState: number
  send(text: string): void
  close(): void
  addEventListener(type: 'open' | 'close' | 'error', listener: () => void): void
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void
}

/** Подходит обычный `HTMLVideoElement`. */
export interface VideoLike {
  readonly paused: boolean
  readonly ended: boolean
  readonly seeking: boolean
  readonly readyState: number
  readonly duration: number
  readonly isConnected: boolean
  readonly buffered: { readonly length: number; start(index: number): number; end(index: number): number }
  currentTime: number
  playbackRate: number
  play(): Promise<void>
  pause(): void
  /** По размеру выбираем главное видео, если его отдали сразу несколько окон. */
  getBoundingClientRect?(): { readonly width: number; readonly height: number }
  addEventListener(type: string, listener: () => void): void
  removeEventListener(type: string, listener: () => void): void
}

/** Часы и таймеры. По умолчанию `Date.now`, `performance.now` и `setTimeout`. */
export interface Host {
  /** Часы машины, мс. Могут прыгнуть после сна или поправки времени. */
  now(): number
  /** Идут ровно, но только внутри одного скрипта. Ими меряем промежутки. */
  steady(): number
  after(ms: number, run: () => void): Stop
}

/** Что движок замечает на странице сам. По умолчанию слушает `window` и `document`. */
export interface Senses {
  /** Настоящие нажатия мышью, пальцем и клавишами. Что именно нажато, движок не смотрит и никуда не передаёт. */
  onGesture(listener: (gesture: Gesture) => void): Stop
  isHidden(): boolean
  onVisibility(listener: () => void): Stop
  /** Какой это фрейм. null в верхнем окне. */
  frame(): FramePlace | null
  /** Страница вернулась кнопкой «назад» целиком из памяти браузера. Скрипт жив, а канал у него мёртвый. */
  onReturn(listener: () => void): Stop
  /**
   * Верхнее окно зовёт скрипты своих фреймов. Нужно, когда человек вошёл в комнату, а канал фрейма уже закрылся
   * вместе с уснувшим service worker. По умолчанию это `postMessage` с одним словом.
   */
  callFrames(): void
  onCall(listener: () => void): Stop
}

export interface FramePlace {
  /** Площадь на экране. */
  area: number
  /** Какой он по счёту на странице, а если лежит внутри другого фрейма, то и внутри него. */
  order: number[]
}

export interface Gesture {
  /** down и up приходят от мыши и пальца, key от клавиатуры вне полей ввода. */
  kind: 'down' | 'up' | 'key'
  /** Когда нажали, по ровным часам `Host.steady`. */
  at: number
}
