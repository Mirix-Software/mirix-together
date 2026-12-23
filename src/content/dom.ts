// Чтение страницы. Ничего не меняет.

export type Stop = () => void;

export function textOf(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/gu, ' ').trim();
}

export function isVisible(el: Element): boolean {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

export function targetOf(e: Event): Element | null {
  const target = e.composedPath()[0] ?? e.target;
  return target instanceof Element ? target : null;
}

export function onEvents(target: EventTarget, types: readonly string[], listener: (e: Event) => void): Stop {
  const options = { capture: true, passive: true };
  for (const type of types) target.addEventListener(type, listener, options);
  return () => {
    for (const type of types) target.removeEventListener(type, listener, options);
  };
}

export function every(ms: number, run: () => void): Stop {
  const timer = setInterval(run, ms);
  return () => clearInterval(timer);
}

export function together(...stops: Stop[]): Stop {
  return () => {
    for (const stop of stops) stop();
  };
}

// Ждёт, пока условие выполнится, и отвечает, дождалось ли. again зовёт перед каждым ожиданием: сайты
// показывают кнопки раньше, чем начинают их слушать, и нажимать приходится не один раз.
export function until(
  done: () => boolean,
  { every, limit, again }: { every: number; limit: number; again?: () => void }
): Promise<boolean> {
  const end = performance.now() + limit;
  return new Promise((resolve) => {
    const check = (): void => {
      if (done()) resolve(true);
      else if (performance.now() > end) resolve(false);
      else {
        again?.();
        setTimeout(check, every);
      }
    };
    check();
  });
}
