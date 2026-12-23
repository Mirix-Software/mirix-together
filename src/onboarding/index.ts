// Страница выдачи доступа. Существует ради Firefox.
//
// Почему отдельная страница, а не запрос прямо по клику на иконке. В Firefox
// permissions.request() разрешён только из обработчика пользовательского ввода
// на СТРАНИЦЕ расширения; вызов из фонового скрипта — а именно так это устроено
// для Chrome (permissions/site-access.ts) — падает с
// «permissions.request may only be called from a user input handler».
// Проверено на Firefox 154: из фона — исключение, отсюда по клику — true.
//
// В Chrome эта страница не открывается: там host_permissions выдаются при
// установке, и просить нечего.

import { ALL_SITES_ORIGIN, KINOPOISK_ORIGINS, SITE_SCRIPT_ID } from '../background/config';
import { LANG } from '../shared/lang';
import { words } from '../words';

const state = document.getElementById('state') as HTMLDivElement;
const grantKp = document.getElementById('grant-kp') as HTMLButtonElement;
const grantAll = document.getElementById('grant-all') as HTMLButtonElement;
const logo = document.getElementById('logo') as HTMLImageElement;

logo.src = chrome.runtime.getURL('icons/icon128.png');

const { access } = words;
document.documentElement.lang = LANG;
document.title = access.page;
document.getElementById('title')!.textContent = access.title;
document.getElementById('why')!.textContent = access.why;
document.getElementById('why-all')!.textContent = access.whyAll;
grantKp.textContent = access.kinopoisk;
grantAll.textContent = access.all;
state.textContent = access.checking;

async function granted(): Promise<Set<string>> {
  try {
    const all = await chrome.permissions.getAll();
    return new Set(all.origins ?? []);
  } catch {
    return new Set();
  }
}

// Скрипт для всех сайтов прописывает фон, узнав о доступе. Обновить вкладку раньше - и она снова останется без него.
async function siteScriptReady(): Promise<void> {
  for (let i = 0; i < 20; i += 1) {
    if ((await chrome.scripting.getRegisteredContentScripts({ ids: [SITE_SCRIPT_ID] })).length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

// Был ли доступ к Кинопоиску ещё до нажатия. Тогда скрипт в его вкладках уже живёт, и фильм в них прерывать незачем.
let hadKinopoisk = false;

// Уже открытые вкладки контент-скрипт задним числом не накрывает: права
// появились, а скрипт в них не внедрён. Перезагружаем вкладки Кинопоиска, а с
// доступом ко всем сайтам и ту вкладку, с которой сюда пришли. Комната
// переживает это через sessionStorage.
async function reloadWatchTabs(): Promise<void> {
  const ids = new Set<number>();
  try {
    if (!hadKinopoisk) {
      const tabs = await chrome.tabs.query({ url: ['https://*.kinopoisk.ru/*', 'https://kinopoisk.ru/*'] });
      for (const { id } of tabs) if (id !== undefined) ids.add(id);
    }
    const from = Number(new URLSearchParams(location.search).get('tab'));
    if (from > 0 && (await granted()).has(ALL_SITES_ORIGIN)) {
      await siteScriptReady();
      ids.add(from);
    }
    for (const id of ids) chrome.tabs.reload(id).catch(() => {});
  } catch {
    /* прав на tabs.query может не быть — не страшно, человек перезагрузит сам */
  }
}

function show(text: string, cls: 'ok' | 'warn' | ''): void {
  state.textContent = text;
  state.className = `state ${cls}`.trim();
}

async function refresh(): Promise<void> {
  const origins = await granted();
  hadKinopoisk = origins.has(ALL_SITES_ORIGIN) || KINOPOISK_ORIGINS.every((o) => origins.has(o));
  if (origins.has(ALL_SITES_ORIGIN)) {
    show(access.allGiven, 'ok');
    grantKp.disabled = true;
    grantAll.disabled = true;
    return;
  }
  if (hadKinopoisk) {
    show(access.kinopoiskGiven, 'ok');
    grantKp.disabled = true;
    return;
  }
  show(access.none, 'warn');
}

// Обработчик намеренно НЕ асинхронный до самого request: любой await до вызова
// съедает признак пользовательского ввода, и Firefox отклоняет запрос.
function ask(button: HTMLButtonElement, origins: string[]): void {
  button.addEventListener('click', () => {
    let request: Promise<boolean>;
    try {
      request = chrome.permissions.request({ origins });
    } catch (e) {
      show(access.failed(String(e)), 'warn');
      return;
    }
    void request.then(async (ok) => {
      if (!ok) {
        show(access.refused, 'warn');
        return;
      }
      await reloadWatchTabs();
      await refresh();
    }).catch((e: unknown) => show(access.failed(String(e)), 'warn'));
  });
}

ask(grantKp, KINOPOISK_ORIGINS);
ask(grantAll, [ALL_SITES_ORIGIN]);
void refresh();
