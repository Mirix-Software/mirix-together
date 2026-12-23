// Плеер Yummy на old.yummyani.me сам помнит, должно ли видео идти, и если пустить или остановить видео мимо
// него, память с видео расходится. Тогда следующий щелчок человека уходит впустую, а после перемотки на паузе
// видео едет само. Поэтому жмём его собственную кнопку. Отвечает она в тот же миг и есть в разметке всегда,
// даже пока панель спрятана. Подпись у неё на языке браузера, так что ищем по месту, она в своём ряду первая.
const BUTTON = '.playerHost [class*="_controlRow_"] button';

export const onYummyPlayer = (): boolean => location.hostname.startsWith('yummyplayer.');

export function switchYummy(video: HTMLVideoElement | null, paused: boolean): void {
  const button = document.querySelector<HTMLElement>(BUTTON);
  // Без кнопки движок через мгновение обойдётся самим видео.
  if (video === null || button === null) return;
  // Если память уже разошлась, первое нажатие только сводит её с видео.
  for (let i = 0; i < 2 && video.paused !== paused; i++) button.click();
}
