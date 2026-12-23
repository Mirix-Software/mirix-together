import {
  ACCESS_PAGE,
  ALL_SITES_ORIGIN,
  CONTENT_SCRIPT_FILES,
  KINOPOISK_HOSTS,
  KINOPOISK_ORIGINS,
  SITE_SCRIPT_ID
} from '../config';
import { isGecko } from '../../shared/platform';

/**
 * Доступ к сайтам: снимок выданных origins, бейдж на иконке, динамическая
 * регистрация контент-скрипта и запрос прав по клику.
 *
 * Доступ к сайту сам себе выдать нельзя (защита Chrome), но можно попросить
 * нативным промптом. Пока доступа нет — красный «!» на иконке; клик по ней
 * вызывает запрос «Разрешить?» и внедряет скрипт на текущую вкладку.
 */
export class SiteAccess {
  // Снимок выданных прав. Нужен синхронно: permissions.request() обязан
  // вызываться прямо в обработчике клика — любой await до него теряет
  // user gesture, и Chrome отклоняет запрос.
  #grantedOrigins = new Set<string>();
  #syncQueue: Promise<void> = Promise.resolve();

  start(): void {
    this.#refreshGrantedOrigins();
    // Права поменялись — вместе с ними меняется и набор страниц, на которых
    // должен жить контент-скрипт. Раньше регистрация шла только на старте, и
    // выданный доступ «ко всем сайтам» вступал в силу лишь со следующего
    // запуска фона.
    chrome.permissions.onAdded.addListener(() => {
      this.#refreshGrantedOrigins();
      void this.registerSiteScripts();
    });
    chrome.permissions.onRemoved.addListener(() => {
      this.#refreshGrantedOrigins();
      void this.registerSiteScripts();
    });
    void this.registerSiteScripts();
  }

  // Firefox: показать страницу выдачи доступа, если его ещё нет. Зовётся при
  // установке — иначе человек видит расширение, которое молчит на всех сайтах,
  // и никакого намёка, что от него чего-то ждут.
  async openAccessPageIfNeeded(): Promise<void> {
    if (!isGecko()) return;
    try {
      const granted = await chrome.permissions.getAll();
      const origins = new Set(granted.origins ?? []);
      if (origins.has(ALL_SITES_ORIGIN)) return;
      if (KINOPOISK_ORIGINS.every((o) => origins.has(o))) return;
    } catch {
      return;
    }
    this.#openAccessPage();
  }

