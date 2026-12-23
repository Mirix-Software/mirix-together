// Строка синхры: одной фразой честно объясняет, что сейчас происходит с
// синхронизацией.
//
// Состояние возвращается парой «вид + текст», а не готовой строкой: вид рисует
// иконка из дизайн-системы (см. sync-icon), и он же красит её тем акцентом,
// каким состояние подписано в списке участников.

import { SyncIcon } from './sync-icon';
import { usePanel } from '../context';
import { words } from '../../words';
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

const { sync } = words;

const WHY = {
  ad: (name: string): SyncState => ({ kind: 'ad', text: sync.waitAd(name) }),
  loading: (name: string): SyncState => ({ kind: 'buffer', text: sync.waitLoading(name) }),
  blocked: (name: string): SyncState => ({ kind: 'pause', text: sync.waitPress(name) })
};

// Пока крутится ролик, синхронизировать нечего — честно так и говорим, а не
// показываем «отстал на 40 секунд».
function adState({ player }: PanelDeps): SyncState {
  const left = player.adRemaining();
  if (left !== null) return { kind: 'ad', text: sync.adLeft(left) };
  return { kind: 'ad', text: player.hasVideo() ? sync.ad : sync.adInPlayer };
}

function catchingState(drift: number | null): SyncState {
  if (drift === null) return { kind: 'buffer', text: sync.syncing };
  const abs = Math.abs(drift);
  return abs < BY_SPEED_SEC
    ? { kind: 'tune', text: sync.bySpeed(abs.toFixed(1)) }
    : { kind: 'catch', text: sync.bySeek };
}

// Плеера ещё нет или он не запущен.
function noVideoState({ tab }: PanelDeps): SyncState {
  const blocked = tab.blockedHost();
  if (!tab.hasPlayerFrame()) return { kind: 'idle', text: sync.noPage };
  return blocked !== null
    ? { kind: 'idle', text: sync.noAccess(blocked) }
    : { kind: 'idle', text: sync.noVideo };
}

function syncState(deps: PanelDeps, view: PanelView): SyncState {
  const { link, state, drift, people, waitingFor } = view;
  const withDrift = (text: string): string => (drift === null ? text : sync.drift(text, Math.abs(drift).toFixed(2)));
  const me = people.find((p) => p.me)?.mode ?? null;
  // Без связи о комнате ничего не знаем, и последнее «синхронно» уже неправда.
  if (link !== 'online') return { kind: 'buffer', text: sync.offline };
  // Дальше дело за человеком, просьба к нему стоит карточкой выше.
  if (me === 'stuck') return { kind: 'pause', text: sync.yourChoice };
  if (me === 'blocked') return { kind: 'pause', text: sync.yourPress };
  switch (state) {
    case 'ad':
      return adState(deps);
    case 'waiting': {
      const who = waitingFor.find((w) => !people.some((p) => p.me && p.id === w.id));
      return who === undefined ? { kind: 'buffer', text: sync.loading } : WHY[who.why](who.name);
    }
    case 'loading':
      return { kind: 'buffer', text: sync.loading };
    case 'together':
      if (!people.some((p) => !p.me && p.online)) return { kind: 'idle', text: sync.alone };
      return { kind: 'ok', text: withDrift(sync.together) };
    case 'catching':
      return catchingState(drift);
    case 'paused':
      if (me === 'idle' || me === null) return noVideoState(deps);
      // На паузе тоже показываем расхождение: без числа «пауза» выглядит так,
      // будто всё сошлось, даже когда участники стоят на разных секундах.
      return { kind: 'pause', text: withDrift(sync.paused) };
    case 'ended':
      return { kind: 'pause', text: sync.ended };
    case 'away':
      return deps.tab.hasVideo() ? { kind: 'idle', text: sync.otherVideo } : noVideoState(deps);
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
