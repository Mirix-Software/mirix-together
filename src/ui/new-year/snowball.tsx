// Снежок в строке друга. Нажали, и он летит через строку в кружок с буквой, а вместо него лепится новый. Рука у человека
// одна, поэтому новые лепятся сразу во всех строках. На экране друга тем временем разбивается большой, см. splash.ts.
import { useRef } from 'react';
import { usePanel } from '../context';
import { words } from '../../words';
import type { PanelPerson } from '../../sync/extension/panel';
import type { CSSProperties, ReactElement } from 'react';

const BALL = 'M-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0ZM2.5 -1a2.7 2.7 0 1 0 5.5 0a2.7 2.7 0 1 0 -5.5 0ZM.6 4.2a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0ZM-3.9 4.7a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0ZM-6.4 3.9a2.7 2.7 0 1 0 5.4 0a2.7 2.7 0 1 0 -5.4 0ZM-8 .8a2.9 2.9 0 1 0 5.9 0a2.9 2.9 0 1 0 -5.9 0ZM-6.7 -3.4a3.1 3.1 0 1 0 6.3 0a3.1 3.1 0 1 0 -6.3 0ZM-2.9 -5.3a2.8 2.8 0 1 0 5.7 0a2.8 2.8 0 1 0 -5.7 0ZM.2 -3.5a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0Z';

function Ball(): ReactElement {
  return (
    <svg width="20" height="20" viewBox="-10 -10 20 20" aria-hidden="true">
      <path d={BALL} fill="#9fb9e2" transform="translate(.4 .9)" />
      <path d={BALL} fill="#fff" transform="translate(-.2 -.3) scale(.96)" />
      <path d="M-1.5 4.6A5 5 0 0 0 4.6 -1.5" fill="none" stroke="#cfdff5" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function Snowball({ person }: { person: PanelPerson }): ReactElement {
  const { panel } = usePanel();
  const button = useRef<HTMLButtonElement>(null);
  // Сколько точек лететь до кружка с буквой.
  const way = useRef(0);
  const { target } = panel;

  const toss = (): void => {
    const from = button.current?.getBoundingClientRect();
    const to = button.current?.parentElement?.querySelector('.ava')?.getBoundingClientRect();
    if (from === undefined || to === undefined) return;
    way.current = to.x + to.width / 2 - from.x - from.width / 2;
    panel.throwSnowball(person.id);
  };

  return (
    <>
      <button
        ref={button}
        className={target === null ? 'snowball' : 'snowball thrown'}
        title={words.newYear.toss}
        aria-label={words.newYear.tossAt(person.name)}
        disabled={target !== null}
        onClick={toss}
      >
        <Ball />
      </button>
      {target === person.id ? (
        <>
          <span className="flying" style={{ '--way': `${way.current}px` } as CSSProperties}><Ball /></span>
          <span className="snowed"><Ball /></span>
        </>
      ) : null}
    </>
  );
}
