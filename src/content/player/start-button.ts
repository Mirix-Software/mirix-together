// Кнопка пуска в чужом плеере. До первого нажатия серии нет вовсе, есть картинка с кнопкой, и управлять
// там нечем. Селекторы сняты с живых плееров.
import { isVisible, onEvents, targetOf, until } from '../dom';
import type { Stop } from '../dom';

// У Alloha такая же кнопка показывается и на паузе. Пуск она, только пока плеер стоит в самом начале и уже
// собран. До этого на нём висит класс html5, и нажатие пропадает.
const ALLOHA =
  '.allplay--stopped:not(.allplay--html5):not(.allplay--ads) .allplay__control--overlaid[data-allplay="play"]';
// Kodik, AniBoom, плеер YummyAnime и Alloha.
const BUTTONS = `.play_button, .player-start-button, [class*="_startScreenButton_"], ${ALLOHA}`;
// Кнопка пропадает сразу после нажатия. Если пропала, значит нажали именно пуск, куда бы ни попали мышью.
const VANISH_MS = 250;
// Kodik показывает кнопку на 50-100 мс раньше, чем начинает её слушать, и нажатие уходит в пустоту.
// Поэтому дожимаем, пока кнопка не пропадёт.
const PRESS_EVERY_MS = 60;
const PRESS_FOR_MS = 1000;

export class StartButton {
  // Кнопка на этой странице хоть раз была. Тогда короткое видео здесь это реклама, а не украшение.
  seen = false;
  #pressing = false;

  constructor(private readonly hasEpisode: () => boolean) {}

  find(): HTMLElement | null {
    if (this.hasEpisode()) return null;
    for (const el of document.querySelectorAll<HTMLElement>(BUTTONS)) {
      if (!isVisible(el)) continue;
      this.seen = true;
      return el;
    }
    return null;
  }

  press(): void {
    if (this.#pressing) return;
    this.#pressing = true;
    let pressed = false;
    const again = (): void => {
      const button = this.find();
      // Второе нажатие Alloha поняла бы как отмену первого.
      if (button === null || (pressed && button.matches(ALLOHA))) return;
      pressed = true;
      button.click();
    };
    void until(() => this.find() === null, { every: PRESS_EVERY_MS, limit: PRESS_FOR_MS, again }).then(() => {
      this.#pressing = false;
    });
  }

  // Пуск нажал сам человек. На заставке плеер понимает щелчок в любое место, не только в кнопку.
  onHumanPress(listener: () => void): Stop {
    return onEvents(document, ['click'], (e) => {
      if (!e.isTrusted) return;
      const button = this.find();
      if (button === null) return;
      if (button.contains(targetOf(e))) {
        listener();
        return;
      }
      void until(() => this.find() === null, { every: 50, limit: VANISH_MS }).then((started) => {
        if (started) listener();
      });
    });
  }
}
