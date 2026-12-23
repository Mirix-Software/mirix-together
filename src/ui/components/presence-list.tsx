// Список участников комнаты: кто смотрит, кто на паузе, кто грузит видео и на
// какой секунде каждый находится. На виду четверо, остальные прокруткой.

import { PresenceRow } from './presence-row';
import { usePanel } from '../context';
import { ROWS_SHOWN } from '../styles';
import type { ReactElement } from 'react';

export function PresenceList(): ReactElement {
  const { people } = usePanel().sync.view;
  return (
    <div className={people.length > ROWS_SHOWN ? 'list people more' : 'list people'}>
      {/* Свою строку держим по «me». После перезапуска сервера id у людей новые, и поле ника закрылось бы посреди слова. */}
      {people.map((person) => <PresenceRow key={person.me ? 'me' : person.id} person={person} />)}
    </div>
  );
}
