// Блок подсказок в панели: комната и вкладка разошлись — надо объяснить, что
// именно не так, и дать ровно те кнопки, которые тут уместны. Автоматически
// расширение не переводит ни комнату на другой фильм, ни вкладку на чужой
// адрес — это всегда решение пользователя.

import { usePanel } from '../context';
import { words } from '../../words';
import { NoteCard } from './note';
import { episodeLine } from './room-view';
import type { PanelDeps } from '../context';
import type { Film } from '../../sync/shared/protocol';
import type { Note } from '../texts';
import type { ReactElement, ReactNode } from 'react';

const { apart } = words;

function targetHostLabel(url: string): string {
  const host = new URL(url).hostname;
  return host !== location.hostname ? apart.goTo(host) : apart.goHere;
}

// Мы ушли со страницы, на которой были синхронны.
function leftRoomFilm({ panel, sync }: PanelDeps): ReactNode {
  return (
    <>
      <div>{apart.left}</div>
      {sync.view.canShare ? <button onClick={() => panel.share()}>{apart.shareThis}</button> : null}
      <button className="secondary" onClick={() => panel.acceptOffer()}>{apart.back}</button>
    </>
  );
}

// Переход на другую страницу — всегда с согласия: человек мог просто листать
// каталог, и уводить его молча нельзя.
function otherFilm({ panel, sync }: PanelDeps, film: Film): ReactNode {
  return (
    <>
      <div>{film.title === '' ? apart.otherFilm : apart.friendWatches(film.title)}</div>
      <button onClick={() => panel.acceptOffer()}>{targetHostLabel(film.url)}</button>
      <button className="secondary" onClick={() => panel.declineOffer()}>{apart.stay}</button>
      {sync.view.canShare ? (
        <button className="secondary" onClick={() => panel.share()}>{apart.shareMine}</button>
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
      title: label === '' ? apart.otherEpisode : apart.roomWatches(label),
      text: apart.pickYourself
    };
  }
  if (need?.what === 'no-player') {
    return { title: apart.noPlayer[0], text: apart.noPlayer[1] };
  }
  if (tab.hasVideo() || !tab.hasPlayerFrame()) return null;
  // Просить доступ имеет смысл только к тем плеерам, куда скрипт ещё не попал.
  const blocked = tab.blockedHost();
  if (blocked !== null) {
    return {
      title: apart.noAccess(blocked),
      text: apart.allow
    };
  }
  // Человек смотрит своё, эта серия синхронизацию не включит.
  if (sync.view.state === 'away') return null;
  return {
    title: apart.intro[0],
    text: apart.intro[1],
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
