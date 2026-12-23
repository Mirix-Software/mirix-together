// Иконки строки синхры.
//
// Раньше здесь стояли эмодзи (✓ ≈ ⟳ ⏳ ⏸ 📺). Выглядели они как чужие: у
// каждой свой рисунок, свой вес и свой цвет от системного шрифта, а панель
// собрана в дизайн-системе MIRIX — тонкий контур, ровная сетка, палитра из
// четырёх акцентов.
//
// Поэтому здесь свои: один размер, одна толщина линии, цвет через
// currentColor. Акценты те же, что у точек состояния в списке участников
// (см. .pstate в styles.ts), — состояние читается одинаково в обоих местах.

import type { ReactElement } from 'react';

export type SyncKind = 'ok' | 'tune' | 'catch' | 'buffer' | 'pause' | 'ad' | 'idle';

const SIZE = 13;

// Пути нарисованы в сетке 16×16 и отмасштабированы: так линия остаётся ровной
// на любом экране, а не пляшет по полупикселям.
const PATHS: Record<SyncKind, ReactElement> = {
  // Сошлись — галочка.
  ok: <path d="M3.5 8.5l3 3 6-6.5" />,
  // Подтягиваем скоростью — «перемотка вперёд» двумя шевронами.
  tune: <path d="M3 4.5l4.5 3.5L3 11.5M9 4.5L13.5 8 9 11.5" />,
  // Догоняем перемоткой — круговая стрелка.
  catch: <path d="M13 8a5 5 0 1 1-1.6-3.7M13 3v3h-3" />,
  // Грузится — незамкнутая дуга, тот же мотив, что у спиннеров плееров.
  buffer: <path d="M8 3a5 5 0 1 0 5 5" />,
  // Пауза — две полосы, как на кнопке плеера.
  pause: <path d="M6 4v8M10 4v8" />,
  // Реклама — экран с треугольником.
  ad: <path d="M2.5 4h11v8h-11zM7 6.5l3 1.5-3 1.5z" />,
  // Нечего показывать — точка.
  idle: <path d="M8 8h.01" strokeWidth="7.4" />
};

interface Props {
  kind: SyncKind;
}

export function SyncIcon({ kind }: Props): ReactElement {
  return (
    <svg
      className={`ico ${kind}`}
      width={SIZE}
      height={SIZE}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[kind]}
    </svg>
  );
}
