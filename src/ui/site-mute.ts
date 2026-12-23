// Где расширению показываться, а где молчать.
//
// Права приходится просить сразу на все сайты, и по-другому не выходит: плееры
// аниме-сайтов сидят во вложенных iframe чужих доменов (сайт → cdn-iframe →
// aniboom/kodik), и предугадать эти домены нельзя. Но «доступ ко всем сайтам»
// не то же самое, что «мозолить глаза на всех сайтах»: пилюля вылезала и в
// почте, и в банке, и убрать её было нечем.
//
// Три уровня, от самого автоматического к самому явному:
//
//   1. Молчим там, где синхронизировать нечего: на странице нет видео.
//      Это снимает вопрос без единой настройки — на обычных сайтах видео нет.
//   2. Человек может выключить нас на конкретном сайте насовсем. Нужно для
//      сайтов, где видео есть, а смотреть вместе он там не собирается.
//   3. Иконка расширения в панели браузера возвращает панель где угодно и
//      всегда — иначе выключенный сайт стал бы ловушкой без выхода.

const KEY_PREFIX = 'siteMuted:';

export interface VisibilityInput {
  // В комнате. Показываем всегда: человек обязан видеть, что происходит, и
  // иметь возможность выйти — даже на сайте, который сам же и выключил.
  inRoom: boolean;
  // Есть что синхронизировать: видео на странице или в её фреймах.
  hasVideo: boolean;
  // Позвали иконкой расширения на этой странице.
  summoned: boolean;
  // Выключено на этом сайте.
  muted: boolean;
}

export function overlayVisible(v: VisibilityInput): boolean {
  // Явная просьба сильнее всего остального: человек только что нажал иконку.
  if (v.summoned) return true;
  // Из комнаты должен быть выход, чем бы её ни открыли.
  if (v.inRoom) return true;
  if (v.muted) return false;
  return v.hasVideo;
}

function storageKey(): string {
  return `${KEY_PREFIX}${location.hostname}`;
}

export async function loadMuted(): Promise<boolean> {
  try {
    const key = storageKey();
    const stored = await chrome.storage.local.get(key);
    return stored[key] === true;
  } catch {
    // Контекст расширения умер — молчать по этой причине не будем.
    return false;
  }
}

export function saveMuted(muted: boolean): void {
  try {
    const req = muted
      ? chrome.storage.local.set({ [storageKey()]: true })
      : chrome.storage.local.remove(storageKey());
    void Promise.resolve(req).catch(() => {});
  } catch {
    /* не сохранилось — поведение не ломается */
  }
}

// Имя сайта для подписи в интерфейсе: «не показывать на animego.me».
export function siteLabel(): string {
  return location.hostname.replace(/^www\./u, '');
}
