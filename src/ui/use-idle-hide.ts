// Накладка живёт в ритме контролов плеера: идёт просмотр и курсор стоит —
// уходим с глаз целиком, любое движение мыши или клавиша — возвращаемся.
//
// Уходит именно ВСЯ накладка, и пилюля, и панель. Прятать одну пилюлю нельзя:
// панель к ней привязана и повисла бы в воздухе, а главное — плеер убирает
// свои контролы целиком, и наполовину исчезающая чужая панель выглядит
// поломкой, а не задумкой.
//
// Исчезаем полностью (opacity: 0 + pointer-events: none), а не бледнеем:
// полупрозрачная кнопка съедает клик по кнопке сайта под ней ровно так же, как
// непрозрачная, — толку от полумеры нет.

import { useEffect, useRef, useState } from 'react';
import { usePanel } from './context';

// Столько тишины после последнего движения мыши считаем «смотрят».
const IDLE_HIDE_MS = 2600;

export function useIdleHide(isInteracting?: () => boolean): boolean {
  const { sync, player, panel } = usePanel();
  const [hidden, setHidden] = useState(false);
  const interactingRef = useRef(isInteracting);
  interactingRef.current = isInteracting;

  useEffect(() => {
    // «Идёт просмотр» — это и своё видео, и видео во фрейме, и играющая
    // комната. Смотреть можно и в одиночку, ещё не создав комнату, и мешать в
    // этот момент ничуть не лучше.
    const watching = (): boolean => {
      const { state } = sync.view;
      if (state === 'together' || state === 'catching') return true;
      return player.playing() || sync.view.people.some((p) => p.me && p.mode === 'moving');
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    const tryHide = (): void => {
      timer = null;
      // Вопрос на экране или наведение/перенос пилюли должны удерживать накладку.
      if (panel.dialog !== null || interactingRef.current?.()) {
        timer = setTimeout(tryHide, IDLE_HIDE_MS);
        return;
      }
      if (!watching()) return;
      setHidden(true);
    };
    const schedule = (): void => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(tryHide, IDLE_HIDE_MS);
    };
    const arm = (): void => {
      setHidden(false);
      schedule();
    };

    arm();
    const unsubStore = panel.store.subscribe(() => {
      if (!watching()) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        setHidden(false);
      } else if (timer === null) {
        schedule();
      }
    });
    const unsubActivity = panel.onActivity(arm);
    document.addEventListener('mousemove', arm, { passive: true });
    // capture: true — чтобы ввод в инпутах панели (где мы останавливаем
    // всплытие на shadow root) тоже считался активностью.
    document.addEventListener('keydown', arm, { capture: true, passive: true });
    return () => {
      if (timer) clearTimeout(timer);
      unsubStore();
      unsubActivity();
      document.removeEventListener('mousemove', arm);
      document.removeEventListener('keydown', arm, { capture: true });
    };
  }, [sync, player, panel]);

  return hidden;
}
