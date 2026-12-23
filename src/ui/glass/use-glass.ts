// Стекло на элементе: ставит линзу и пересобирает её, когда сменился размер.
import { useLayoutEffect } from 'react';
import { isGecko } from '../../shared/platform';
import { lens } from './lens';
import type { RefObject } from 'react';
import type { Material } from './numbers';

let made = 0;

export const canBend = (): boolean => !isGecko() && CSS.supports('backdrop-filter', 'url(#a)');

export function useGlass(
  target: RefObject<HTMLElement | null>, defs: RefObject<SVGSVGElement | null>, material: Material, shown: boolean
): void {
  useLayoutEffect(() => {
    const el = target.current;
    const svg = defs.current;
    if (!shown || el === null || svg === null || !canBend()) return;
    let current: SVGElement | null = null;
    let size = '';

    const fit = (): void => {
      const [width, height] = [el.offsetWidth, el.offsetHeight];
      if (width === 0 || height === 0 || size === `${width}x${height}`) return;
      size = `${width}x${height}`;
      made += 1;
      const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, width / 2, height / 2);
      const next = lens(`mirix-lens-${made}`, width, height, radius, material);
      svg.append(next);
      // Прежний фильтр убираем после замены, иначе между ними мелькнул бы кадр без стекла.
      el.style.setProperty('--lens', `blur(${material.blur}px) url(#${next.id})`);
      current?.remove();
      current = next;
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.style.removeProperty('--lens');
      current?.remove();
    };
  }, [target, defs, material, shown]);
}
