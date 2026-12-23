// Строка синхры: одной фразой честно объясняет, что сейчас происходит с
// синхронизацией.
//
// Состояние возвращается парой «вид + текст», а не готовой строкой: вид рисует
// иконка из дизайн-системы (см. sync-icon), и он же красит её тем акцентом,
// каким состояние подписано в списке участников.

import { SyncIcon } from './sync-icon';
import { usePanel } from '../context';
import type { SyncKind } from './sync-icon';
import type { PanelDeps } from '../context';
import type { PanelView } from '../../sync/extension/panel';
import type { ReactElement } from 'react';

interface SyncState {
  kind: SyncKind;
  text: string;
}

// Расхождение меньше этого движок правит скоростью, больше - перемоткой.
const BY_SPEED_SEC = 2;

const WHY = {
  ad: (name: string): SyncState => ({ kind: 'ad', text: `ждём, пока ${name} досмотрит рекламу` }),
  loading: (name: string): SyncState => ({ kind: 'buffer', text: `ждём, пока ${name} догрузит видео` }),
  blocked: (name: string): SyncState => ({ kind: 'pause', text: `ждём, пока ${name} нажмёт на плеер` })
};

// Пока крутится ролик, синхронизировать нечего — честно так и говорим, а не
// показываем «отстал на 40 секунд».
function adState({ player }: PanelDeps): SyncState {
  const left = player.adRemaining();
  if (left !== null) return { kind: 'ad', text: `реклама, ещё ${left}с — синхра продолжится после неё` };
  return {
    kind: 'ad',
    text: player.hasVideo()
      ? 'реклама — синхра продолжится после неё'
      : 'реклама в плеере — синхра продолжится после неё'
  };
}

function catchingState(drift: number | null): SyncState {
  if (drift === null) return { kind: 'buffer', text: 'синхронизируюсь…' };
  const abs = Math.abs(drift);
  return abs < BY_SPEED_SEC
    ? { kind: 'tune', text: `подтягиваю скоростью (${abs.toFixed(1)}с)` }
    : { kind: 'catch', text: 'догоняю перемоткой…' };
}

// Плеера ещё нет или он не запущен.
function noVideoState({ tab }: PanelDeps): SyncState {
  const blocked = tab.blockedHost();
  if (!tab.hasPlayerFrame()) return { kind: 'idle', text: 'открой страницу с видео' };
  return blocked !== null
    ? { kind: 'idle', text: `нет доступа к плееру (${blocked})` }
    : { kind: 'idle', text: 'жду видео в плеере…' };
}

function syncState(deps: PanelDeps, view: PanelView): SyncState {
  const { link, state, drift, people, waitingFor } = view;
  const drifted = drift === null ? null : Math.abs(drift).toFixed(2);
  const me = people.find((p) => p.me)?.mode ?? null;
  // Без связи о комнате ничего не знаем, и последнее «синхронно» уже неправда.
  if (link !== 'online') return { kind: 'buffer', text: 'нет связи, возвращаюсь в комнату…' };
  // Дальше дело за человеком, просьба к нему стоит карточкой выше.
  if (me === 'stuck') return { kind: 'pause', text: 'жду твой выбор в плеере' };
  if (me === 'blocked') return { kind: 'pause', text: 'жду нажатия на плеер' };
  switch (state) {
    case 'ad':
      return adState(deps);
    case 'waiting': {
      const who = waitingFor.find((w) => !people.some((p) => p.me && p.id === w.id));
      return who === undefined ? { kind: 'buffer', text: 'грузится видео…' } : WHY[who.why](who.name);
    }
    case 'loading':
      return { kind: 'buffer', text: 'грузится видео…' };
    case 'together':
      if (!people.some((p) => !p.me && p.online)) return { kind: 'idle', text: 'сейчас в комнате только ты' };
      return { kind: 'ok', text: drifted === null ? 'синхронно' : `синхронно (±${drifted}с)` };
    case 'catching':
      return catchingState(drift);
    case 'paused':
      if (me === 'idle' || me === null) return noVideoState(deps);
      // На паузе тоже показываем расхождение: без числа «пауза» выглядит так,
      // будто всё сошлось, даже когда участники стоят на разных секундах.
      return { kind: 'pause', text: drifted === null ? 'пауза' : `пауза (±${drifted}с)` };
    case 'ended':
      return { kind: 'pause', text: 'серия закончилась' };
    case 'away':
      return deps.tab.hasVideo() ? { kind: 'idle', text: 'ты смотришь другое видео' } : noVideoState(deps);
    case 'none':
      return noVideoState(deps);
  }
}

export function SyncStatus(): ReactElement {
  const deps = usePanel();
  const { view } = deps.sync;
  const { kind, text } = syncState(deps, view);
  return (
    <div className="sync-line">
      <SyncIcon kind={kind} />
      <span>{text}</span>
    </div>
  );
}
