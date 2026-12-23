// Диалог подтверждения — поверх содержимого панели, чтобы решение принималось
// осознанно, а не мимо кнопки. Спрашивают им выход из комнаты и исключение
// участника; сам элемент в разметке живёт всегда, показывается классом open.

import { useEffect, useRef } from 'react';
import { usePanel } from '../context';
import { words } from '../../words';
import type { ReactElement } from 'react';

export function ConfirmDialog(): ReactElement {
  const { panel } = usePanel();
  const request = panel.dialog;
  const confirmRef = useRef<HTMLButtonElement>(null);
  // Вопрос гаснет плавно, и всё это время на нём остаётся прежний текст.
  const asked = useRef(request);
  if (request !== null) asked.current = request;
  const shown = asked.current;

  useEffect(() => {
    if (request === null) return;
    confirmRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        // Закрытие снимает эффект сразу, поэтому парный keyup иначе уйдёт на страницу.
        const swallowKeyUp = (up: KeyboardEvent): void => {
          if (up.key !== 'Escape') return;
          up.stopPropagation();
          document.removeEventListener('keyup', swallowKeyUp, { capture: true });
        };
        document.addEventListener('keyup', swallowKeyUp, { capture: true });
        setTimeout(() => document.removeEventListener('keyup', swallowKeyUp, { capture: true }), 1000);
        panel.closeDialog();
      }
    };
    document.addEventListener('keydown', onKeyDown, { capture: true });
    return () => document.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [request, panel]);

  return (
    <div
      className={request === null ? 'dialog' : 'dialog open'}
      role="dialog"
      aria-modal="true"
      aria-hidden={request === null}
    >
      <h3>{shown?.title ?? words.ask.title}</h3>
      <p>{shown?.text}</p>
      <div className="row">
        <button className="secondary" onClick={() => panel.closeDialog()}>
          {words.ask.cancel}
        </button>
        <button ref={confirmRef} className={shown?.danger ? 'danger' : ''} onClick={() => panel.acceptDialog()}>
          {shown?.okLabel}
        </button>
      </div>
    </div>
  );
}
