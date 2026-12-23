// Адрес сервера и всё, что связано с доступом к сайтам.
// На /ws в том же процессе живёт прежний сервер, он нужен тем, кто ещё не обновил расширение.
export const SERVER = 'wss://kino.mirix.tv/ws/v3';

export const KINOPOISK_HOSTS = new Set(['hd.kinopoisk.ru', 'www.kinopoisk.ru', 'kinopoisk.ru']);
export const KINOPOISK_ORIGINS = Array.from(KINOPOISK_HOSTS, (h) => `https://${h}/*`);
// Домены плееров во вложенных фреймах угадать нельзя, поэтому для прочих сайтов просим одно
// разрешение на все.
export const ALL_SITES_ORIGIN = 'https://*/*';
// Тот же список стоит в manifest.json, менять их вместе.
export const CONTENT_SCRIPT_FILES = ['dist/content.js'];
// Под этим именем он прописан на всех сайтах, когда доступ выдан.
export const SITE_SCRIPT_ID = 'kino-generic';
// Страница выдачи доступа, нужна только Firefox.
export const ACCESS_PAGE = 'dist/onboarding.html';
