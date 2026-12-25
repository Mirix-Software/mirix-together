// Снежинка в шапке панели. Включает и выключает новогодний вид, есть только в праздники.
import { usePanel } from '../context';
import { words } from '../../words';
import type { ReactElement } from 'react';

const ARM = 'M0 0V-6.6M-2 -6L0 -4.2L2 -6';

export function FestiveToggle(): ReactElement | null {
  const { panel } = usePanel();
  const { festive } = panel;
  if (festive === null) return null;
  const label = festive ? words.newYear.off : words.newYear.on;
  return (
    <button className="flake" title={label} aria-label={label} aria-pressed={festive} onClick={() => panel.setFestive(!festive)}>
      <svg width="16" height="16" viewBox="-8 -8 16 16" fill="none" stroke="currentColor" strokeWidth="1.2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {[0, 60, 120, 180, 240, 300].map((turn) => <path key={turn} d={ARM} transform={`rotate(${turn})`} />)}
      </svg>
    </button>
  );
}
