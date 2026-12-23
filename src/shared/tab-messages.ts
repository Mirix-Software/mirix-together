// Сообщения между скриптами одной вкладки мимо движка синхры. Фреймы рассказывают странице то, что
// нужно только панели: где есть видео, куда расширение уже попало, шевелят ли мышью над плеером.
// Напрямую скрипты друг друга не слышат, фон просто пересылает.

export type FrameNews =
  // Скрипт поселился во фрейме. players - адреса сайтов плееров внутри него. size - размер окна, только у
  // фреймов самой страницы: по нему страница узнаёт, который из них ответил.
  | { news: 'frame'; host: string; video: boolean; players: string[]; size: string | null }
  | { news: 'gone' }
  // Плеер больше не на весь экран.
  | { news: 'small' }
  | { news: 'activity' };

export type ToTop = { to: 'top'; frameId: number; body: FrameNews };
// Страница начала заново и просит фреймы представиться.
export type ToFrames = { to: 'frames' };
export type FromFrame = { from: 'frame'; body: FrameNews };
// С пометкой ask это вопрос к самому фону, есть ли у расширения доступ ко всем сайтам.
export type FromTop = { from: 'top'; ask?: 'access' };

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
