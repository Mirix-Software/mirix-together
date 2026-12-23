// Своё имя в списке. По щелчку на том же месте появляется поле, как у имени файла в Finder. Enter и щелчок мимо
// сохраняют, Esc оставляет как было. В чужих строках имя просто написано.

import { useLayoutEffect, useRef, useState } from 'react';
import { MAX_NAME_LENGTH } from '../texts';
import { usePanel } from '../context';
import { words } from '../../words';
import type { ReactElement } from 'react';

function PencilIcon(): ReactElement {
  return (
    <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.1"
      strokeLinejoin="round" aria-hidden="true">
      <path d="M7.6 1.5l1.9 1.9-5.7 5.7-2.4.5.5-2.4z" />
    </svg>
  );
}

function NameField({ name, onDone }: { name: string; onDone: () => void }): ReactElement {
  const { panel } = usePanel();
  const field = useRef<HTMLInputElement>(null);
  // Enter и Esc убирают поле, и следом браузер присылает ещё и уход фокуса. Считается только первое.
  const done = useRef(false);

  useLayoutEffect(() => field.current?.select(), []);

  const finish = (typed: string): void => {
    if (done.current) return;
    done.current = true;
    const next = typed.trim();
    if (next === '' || next === name) onDone();
    else void panel.rename(next).then(onDone);
  };

  return (
    <input
      ref={field}
      className="name-field"
      aria-label={words.enter.name}
      maxLength={MAX_NAME_LENGTH}
      defaultValue={name}
      onBlur={(e) => {
        // Человек ушёл в другую программу. Вернётся и допишет.
        if (document.hasFocus()) finish(e.currentTarget.value);
      }}
      onKeyDown={(e) => {
        // Enter внутри иероглифической раскладки выбирает иероглиф, а не заканчивает ввод.
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter') finish(e.currentTarget.value);
        if (e.key === 'Escape') finish(name);
      }}
    />
  );
}

export function OwnName({ name }: { name: string }): ReactElement {
  const [editing, setEditing] = useState(false);
  if (editing) return <NameField name={name} onDone={() => setEditing(false)} />;
  return (
    <button className="own-name" title={words.person.rename} onClick={() => setEditing(true)}>
      <span className="pname">{name} ({words.person.you})</span>
      <PencilIcon />
    </button>
  );
}
