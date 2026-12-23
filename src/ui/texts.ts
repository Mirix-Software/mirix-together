// Что панель говорит человеку про вход в комнату, про выход из неё не по своей воле и про отказы.
import { words } from '../words';
import type { PanelView, Refusal } from '../sync/extension/panel';

// Длиннее имя в строку списка не поместится.
export const MAX_NAME_LENGTH = 24;

// Сообщение человеку: что случилось и, если есть, что сделать.
export interface Note {
  title: string;
  text?: string;
  // Ничего не сломалось, просто объясняем, чего ждём.
  calm?: boolean;
}

// Отказ. field - ошиблись в этом поле, без него ошибка не в том, что вписали.
export interface Refused extends Note {
  field?: 'code';
}

const { refused } = words;
const note = ([title, text]: string[]): Note => ({ title, text });

export const REFUSED: Record<Refusal, Refused> = {
  'no-room': { title: refused.noRoom, field: 'code' },
  full: { title: refused.full, field: 'code' },
  'bad-code': { title: refused.badCode, field: 'code' },
  'bad-name': { title: refused.badName },
  busy: note(refused.busy),
  version: note(refused.version),
  offline: note(refused.offline),
  'not-now': note(refused.notNow)
};

export const GONE: Record<NonNullable<PanelView['gone']>, Note> = {
  kicked: { title: refused.kicked },
  'no-room': REFUSED['no-room'],
  version: REFUSED.version
};

export const AUTOPLAY_HINT = note(refused.autoplay);
