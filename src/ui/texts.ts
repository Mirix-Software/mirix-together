// Что панель говорит человеку про вход в комнату, про выход из неё не по своей воле и про отказы.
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

export const REFUSED: Record<Refusal, Refused> = {
  'no-room': { title: 'Комната не найдена или истекла', field: 'code' },
  full: { title: 'Комната переполнена', field: 'code' },
  'bad-code': { title: 'Код из 6 букв и цифр, например QWE234', field: 'code' },
  'bad-name': { title: 'Впиши имя' },
  busy: { title: 'Слишком часто', text: 'подожди немного' },
  version: { title: 'Расширение устарело', text: 'обнови его' },
  offline: { title: 'Сервер не отвечает', text: 'попробуй ещё раз' },
  'not-now': { title: 'Что-то пошло не так', text: 'попробуй ещё раз' }
};

export const GONE: Record<NonNullable<PanelView['gone']>, Note> = {
  kicked: { title: 'Тебя исключили из комнаты' },
  'no-room': REFUSED['no-room'],
  version: REFUSED.version
};

export const AUTOPLAY_HINT: Note = { title: 'Браузер заблокировал автозапуск', text: 'нажми на плеер, дальше пойдёт само' };
