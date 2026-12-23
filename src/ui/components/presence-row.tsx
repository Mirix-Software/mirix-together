// Одна строка списка участников. Слева кто это и что с ним происходит, справа числа: на какой он секунде и какая у
// него связь. Связь у каждого своя, по ней видно, из-за кого из двоих тормозит.

import { useRef } from 'react';
import { fmtTime } from '../../content/labels';
import { usePanel } from '../context';
import { OwnName } from './own-name';
import type { PanelPerson } from '../../sync/extension/panel';
import type { ReactElement } from 'react';

type PresenceKind = 'offline' | 'away' | 'other' | 'off' | 'pick' | 'ad' | 'buff' | 'play' | 'pause';

const STATE: Record<PresenceKind, string> = {
  offline: 'нет связи',
  away: 'не у плеера',
  other: 'на другой странице',
  off: 'видео не запущено',
  pick: 'выбирает видео',
  ad: 'реклама',
  buff: 'грузит видео',
  play: 'смотрит',
  pause: 'на паузе'
};

const KIND: Record<NonNullable<PanelPerson['mode']>, PresenceKind> = {
  moving: 'play',
  still: 'pause',
  idle: 'off',
  blocked: 'off',
  loading: 'buff',
  ad: 'ad',
  away: 'other',
  stuck: 'pick'
};

// С первого порога задержку уже можно заметить, со второго она мешает.
const PING_SLOW = 200;
const PING_BAD = 500;

// Три полоски связи и сам пинг. Чем хуже связь, тем меньше закрашено.
function Ping({ ms }: { ms: number }): ReactElement {
  const bars = ms >= PING_BAD ? 1 : ms >= PING_SLOW ? 2 : 3;
  return (
    <span className={`ping bars${bars}`} title="Пинг до сервера">
      <svg width="10" height="8" viewBox="0 0 10 8" fill="currentColor" aria-hidden="true">
        {[3, 5.5, 8].map((height, i) => (
          <rect key={height} x={i * 3.75} y={8 - height} width="2.5" height={height} rx=".8" opacity={i < bars ? 1 : 0.32} />
        ))}
      </svg>
      {Math.round(ms)} мс
    </span>
  );
}

interface Props {
  person: PanelPerson;
}

export function PresenceRow({ person }: Props): ReactElement {
  const { panel, sync } = usePanel();
  // Пока у комнаты нет видео, у плеера никого нет, что бы ни говорил движок.
  const nowhere = person.mode === null || sync.view.watching === null;
  const kind = !person.online ? 'offline' : nowhere ? 'away' : KIND[person.mode ?? 'away'];
  // Без своей связи о других знаем только прошлое.
  const stale = sync.view.link !== 'online' && !person.me;
  const initial = (Array.from(person.name.trim())[0] ?? '?').toUpperCase();
  // Пока идёт реклама или грузится плеер, секунды нет. Показываем последнюю известную.
  const known = useRef(0);
  if (person.position !== null) known.current = person.position;
  // Снимок приходит раз в секунду, между снимками секунды идущего видео досчитываем сами.
  const pos = known.current + (kind === 'play' ? panel.sinceView() : 0);
  const atPlayer = kind !== 'offline' && kind !== 'away' && kind !== 'other';

  // Исключить можно любого, кроме себя: комнаты приватные, «владельца» у них
  // нет — договариваются голосом.
  const kick = (): void => {
    panel.confirm({
      text: `Вы уверены, что хотите исключить участника ${person.name}?`,
      okLabel: 'Исключить',
      danger: true,
      action: () => panel.kick(person.id)
    });
  };

  return (
    <div className={person.me ? 'person me' : stale ? 'person stale' : 'person'}>
      <span className="ava">{initial}</span>
      <span className="who">
        {person.me ? <OwnName name={person.name} /> : <span className="pname" title={person.name}>{person.name}</span>}
        <span className={`pstate ${kind}`}>{STATE[kind]}</span>
      </span>
      <span className="nums">
        {atPlayer ? <span className="pmeta">{fmtTime(pos)}</span> : null}
        {person.ping === null || stale ? null : <Ping ms={person.ping} />}
      </span>
      {person.me ? null : (
        <button className="kick" title={`Исключить ${person.name}`} onClick={kick}>
          {/* Не «✕» из шрифта: у него свой вес и своя высота, рядом с
              контурными иконками он смотрится инородно. */}
          <svg width="9" height="9" viewBox="0 0 10 10" fill="none" stroke="currentColor"
            strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
          </svg>
        </button>
      )}
    </div>
  );
}
