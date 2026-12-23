// Кто мы на этой странице: верхнее окно с панелью или вложенный фрейм, где обычно и лежит плеер.
export const IS_TOP = window.top === window;
// У Кинопоиска плеер на самой странице, а не во фрейме, и своё меню серий.
export const onKinopoisk = (): boolean => /(^|\.)kinopoisk\.ru$/u.test(location.hostname);
