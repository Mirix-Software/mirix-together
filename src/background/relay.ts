// Пересылка сообщений между страницей и её фреймами. Сам фон ничего не помнит, поэтому может
// засыпать когда угодно.
import { isRecord } from '../shared/tab-messages';
import { ALL_SITES_ORIGIN } from './config';
import type { FrameNews } from '../shared/tab-messages';

export function startRelay(): void {
  chrome.runtime.onMessage.addListener((message: unknown, sender, answer: (has: boolean) => void) => {
    const tabId = sender.tab?.id;
    if (tabId === undefined || !isRecord(message)) return;
    if (message.from === 'top' && message.ask === 'access') {
      chrome.permissions.contains({ origins: [ALL_SITES_ORIGIN] }).then(answer, () => answer(false));
      return true;
    }
    if (message.from === 'frame' && sender.frameId !== undefined) {
      send(tabId, { to: 'top', frameId: sender.frameId, body: message.body as FrameNews }, 0);
    }
    if (message.from === 'top') send(tabId, { to: 'frames' });
  });
}

function send(tabId: number, message: unknown, frameId?: number): void {
  const options = frameId === undefined ? {} : { frameId };
  // Вкладку могли закрыть, а скрипт ещё не поселиться. Повторять незачем, новый фрейм представится сам.
  chrome.tabs.sendMessage(tabId, message, options).catch(() => {});
}
