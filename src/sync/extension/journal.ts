// Журнал решений движка. Выключен, пока его не включат. Пишет во все части вкладки, хранится в service worker.

const PER_TAB = 5000

export interface Journal {
  /** Включить или выключить запись во всех вкладках. Переживает перезапуск service worker. */
  enable(on: boolean): void
  /** Последние записи по порядку, до 5000 на вкладку. Без tabId записи всех вкладок. */
  read(tabId?: number): JournalEntry[]
  clear(): void
}

export interface JournalEntry {
  /** Часы машины, мс. */
  at: number
  tabId: number
  /** Кто решил. tab это service worker, page:1 верхнее окно, frame:3 фрейм. */
  who: string
  /** Что решил, короткое имя вроде `press-start`, `toggled`, `jump`, `choose`. */
  what: string
  /** Числа и ключи, на которых решение основано. Адресов страниц и имён людей здесь нет. */
  why: Record<string, string | number | boolean | null>
}

export class JournalBook implements Journal {
  private readonly tabs = new Map<number, JournalEntry[]>()

  constructor(
    private on: boolean,
    private readonly switched: (on: boolean) => void,
  ) {}

  get isOn(): boolean {
    return this.on
  }

  enable(on: boolean): void {
    this.on = on
    this.switched(on)
  }

  write(entry: JournalEntry): void {
    if (!this.on) return
    const page = this.tabs.get(entry.tabId) ?? []
    this.tabs.set(entry.tabId, page)
    page.push(entry)
    if (page.length > PER_TAB * 1.1) page.splice(0, page.length - PER_TAB)
  }

  read(tabId?: number): JournalEntry[] {
    const pages = tabId === undefined ? [...this.tabs.values()] : [this.tabs.get(tabId) ?? []]
    return pages.flatMap(page => page.slice(-PER_TAB)).sort((a, b) => a.at - b.at)
  }

  clear(): void {
    this.tabs.clear()
  }
}
