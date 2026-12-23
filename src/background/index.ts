// Mirix Together, service worker. Соединение с сервером и память вкладок держит движок синхры, здесь
// только подписки на события браузера.
import { startBackground } from '../sync/extension/background';
import { SERVER } from './config';
import { SiteAccess } from './permissions/site-access';
import { startRelay } from './relay';

const sync = startBackground({ server: SERVER, storage: chrome.storage.session });
const siteAccess = new SiteAccess();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'mirix') sync.accept(port);
});
chrome.tabs.onRemoved.addListener((tabId) => sync.tabClosed(tabId));

chrome.runtime.onInstalled.addListener((details) => {
  void siteAccess.registerSiteScripts();
  // Firefox при установке доступ к сайтам не выдаёт, и расширение молчит на всех страницах. Показываем
  // страницу с кнопкой один раз. В Chrome вызов ничего не делает.
  if (details.reason === 'install') void siteAccess.openAccessPageIfNeeded();
});
chrome.runtime.onStartup.addListener(() => void siteAccess.registerSiteScripts());
chrome.action.onClicked.addListener((tab) => siteAccess.handleActionClick(tab));

siteAccess.start();
startRelay();
