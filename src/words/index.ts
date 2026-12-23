// Слова расширения на языке человека.
import { LANG } from '../shared/lang';
import { en } from './en';
import { ru } from './ru';
import type { Words } from './ru';

const ALL: Record<typeof LANG, Words> = { ru, en };

export const words = ALL[LANG];
