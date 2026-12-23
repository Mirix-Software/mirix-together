// Вход для service worker. Здесь соединение с сервером и память вкладки.
import { browserHost } from './browser'
import { JournalBook, type Journal } from './journal'
import type { Host, PortLike, SocketLike, StorageLike } from './platform'
import { Tab, type SavedTab } from './tab'

export interface BackgroundParts {
  /** Адрес сервера, `wss://пример/ws/v3`. Для стенда годится `ws://127.0.0.1:порт/ws/v3`. */
  server: string
  /** `chrome.storage.session`. Переживает перезапуск service worker и перезагрузку страницы, но не браузера. */
  storage: StorageLike
  /** Только для тестов. */
  socket?(url: string): SocketLike
  host?: Host
}

export interface Background {
  /** Отдавать каждый порт из `chrome.runtime.onConnect` с именем `mirix`. */
  accept(port: PortLike): void
  /** Вкладку закрыли, `chrome.tabs.onRemoved`. Человек выходит из комнаты. */
  tabClosed(tabId: number): void
  readonly journal: Journal
}

const JOURNAL_KEY = 'mirix:journal'

/**
 * Звать на верхнем уровне скрипта, не в промисе, иначе браузер не разбудит service worker ради порта.
 * Каждая вкладка живёт отдельно, две вкладки одного браузера это два участника.
 */
export function startBackground(parts: BackgroundParts): Background {
  const { storage, host = browserHost } = parts
  const open = () => parts.socket?.(parts.server) ?? new WebSocket(parts.server)
  const tabs = new Map<number, Promise<Tab>>()
  let scripts = 0

  const journal = new JournalBook(false, on => {
    void storage.set({ [JOURNAL_KEY]: on })
    for (const tab of tabs.values()) void tab.then(one => one.tellState())
  })
  const journalReady = storage.get(JOURNAL_KEY).then(found => {
    if (found[JOURNAL_KEY] === true) journal.enable(true)
  })

  const openTab = async (tabId: number): Promise<Tab> => {
    const key = keyOf(tabId)
    const tab = new Tab({
      host,
      open,
      save: saved => void (saved ? storage.set({ [key]: saved }) : storage.remove(key)),
      log: (who, what, why) => journal.write({ at: host.now(), tabId, who, what, why }),
      logging: () => journal.isOn,
    })
    const [found] = await Promise.all([storage.get(key), journalReady])
    const saved = found[key] as SavedTab | undefined
    if (saved) tab.restore(saved)
    return tab
  }

  return {
    accept(port) {
      const tabId = port.sender?.tab?.id
      if (tabId === undefined) return
      const id = ++scripts
      const hold = holdBack(port)
      if (!tabs.has(tabId)) tabs.set(tabId, openTab(tabId))
      void tabs.get(tabId)!.then(tab => {
        tab.accept(id, hold.port)
        hold.release()
      })
    },
    tabClosed(tabId) {
      void tabs.get(tabId)?.then(tab => tab.close())
      tabs.delete(tabId)
      void storage.remove(keyOf(tabId))
    },
    journal,
  }
}

const keyOf = (tabId: number): string => `mirix:tab:${tabId}`

/** Подписаться на порт надо сразу, а память вкладки ещё читается. До release сообщения копятся. */
function holdBack(port: PortLike): { port: PortLike; release(): void } {
  const early: unknown[] = []
  let deliver = (message: unknown): void => void early.push(message)
  let isOpen = true
  let onClose = (): void => void (isOpen = false)
  port.onMessage.addListener(message => deliver(message))
  port.onDisconnect.addListener(() => onClose())

  const listeners: ((message: any) => void)[] = []
  return {
    port: {
      name: port.name,
      sender: port.sender,
      postMessage: message => port.postMessage(message),
      disconnect: () => port.disconnect(),
      onMessage: { addListener: listener => void listeners.push(listener) },
      onDisconnect: { addListener: listener => void (onClose = listener) },
    },
    release() {
      deliver = message => listeners.forEach(listener => listener(message))
      early.splice(0).forEach(deliver)
      if (!isOpen) onClose()
    },
  }
}
