// Вид «в комнате»: код для друга, серия, участники, строка синхры и выход. Подсказки
// о расхождении стоят выше, см. notices.tsx.

import { useEffect, useState } from 'react';
import { PresenceList } from './presence-list';
import { SyncStatus } from './sync-status';
import { usePanel } from '../context';
import { words } from '../../words';
import type { Selection } from '../../sync/shared/protocol';
import type { ReactElement } from 'react';

const EMPTY_CODE = '––––––';
// Сколько на месте кода висит «скопировано!».
const COPY_FEEDBACK_MS = 900;

// «16 серия · AniLiberty» — что комната смотрит прямо сейчас. Видно всегда,
// а не только когда переключиться не вышло: это первое, что хочется проверить
// глазами, когда кажется, что вы смотрите разное.
export function episodeLine(picked: Selection | undefined): string {
  return names(picked).join(' · ');
}

const names = (picked: Selection | undefined): string[] =>
  [words.room.episode(picked?.episode?.label ?? ''), picked?.dub?.label ?? ''].filter(Boolean);

// Два листа внахлёст, как «Скопировать» в системе.
function CopyIcon(): ReactElement {
  return (
    <svg width="17" height="17" viewBox="0 0 17 17" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      <rect x="5.6" y="5.6" width="8.6" height="8.6" rx="2.4" />
      <path d="M3.9 11.2A2 2 0 0 1 2.8 9.4V4.8a2 2 0 0 1 2-2h4.6a2 2 0 0 1 1.8 1.1" />
    </svg>
  );
}

function PlayIcon(): ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 15 15" fill="currentColor" aria-hidden="true">
      <path d="M4 2.6v9.8a.7.7 0 0 0 1.1.6l7.4-4.9a.7.7 0 0 0 0-1.2L5.1 2A.7.7 0 0 0 4 2.6z" />
    </svg>
  );
}

// Своя карточка, устроена как строка человека ниже. Серия на месте имени, озвучка на месте состояния.
function EpisodeCard({ picked }: { picked: Selection | undefined }): ReactElement | null {
  const [title, dub] = names(picked);
  if (title === undefined) return null;
  return (
    <div className="list episode" title={episodeLine(picked)}>
      <span className="ava"><PlayIcon /></span>
      <span className="who">
        <span className="pname">{title}</span>
        {dub === undefined ? null : <span className="dub">{dub}</span>}
      </span>
    </div>
  );
}

export function RoomView(): ReactElement {
  const { sync, panel } = usePanel();
  const { code, watching } = sync.view;
  const [copyState, setCopyState] = useState<'idle' | 'ok' | 'err'>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), COPY_FEEDBACK_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [copyState]);

  const copyCode = (): void => {
    if (code === null) return;
    if (!navigator.clipboard?.writeText) {
      setCopyState('err');
      return;
    }
    navigator.clipboard.writeText(code).then(() => {
      setCopyState('ok');
    }).catch(() => {
      setCopyState('err');
    });
  };

  const leave = (): void => {
    panel.confirm({
      title: words.ask.leaveTitle,
      text: words.ask.leave,
      okLabel: words.ask.leaveOk,
      danger: true,
      action: () => panel.leave()
    });
  };

  return (
    <div className="view">
      <div
        className={copyState === 'idle' ? 'code' : 'code said'}
        role="button"
        tabIndex={0}
        title={words.room.copy}
        onClick={copyCode}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            copyCode();
          }
        }}
      >
        {copyState === 'ok'
          ? words.room.copied
          : copyState === 'err'
            ? words.room.notCopied
            : code ?? EMPTY_CODE}
        {copyState === 'idle' ? <CopyIcon /> : null}
      </div>
      <div className="muted">{words.room.share}</div>
      <EpisodeCard picked={watching?.picked} />
      <PresenceList />
      <SyncStatus />
      <button className="secondary" onClick={leave}>{words.room.leave}</button>
    </div>
  );
}
