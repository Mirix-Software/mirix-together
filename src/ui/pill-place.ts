// Где стоит пилюля и когда её видно.
//
// Правый нижний угол — самое занятое место на любом сайте: там живут
// чат-виджеты, кнопка «наверх», а у плееров — полноэкранный режим, настройки и
// трансляция. Пилюля садится ровно на них.
//
// Автоматика тут не работает, и вот почему.
//
// «Стать прозрачной и сквозной в покое» кажется решением, но им не является:
// чтобы нажать кнопку сайта под нашей, курсор надо к ней подвести — а подвести
// к ней значит подвести к нашей, и она тут же снова становится плотной.
// Замкнутый круг.
//
// «Самой отъезжать от чужой кнопки» — угадывание: понять, что под нами
// кликабельное, можно лишь по косвенным признакам (button, a, role,
// cursor: pointer), а половина виджетов вешает обработчик на обычный div.
//
// Поэтому решение простое и честное: место выбирает человек. Один раз перетащил
// — и для этого сайта вопрос закрыт навсегда. А чтобы не мозолило глаза, пока
// смотришь, пилюля живёт в ритме контролов плеера: видео идёт и курсор стоит —
// прячемся; любое движение мыши — показываемся.

const KEY_PREFIX = 'pillPos:';
// Пилюля 52×52 плюс отступ: столько нужно, чтобы она не вылезла за край.
const EDGE = 12;
const PILL = 52;
const PANEL_WIDTH = 330;

export interface PillPos {
  // Отступы от правого и нижнего края, в пикселях.
  right: number;
  bottom: number;
}

export const DEFAULT_POS: PillPos = { right: 24, bottom: 24 };

function storageKey(): string {
  return `${KEY_PREFIX}${location.hostname}`;
}

// Держим пилюлю в пределах окна: человек мог перетащить её при широком окне, а
// вернуться на узком, и она оказалась бы за краем.
export function clampPos(pos: PillPos, width: number, height: number): PillPos {
  const maxRight = Math.max(EDGE, width - PILL - EDGE);
  const maxBottom = Math.max(EDGE, height - PILL - EDGE);
  return {
    right: Math.min(Math.max(EDGE, pos.right), maxRight),
    bottom: Math.min(Math.max(EDGE, pos.bottom), maxBottom)
  };
}

// До целой точки экрана. Во время переноса панель едет готовой картинкой, и на дробном месте её текст
// расплывался бы.
export function snapPos(pos: PillPos): PillPos {
  const snap = (v: number): number => Math.round(v * devicePixelRatio) / devicePixelRatio;
  return { right: snap(pos.right), bottom: snap(pos.bottom) };
}

export async function loadPos(): Promise<PillPos> {
  try {
    const key = storageKey();
    const stored = await chrome.storage.local.get(key);
    const raw = stored[key] as Partial<PillPos> | undefined;
    if (typeof raw?.right !== 'number' || typeof raw?.bottom !== 'number') return DEFAULT_POS;
    return { right: raw.right, bottom: raw.bottom };
  } catch {
    // Контекст расширения умер — встанем на место по умолчанию.
    return DEFAULT_POS;
  }
}

export function savePos(pos: PillPos): void {
  try {
    void Promise.resolve(chrome.storage.local.set({ [storageKey()]: pos })).catch(() => {});
  } catch {
    /* не сохранилось — не беда, поведение не ломается */
  }
}

export interface Viewport {
  width: number;
  height: number;
}

// Куда ставить панель. Она открывается от пилюли и с того же края, но обязана
// целиком помещаться в окно: пилюлю можно утащить хоть в верхний угол, и
// раскрываться оттуда вверх ей некуда.
//
// Хватает места сверху — открываем вверх, не хватает — вниз, и в обоих случаях
// прижимаем к краям. Высота приходит замеренной, а не угадывается: она зависит
// от содержимого (список участников, подсказки про рекламу).
export interface PanelBox {
  right: number;
  bottom?: number;
  top?: number;
}

// Запись края панели в стиль узла.
//
// Живёт здесь, а не в компоненте, по существу: у этих трёх свойств должен быть
// РОВНО ОДИН хозяин. Раньше их писали двое — React из своего style-пропа и
// перетаскивание напрямую в узел, — а React сравнивает свой прошлый проп с
// новым, а не с тем, что в DOM. Стёртые за его спиной края он не восстанавливал:
//
//   клик по пилюле → перенос кончился, края стёрты
//   panel.toggle() → перерисовка, но style-проп не изменился (pos тот же)
//   → React не пишет ничего → у панели нет ни одного края
//   → она встаёт на своё статическое место, отдельно от пилюли
//
// Стирания здесь нет намеренно: край выставляется всегда, на любой позиции.
export function applyPanelBox(
  style: { right: string; bottom: string; top: string; transformOrigin: string },
  pos: PillPos,
  height: number,
  view: Viewport
): void {
  const box = panelBox(pos, height, view);
  style.right = `${box.right}px`;
  // Панель вырастает из середины пилюли и туда же сворачивается.
  const fromRight = pos.right + PILL / 2 - box.right;
  const fromEdge = box.bottom === undefined
    ? `${view.height - pos.bottom - PILL / 2 - (box.top ?? 0)}px`
    : `calc(100% + ${box.bottom - pos.bottom - PILL / 2}px)`;
  style.transformOrigin = `calc(100% - ${fromRight}px) ${fromEdge}`;
  // Ровно один вертикальный край: второй обязателен к сбросу, иначе панель
  // растянется от верха до низа.
  style.bottom = box.bottom === undefined ? '' : `${box.bottom}px`;
  style.top = box.top === undefined ? '' : `${box.top}px`;
}

// Насколько панель уехала, пока пилюлю тащат. Сдвигом, а не краями: его ведёт видеокарта, и раскладку
// страницы на каждый кадр пересчитывать не нужно. Считаем от тех же краёв, что стоят в стиле, поэтому у
// края экрана панель упирается, а не уезжает за него.
export function panelShift(from: PillPos, to: PillPos, height: number, view: Viewport): string {
  const corner = (pos: PillPos): { x: number; y: number } => {
    const { right, bottom, top } = panelBox(pos, height, view);
    return { x: view.width - right, y: top ?? view.height - (bottom ?? 0) - height };
  };
  const [a, b] = [corner(from), corner(to)];
  return `${b.x - a.x}px ${b.y - a.y}px`;
}

export function panelBox(pos: PillPos, height: number, view: Viewport): PanelBox {
  const maxRight = Math.max(EDGE, view.width - PANEL_WIDTH - EDGE);
  const right = Math.min(Math.max(EDGE, pos.right), maxRight);
  const limit = Math.max(EDGE, view.height - height - EDGE);
  // Пока не замерили — держимся привычного поведения: вверх от пилюли.
  const fitsAbove = height === 0 || view.height - pos.bottom - PILL >= height + EDGE;
  if (fitsAbove) return { right, bottom: Math.min(pos.bottom + PILL + EDGE, limit) };
  return { right, top: Math.min(view.height - pos.bottom + EDGE, limit) };
}
