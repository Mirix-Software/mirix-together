// Мост в главный мир страницы кинопоиска.
//
// Зачем он вообще нужен. Плеер кинопоиска знает про свои пропускаемые куски
// точно и заранее — в props его React-компонента лежит `skippableFragments`:
//
//     PREROLL: 0–33      ← рекламная заставка
//     INTRO:   33–41
//     INTRO:   135–227
//     CREDITS: 1367–1459
//
// PREROLL лежит ВНУТРИ таймлайна серии, то есть нулевая секунда самого
// эпизода — это 33-я секунда потока. У другого участника ролик другой длины,
// и у него это, скажем, 15-я. Ровно на эту разницу у нас и расходятся
// currentTime при одной и той же секунде серии, и без неё синхра врёт весь
// эпизод. Кнопка «Пропустить», кстати, ведёт туда же — на `endTime` активного
// фрагмента, а не «вперёд на N секунд».
//
// Почему отдельный файл, а не часть контент-скрипта. Свойство `__reactFiber$…`
// страница вешает на DOM-узел из СВОЕГО мира, а контент-скрипт живёт в
// изолированном и таких свойств не видит: делятся только сами узлы, но не
// навешанные на них поля. Поэтому этот файл объявлен в манифесте с
// `"world": "MAIN"` — он выполняется в мире страницы.
//
// Обратно данные отдаём через data-атрибут на <html>: атрибуты — это уже сам
// DOM, они видны обоим мирам, и читать их можно синхронно, без переписки
// сообщениями.
//
// Второе дело моста — play() и pause() самого плеера. Они переопределены на
// элементе в мире страницы и ведут признак «должен играть», по которому плеер
// запускает себя после каждой перемотки. Контент-скрипт до них не достаёт и
// просит событием на <video>. Больше мост на странице ничего не трогает.

import { SITE_PAUSE_EVENT, SITE_PLAY_EVENT } from '../shared/site-events';

const ATTR = 'mirixFragments';
const POLL_MS = 1000;
// Якоря, от которых поднимаемся по дереву компонентов. Первый — кнопка самого
// ролика, она ближе всех к нужным props; остальные живут дольше.
const ANCHORS = [
  '[data-tid$="rollView"] button',
  '[data-tid="MoviePlayerControlPanel"]',
  '[data-tid="Timeline"]',
  '[data-tid="EpisodePlayerView"]'
];
// Выше этого по дереву подниматься незачем: нужные props лежат близко.
const MAX_DEPTH = 40;

interface Fragment {
  type: string;
  startTime: number;
  endTime: number;
}

function fiberOf(node: Element): unknown {
  for (const key of Object.keys(node)) {
    if (key.startsWith('__reactFiber$')) return (node as unknown as Record<string, unknown>)[key];
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function readFragments(value: unknown): Fragment[] | null {
  if (!Array.isArray(value)) return null;
  const out: Fragment[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const { type, startTime, endTime } = item;
    if (typeof type !== 'string') continue;
    if (typeof startTime !== 'number' || typeof endTime !== 'number') continue;
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) continue;
    out.push({ type, startTime, endTime });
  }
  return out.length > 0 ? out : null;
}

// Поднимаемся от узла по цепочке .return, пока не встретим компонент, у
// которого в props есть список фрагментов.
function fragmentsFrom(node: Element): Fragment[] | null {
  let fiber = fiberOf(node);
  for (let depth = 0; depth < MAX_DEPTH && isRecord(fiber); depth += 1) {
    const props = fiber.memoizedProps ?? fiber.pendingProps;
    if (isRecord(props)) {
      const found = readFragments(props.skippableFragments);
      if (found !== null) return found;
    }
    fiber = fiber.return;
  }
  return null;
}

function collect(): Fragment[] | null {
  for (const selector of ANCHORS) {
    for (const node of document.querySelectorAll(selector)) {
      try {
        const found = fragmentsFrom(node);
        if (found !== null) return found;
      } catch {
        /* чужая внутренняя структура — ошибаться тут нормально */
      }
    }
  }
  return null;
}

function publish(): void {
  let payload: string | null = null;
  try {
    const fragments = collect();
    if (fragments !== null) payload = JSON.stringify(fragments);
  } catch {
    payload = null;
  }
  const root = document.documentElement;
  // Пока плеер закрыт, фрагментов нет — атрибут убираем, чтобы контент-скрипт
  // не считал сдвиг по данным прошлой серии.
  if (payload === null) delete root.dataset[ATTR];
  else if (root.dataset[ATTR] !== payload) root.dataset[ATTR] = payload;
}

publish();
setInterval(publish, POLL_MS);

document.addEventListener(SITE_PAUSE_EVENT, (e) => {
  if (e.target instanceof HTMLVideoElement) e.target.pause();
}, true);
document.addEventListener(SITE_PLAY_EVENT, (e) => {
  // Отказ автозапуска разбирает контент-скрипт: он зовёт play() сразу следом.
  if (e.target instanceof HTMLVideoElement) e.target.play().catch(() => {});
}, true);
