// На каком языке говорить с человеком. Русский видит тот, у кого он есть среди языков браузера, остальные
// английский. По одному языку интерфейса судить нельзя, многие держат браузер на английском, а кино смотрят
// на русском.
export type Lang = 'ru' | 'en';

const known = [chrome.i18n.getUILanguage(), ...navigator.languages];

export const LANG: Lang = known.some((name) => /^ru\b/iu.test(name)) ? 'ru' : 'en';
