// Фильм, который в этой вкладке смотрели вместе с комнатой. По нему панель понимает, что человек сам ушёл
// на другой, и говорит «ты открыл другое видео», а не «друг смотрит другое».

const KEY = 'mirixLastFilm';

// Страница и приватный режим могут не пустить к хранилищу, тогда любое обращение бросает исключение.
function guarded<T>(run: () => T): T | null {
  try {
    return run();
  } catch {
    return null;
  }
}

export const lastFilm = (): string | null => guarded(() => sessionStorage.getItem(KEY));
export const rememberFilm = (id: string): void => void guarded(() => sessionStorage.setItem(KEY, id));
export const forgetFilm = (): void => void guarded(() => sessionStorage.removeItem(KEY));
