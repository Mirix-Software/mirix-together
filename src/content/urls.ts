// Адреса страниц и плееров в виде, одинаковом у всех участников.

// Параметры, которые у двоих на одной и той же странице разные: метки переходов и номера сессий.
const PERSONAL_PARAMS = new Set([
  'from', 'source', 'ysclid', 'rs', 'playingContentId', 'watchDeviceId', 'rt', 'localSessionId'
]);
const EPISODE_PARAMS = new Set(['season', 'episode', 'e', 's', 'ep', 'seria', 'series']);
// Одноразовые параметры в адресах плееров.
const VOLATILE_PARAMS = new Set([
  'token', 'sign', 'sig', 'signature', 'expires', 'uid', 'rand', 'hash', 'session', 'start_from', '_',
  't', 'ts', 'kp.user', 'd', 'd_sign', 'pd', 'pd_sign', 'ref', 'ref_sign'
]);
const AD_HOSTS = [
  'yandex.', 'adfox', 'googlesyndication', 'doubleclick', 'imasdk', 'buzzoola', 'adriver',
  'mediametrics', 'criteo', 'admixer',
  // Полоса old.yummyani.me, в ней без звука крутится получасовое видео с Rutube.
  'adfinity'
];
// Серия прямо в пути: /naruto/season-2/episode-3.html.
const EPISODE_IN_PATH = /([/_-](?:episode|ep|seria|seriya|serija|серия)[-_/]?)(\d{1,4})(?=[./_-]|$)/iu;
const SEASON_IN_PATH = /[/_-](?:season|sezon|сезон)[-_/]?(\d{1,2})(?=[./_-]|$)/iu;

// Ключи собираем через forEach, а не через [...keys()]: в контент-скрипте Firefox итератор
// URLSearchParams за Xray-обёрткой не виден, и разворот падает с TypeError.
function dropParams(url: URL, drop: (key: string, value: string) => boolean): void {
  const doomed: string[] = [];
  url.searchParams.forEach((value, key) => {
    if (drop(key, value)) doomed.push(key);
  });
  for (const key of doomed) url.searchParams.delete(key);
  url.searchParams.sort();
  url.hash = '';
}

const isPersonal = (key: string): boolean => PERSONAL_PARAMS.has(key) || key.startsWith('utm_');

// Кинопоиск ставит в адрес пустой watch=, пока открыт плеер. У карточки того же фильма его нет.
const PLAYER_MARK = 'watch';
const isPlayerMark = (key: string, value: string): boolean => key === PLAYER_MARK && value === '';
// В онлайн-кинотеатре Кинопоиска фильм это путь. В параметрах, кроме серии и плеера, лежит только личное, например
// открытая вкладка карточки. По лишнему параметру двое на одном фильме решили бы, что смотрят разное.
const CINEMA_PARAMS = new Set(['season', 'episode', PLAYER_MARK]);

export const isCinemaFilm = ({ hostname, pathname }: { hostname: string; pathname: string }): boolean =>
  hostname === 'hd.kinopoisk.ru' && pathname.startsWith('/film/');

function dropPersonal(url: URL): void {
  const cinema = isCinemaFilm(url);
  dropParams(url, (key) => isPersonal(key) || (cinema && !CINEMA_PARAMS.has(key)));
}

function parse(raw: string, base?: string): URL | null {
  try {
    return new URL(raw, base);
  } catch {
    return null;
  }
}

export function decoded(path: string): string {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

export const isSafeAddress = (raw: string): boolean => parse(raw)?.protocol === 'https:';

export interface Address {
  // Страница без номера серии: по ней узнаём, что фильм тот же.
  film: string;
  // Адрес без личных параметров, его можно отдать другу.
  url: string;
  season: string;
  // Пусто, если адрес про серию ничего не говорит.
  episode: string;
}

export function readAddress(href: string): Address | null {
  const url = parse(href);
  if (url === null || url.protocol !== 'https:') return null;
  dropPersonal(url);
  const inPath = EPISODE_IN_PATH.exec(decoded(url.pathname));
  const episode = url.searchParams.get('episode') ?? url.searchParams.get('ep') ?? inPath?.[2] ?? '';
  const season = url.searchParams.get('season') ?? SEASON_IN_PATH.exec(decoded(url.pathname))?.[1] ?? '';
  const film = new URL(url);
  dropParams(film, (key, value) => EPISODE_PARAMS.has(key.toLowerCase()) || isPlayerMark(key, value));
  const path = decoded(film.pathname).replace(EPISODE_IN_PATH, '$1').replace(SEASON_IN_PATH, '/season');
  return { film: `${film.hostname.replace(/^www\./u, '')}${path}${film.search}`, url: url.href, season, episode };
}

// Та же страница, но с другой серией. null, если серия в адресе не живёт.
export function addressOfEpisode(href: string, season: string, episode: string): string | null {
  const url = parse(href);
  if (url === null) return null;
  dropPersonal(url);
  const path = decoded(url.pathname);
  if (EPISODE_IN_PATH.test(path)) {
    url.pathname = path.replace(EPISODE_IN_PATH, `$1${episode}`)
      .replace(SEASON_IN_PATH, (part, old: string) => (season === '' ? part : part.replace(old, season)));
    return url.href;
  }
  url.searchParams.set(url.searchParams.has('ep') ? 'ep' : 'episode', episode);
  if (season !== '') url.searchParams.set('season', season);
  return url.href;
}

export function isAdFrame(src: string): boolean {
  const lower = src.toLowerCase();
  return AD_HOSTS.some((hint) => lower.includes(hint));
}

// Длинная каша из букв и цифр это ключ доступа, у каждого человека свой.
const looksRandom = (value: string): boolean =>
  value.length >= 24 && /\d/u.test(value) && /[a-z]/iu.test(value) && !/[\s/.]/u.test(value);

// Адрес плеера, по которому двое поймут, что серия одна. Кириллицу и пробелы в пути браузер отдаёт
// то как есть, то закодированными, поэтому путь приводим к одной форме.
export function frameAddress(raw: string): string {
  const url = parse(raw, location.href);
  if (url === null || url.protocol !== 'https:') return '';
  dropParams(url, (key, value) => VOLATILE_PARAMS.has(key.toLowerCase()) || looksRandom(value));
  return `https://${url.host}${encodeURI(decoded(url.pathname))}${url.search}`;
}
