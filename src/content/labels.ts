// Подписи сайта: из «12 серия», «Dream Cast (7 эп.)», «NDA Studio (ошибка)» делаем то, что одинаково
// у всех участников. Счётчик серий у людей расходится, пометка об ошибке стоит только у того, у кого
// плеер не завёлся.
import type { Item } from '../sync/shared/protocol';

const SERVICE_TAIL = /\s*\((?:\d+\s*(?:эп|сери)[^)]*|ошибка|error)\)\s*$/iu;

export function cleanLabel(raw: string): string {
  return raw.replace(SERVICE_TAIL, '').trim();
}

// «12 серия», «Серия 12», «012» дают 12. Пустая строка, если числа нет.
export function numberIn(text: string | null | undefined): string {
  const found = /(\d{1,4})/u.exec(text ?? '');
  return found === null ? '' : String(Number(found[1]));
}

export function episodeItem(episode: string, season = ''): Item {
  return { key: season === '' ? episode : `${season}x${episode}`, label: `${episode} серия` };
}

export function namedItem(label: string): Item {
  return { key: label.toLowerCase(), label };
}

// Время на панели.
export function fmtTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '–:––';
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
