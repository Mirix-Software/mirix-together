// Всё, что просит внимания, встаёт в одно место, сразу под шапку. Панель прижата к кнопке нижним краем и растёт
// вверх, поэтому то, на что человек уже навёл мышь, остаётся под ней. Ошибки входа сюда не попадают, они
// показываются у самой формы, см. join-view.tsx.
import { useEffect } from 'react';
import { NoteCard } from './note';
import { RoomPrompt } from './room-prompt';
import { usePanel } from '../context';
import type { ReactElement } from 'react';

// Отказ без поля исправить нечем, прочитали - и хватит. Ошибка в коде ждёт, пока код исправят.
const REFUSAL_MS = 5000;

export function Notices(): ReactElement {
  const { panel } = usePanel();
  const { joined, refused, gone, hint } = panel;

  useEffect(() => {
    if (refused === null || refused.field !== undefined) return;
    const timer = setTimeout(() => panel.forgive(), REFUSAL_MS);
    return () => clearTimeout(timer);
  }, [refused, panel]);

  return (
    <>
      {gone === null ? null : <NoteCard className="error" note={gone} />}
      {joined && refused !== null ? <NoteCard className="error" note={refused} /> : null}
      {hint === null ? null : <NoteCard className="hint" note={hint} />}
      {joined ? <RoomPrompt /> : null}
    </>
  );
}
