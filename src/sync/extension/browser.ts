// Настоящие часы, таймеры и события страницы. В тестах вместо них подделки.
import { PANEL_ID } from './panel'
import type { FramePlace, Host, Senses, Stop } from './platform'

const CALL = 'mirix:call'

export const browserHost: Host = {
  now: () => Date.now(),
  steady: () => performance.now(),
  after(ms, run) {
    const timer = setTimeout(run, ms)
    return () => clearTimeout(timer)
  },
}

/** Создаётся там, где есть окно. В service worker его нет. */
export function pageSenses(): Senses {
  return {
    onGesture(listener) {
      const stops = [
        listen(window, 'pointerdown', event => listener({ kind: 'down', at: event.timeStamp })),
        listen(window, 'pointerup', event => listener({ kind: 'up', at: event.timeStamp })),
        listen(window, 'pointercancel', event => listener({ kind: 'up', at: event.timeStamp })),
        listen(window, 'keydown', event => {
          if (!isTyping(event)) listener({ kind: 'key', at: event.timeStamp })
        }),
      ]
      return () => stops.forEach(stop => stop())
    },
    isHidden: () => document.hidden,
    onVisibility: listener => listen(document, 'visibilitychange', listener),
    frame: () => (window === window.top ? null : framePlace()),
    onReturn: listener => listen(window, 'pageshow', event => (event as PageTransitionEvent).persisted && listener()),
    callFrames: () => callInside(window),
    onCall: listener =>
      listen(window, 'message', event => {
        const { source, data } = event as MessageEvent
        if (source === window.top && data === CALL) listener()
      }),
  }
}

/** Фаза захвата, чтобы успеть раньше сайта и увидеть событие, даже если сайт его остановит. */
function listen(target: EventTarget, type: string, run: (event: Event) => void): Stop {
  const onEvent = (event: Event) => {
    if (event.isTrusted) run(event)
  }
  target.addEventListener(type, onEvent, true)
  return () => target.removeEventListener(type, onEvent, true)
}

function isTyping(event: Event): boolean {
  const [target] = event.composedPath()
  if (!(target instanceof HTMLElement)) return false
  // Панель живёт в закрытом теневом дереве, снаружи вместо её поля виден только сам узел.
  return target.id === PANEL_ID || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
}

/** Номер фрейма виден и с чужого домена, размеры и адреса соседей нет. */
function framePlace(): FramePlace {
  const order: number[] = []
  for (let frame: Window = window; frame !== frame.parent; frame = frame.parent) {
    const { parent } = frame
    let index = 0
    while (index < parent.length && parent[index] !== frame) index++
    order.unshift(index)
  }
  return { area: window.innerWidth * window.innerHeight, order }
}

function callInside(parent: Window): void {
  for (let i = 0; i < parent.length; i++) {
    parent[i]!.postMessage(CALL, '*')
    callInside(parent[i]!)
  }
}