  // from - вкладка, на которой нажали иконку. Получив доступ, страница её обновит.
  #openAccessPage(from?: number): void {
    const query = from === undefined ? '' : `?tab=${from}`;
    chrome.tabs.create({ url: chrome.runtime.getURL(ACCESS_PAGE) + query }).catch(() => {});
  }

  hasOrigins(list: string[]): boolean {
    if (this.#grantedOrigins.has(ALL_SITES_ORIGIN)) return true;
    return list.every((o) => this.#grantedOrigins.has(o));
  }

  #refreshAccessBadge(): void {
    if (this.hasOrigins(KINOPOISK_ORIGINS)) {
      chrome.action.setBadgeText({ text: '' });
      chrome.action.setTitle({ title: 'Mirix Together — открыть панель' });
    } else {
      chrome.action.setBadgeText({ text: '!' });
      chrome.action.setBadgeBackgroundColor({ color: '#ff4d4d' });
      chrome.action.setTitle({ title: 'Mirix Together: нажми, чтобы разрешить доступ к Кинопоиску' });
    }
  }

  #refreshGrantedOrigins(): void {
    chrome.permissions.getAll((p) => {
      this.#grantedOrigins = new Set(p.origins ?? []);
      this.#refreshAccessBadge();
    });
  }

  // Пока прав на все сайты нет — скрипт живёт только на Кинопоиске (статический
  // content_scripts). После разрешения регистрируем его на всех https-страницах
  // и во всех фреймах. Вызовы сериализуем и проверяем текущую регистрацию,
  // чтобы не создавать окно без скрипта при каждом пробуждении SW.
  registerSiteScripts(): Promise<void> {
    this.#syncQueue = this.#syncQueue.catch(() => {}).then(() => this.#syncScripts());
    return this.#syncQueue;
  }

  async #syncScripts(): Promise<void> {
    let allowed = false;
    try {
      const granted = await chrome.permissions.getAll();
      allowed = (granted.origins ?? []).includes(ALL_SITES_ORIGIN);
    } catch {
      return;
    }

    let registered = false;
    if (typeof chrome.scripting.getRegisteredContentScripts === 'function') {
      try {
        const list = await chrome.scripting.getRegisteredContentScripts({ ids: [SITE_SCRIPT_ID] });
        registered = list.length > 0;
      } catch {
        registered = false;
      }
    }

    if (allowed && !registered) {
      try {
        await chrome.scripting.registerContentScripts([{
          id: SITE_SCRIPT_ID,
          matches: [ALL_SITES_ORIGIN],
          allFrames: true,
          js: CONTENT_SCRIPT_FILES,
          runAt: 'document_end'
        }]);
      } catch (e) {
        console.info('[KinoTogether] registerContentScripts failed:', e);
      }
      return;
    }

    if (!allowed && registered) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [SITE_SCRIPT_ID] });
      } catch {
        /* уже снят */
      }
    }
  }

  #httpsHost(rawUrl: string): string | null {
    try {
      const url = new URL(rawUrl);
      return url.protocol === 'https:' ? url.hostname : null;
    } catch {
      return null;
    }
  }

  // Кинопоиск — базовые права. Любой другой сайт — одно разрешение на все
  // сайты: иначе пришлось бы выпрашивать доступ отдельно под каждый вложенный
  // домен плеера, а их не угадать.
  #wantedOrigins(host: string): string[] {
    const isKinopoisk = KINOPOISK_HOSTS.has(host);
    return isKinopoisk && !this.#grantedOrigins.has(ALL_SITES_ORIGIN)
      ? KINOPOISK_ORIGINS
      : [ALL_SITES_ORIGIN];
  }

  #inject(tabId: number): void {
    chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      files: CONTENT_SCRIPT_FILES
    }).then(() => {
      // Тайтл иконки обещает открыть панель — открываем.
      chrome.tabs.sendMessage(tabId, { evt: 'toggle-panel' }).catch(() => {});
    }).catch(() => {});
  }

  // Обработчик клика по иконке. Метод намеренно синхронный: до вызова
  // chrome.permissions.request не должно быть ни одного await, иначе теряется
  // user gesture и Chrome отклонит запрос.
  handleActionClick(tab: chrome.tabs.Tab): void {
    if (tab.id === undefined || !tab.url) return;
    const host = this.#httpsHost(tab.url);
    if (host === null) return;

    const tabId = tab.id;
    const wanted = this.#wantedOrigins(host);
    if (this.hasOrigins(wanted)) {
      this.#inject(tabId);
      return;
    }

    // Firefox: отсюда просить нельзя. permissions.request() разрешён только из
    // обработчика ввода на СТРАНИЦЕ расширения, а клик по иконке приходит в
    // фоновый скрипт — вызов падает с «may only be called from a user input
    // handler», и человек не получает ни прав, ни объяснения. Открываем
    // страницу, где кнопка запросит их сама.
    if (isGecko()) {
      this.#openAccessPage(tabId);
      return;
    }

    // permissions.request обязан вызываться синхронно в обработчике клика —
    // любой await до него теряет user gesture, и Chrome отклонит запрос.
    chrome.permissions.request({ origins: wanted }, (granted) => {
      void chrome.runtime.lastError; // отказ — не страшно, activeTab покроет клик
      this.#refreshGrantedOrigins();
      if (!granted) {
        this.#inject(tabId);
        return;
      }
      // Права только что выданы: уже загруженные фреймы плеера инъекцией задним
      // числом надёжно не накрыть — перезагружаем вкладку. Комната переживёт
      // это через sessionStorage.
      void this.registerSiteScripts().then(() => chrome.tabs.reload(tabId));
    });
  }
}
