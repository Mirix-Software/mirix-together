// Блок подсказок в панели: комната и вкладка разошлись — надо объяснить, что
// именно не так, и дать ровно те кнопки, которые тут уместны. Автоматически
// расширение не переводит ни комнату на другой фильм, ни вкладку на чужой
// адрес — это всегда решение пользователя.

import { usePanel } from '../context';
import { NoteCard } from './note';
import { episodeLine } from './room-view';
import type { PanelDeps } from '../context';
import type { Film } from '../../sync/shared/protocol';
import type { Note } from '../texts';
import type { ReactElement, ReactNode } from 'react';

function targetHostLabel(url: string): string {
  const host = new URL(url).hostname;
  return host !== location.hostname ? `Перейти на ${host}` : 'Перейти к этому видео';
}

// Мы ушли со страницы, на которой были синхронны.
function leftRoomFilm({ panel, sync }: PanelDeps): ReactNode {
  return (
    <>
      <div>Ты открыл другое видео</div>
      {sync.view.canShare ? <button onClick={() => panel.share()}>Смотреть это вместе</button> : null}
      <button className="secondary" onClick={() => panel.acceptOffer()}>Вернуться к комнате</button>
    </>
  );
}

// Переход на другую страницу — всегда с согласия: человек мог просто листать
// каталог, и уводить его молча нельзя.
function otherFilm({ panel, sync }: PanelDeps, film: Film): ReactNode {
  return (
    <>
      <div>{film.title === '' ? 'В комнате смотрят другое видео' : `Друг смотрит: ${film.title}`}</div>
      <button onClick={() => panel.acceptOffer()}>{targetHostLabel(film.url)}</button>
      <button className="secondary" onClick={() => panel.declineOffer()}>Остаться здесь</button>
      {sync.view.canShare ? (
        <button className="secondary" onClick={() => panel.share()}>Смотреть моё видео вместе</button>
      ) : null}
    </>
  );
}

function hints({ sync, tab }: PanelDeps): Note | null {
  const { need, watching } = sync.view;
  // Сайт не дал повторить выбор комнаты — говорим, что выбрать руками.
  if (need?.what === 'pick') {
    const label = episodeLine(watching?.picked) || need.wanted;
    return {
      title: label === '' ? 'В комнате смотрят другую серию' : `В комнате смотрят: ${label}`,
      text: 'не смог переключить сам — выбери эту серию и озвучку в плеере вручную'
    };
  }
  if (need?.what === 'no-player') {
    return { title: 'Ни один плеер не запустился', text: 'попробуй выбрать другой плеер на странице вручную' };
  }
  if (tab.hasVideo() || !tab.hasPlayerFrame()) return null;
  // Просить доступ имеет смысл только к тем плеерам, куда скрипт ещё не попал.
  const blocked = tab.blockedHost();
  if (blocked !== null) {
    return {
      title: `Плеер на ${blocked} — нет доступа`,
      text: 'нажми иконку Mirix Together в панели Chrome (справа от адресной строки) ' +
        'и разреши доступ — страница перезагрузится'
    };
  }
  // Человек смотрит своё, эта серия синхронизацию не включит.
  if (sync.view.state === 'away') return null;
  return {
    title: 'Идёт реклама или заставка',
    text: 'синхронизация включится, как только пойдёт серия',
    calm: true
  };
}

export function RoomPrompt(): ReactElement | null {
  const deps = usePanel();
  const { offer } = deps.sync.view;
  if (offer === null) {
    const note = hints(deps);
    return note === null ? null : <NoteCard className="prompt" note={note} />;
  }
  return <div className="prompt">{deps.panel.leftRoomFilm() ? leftRoomFilm(deps) : otherFilm(deps, offer)}</div>;
}
