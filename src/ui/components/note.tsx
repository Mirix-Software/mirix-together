// Карточка с сообщением: значок, что случилось и что сделать.
import type { Note } from '../texts';
import type { ReactElement } from 'react';

export function WarnIcon({ size = 18 }: { size?: number }): ReactElement {
  return (
    <svg className="warn" width={size} height={size} viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="8" fill="currentColor" />
      <path d="M9 4.9v4.8M9 12.7h.01" stroke="#1c1b22" strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </svg>
  );
}

interface Props {
  // error - отказ, hint - нужно что-то сделать, prompt - вкладка и комната разошлись.
  className: 'error' | 'hint' | 'prompt';
  note: Note;
}

export function NoteCard({ className, note: { title, text, calm = false } }: Props): ReactElement {
  return (
    <div className={calm ? `note calm ${className}` : `note ${className}`} role="status">
      <WarnIcon />
      <div>
        <div>{title}</div>
        {text === undefined ? null : <div className="muted">{text}</div>}
      </div>
    </div>
  );
}
