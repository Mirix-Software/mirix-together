// Снимок для панели. Собирается заново из всего, что известно, и сам ничего не помнит.
import type { Film, Mode, PersonState, RoomState } from '../shared/protocol'
import { positionAt } from '../shared/room'
import type { PlayerReport } from './inner'
import type { Need, PanelPerson, PanelState, PanelView } from './panel'

export interface ViewFacts {
  link: PanelView['link']
  code: string | null
  room: RoomState | null
  me: string
  /** Как человек назвался сам. Остальные увидят это имя, когда ответит сервер. */
  name: string
  people: Map<string, PersonState>
  /** Что со своим плеером. null, пока комнаты нет. */
  mode: Mode | null
  report: PlayerReport | null
  need: Need | null
  ping: number | null
  /** Фильм на этой странице. */
  film: Film | null
  /** Фильм, на который человек уже отказался перейти. */
  declined: string | null
  gone: PanelView['gone']
  /** Часы сервера. */
  now: number
}

export function panelView(facts: ViewFacts): PanelView {
  const { room, report, mode, film, declined, link, code, ping, gone } = facts
  const other = room?.film && room.film.id !== film?.id ? room.film : null
  const names = new Map(room?.people.map(person => [person.id, person.name]))
  return {
    link,
    code,
    people: people(facts),
    watching: room?.film ? { film: room.film, picked: room.picked } : null,
    state: state(facts),
    drift: report?.drift == null ? null : round(report.drift, 100),
    ping,
    waitingFor: (room?.wait?.who ?? []).map(({ id, why }) => ({ id, why, name: names.get(id) ?? '' })),
    need: facts.need ?? (mode === 'blocked' ? { what: 'any-press' } : null),
    offer: other && other.id !== declined ? other : null,
    canShare: room !== null && film !== null && film.id !== room.film?.id,
    gone,
  }
}

function people({ link, room, me, name, people, mode, report, ping, now }: ViewFacts): PanelPerson[] {
  return (room?.people ?? []).map(person => {
    if (person.id === me) {
      const position = report?.position ?? null
      return { ...person, name, me: true, mode, position: position && round(position, 10), ping, snow: false }
    }
    const told = people.get(person.id)
    const position = told?.position ?? null
    const passed = told?.mode === 'moving' ? Math.max(0, now - told.at) / 1000 : 0
    return {
      ...person,
      me: false,
      mode: told?.mode ?? null,
      position: position === null ? null : round(position + passed * (room?.speed ?? 1), 10),
      ping: told?.ping ?? null,
      snow: link === 'online' && person.online && person.snow === true,
    }
  })
}

function state({ room, mode, report, me, now }: ViewFacts): PanelState {
  if (!room?.film) return 'none'
  if (mode === 'away' || mode === 'ad') return mode
  if (!room.playing) return 'paused'
  if (room.duration !== null && positionAt(room, now) >= room.duration - 0.3) return 'ended'
  if (room.wait?.who.some(one => one.id !== me)) return 'waiting'
  if (mode !== 'moving') return 'loading'
  return Math.abs(report?.drift ?? 0) > 0.3 ? 'catching' : 'together'
}

function round(value: number, parts: number): number {
  return Math.round(value * parts) / parts
}
