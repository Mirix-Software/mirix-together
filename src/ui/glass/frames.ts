// Слабая видеокарта. Смотрим, успевает ли браузер рисовать, когда панель открыли впервые и когда её тащат:
// тяжелее всего как раз перенос над играющим видео. Не успевает - снимаем линзу и меряем ещё раз. Стало
// заметно быстрее, значит дело было в ней, и до конца страницы остаётся простое размытие. Не стало - виновата
// сама страница, линзу возвращаем.
const FRAMES = 24;
const SETTLE_MS = 700;
const SLOW_MS = 24;
const WORTH = 0.8;

export const PLAIN = 'data-plain';
let restChecked = false;
let measuring = false;
let settled = false;

// Обычная длина кадра. null, если перенос кончился раньше, чем набралось кадров.
function typicalFrame(running: () => boolean): Promise<number | null> {
  return new Promise((resolve) => {
    const gaps: number[] = [];
    let last = 0;
    const step = (now: number): void => {
      if (!running()) return resolve(null);
      if (last !== 0) gaps.push(now - last);
      last = now;
      if (gaps.length < FRAMES) requestAnimationFrame(step);
      else resolve(gaps.sort((a, b) => a - b)[FRAMES / 2] ?? null);
    };
    requestAnimationFrame(step);
  });
}

// node - любой узел панели, running - пока ответ «да», замер имеет смысл.
export async function dropLensIfSlow(node: HTMLElement, running: () => boolean): Promise<void> {
  if (settled || measuring) return;
  measuring = true;
  const root = node.getRootNode();
  const host = root instanceof ShadowRoot ? root.host : node;
  const bent = await typicalFrame(running);
  if (bent !== null && bent > SLOW_MS && !document.hidden) {
    host.setAttribute(PLAIN, '');
    const plain = await typicalFrame(running);
    settled = plain !== null;
    if (plain === null || plain > bent * WORTH) host.removeAttribute(PLAIN);
  }
  measuring = false;
}

export async function dropLensIfSlowAtRest(host: HTMLElement): Promise<void> {
  if (restChecked) return;
  restChecked = true;
  await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
  await dropLensIfSlow(host, () => true);
}
