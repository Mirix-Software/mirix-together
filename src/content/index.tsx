// Mirix Together, контент-скрипт. Один и тот же файл живёт в верхнем окне и в каждом фрейме.
//
// MV3 не умеет грузить контент-скрипты как ES-модули, поэтому всё дерево собирается bun'ом в один
// классический файл dist/content.js. Флаг window.__mirixLoaded защищает от повторной вставки.
import { startFrame, startPage } from '../sync/extension/content';
import { PanelController } from '../ui/mount';
import { isRecord } from '../shared/tab-messages';
import { TOGGLE_PANEL_EVENT } from '../shared/site-events';
import { every, together } from './dom';
import { IS_TOP } from './env';
import { Fullscreen } from './fullscreen';
import { PageMenu } from './menu';
import { Page } from './page/page';
import { dropCvhFrames, isCvhUrl } from './player/cvh';
import { fitsPlayer, playerFrame } from './player/frame';
import { PagePlayer } from './player/player';
import { DeadFrameCare } from './tab/dead-frame';
import { FrameNewsSender } from './tab/frame-news';
import { TabInfo } from './tab/tab-info';
import { isAdFrame } from './urls';
import { isEager, onPageChange } from './watch';
import type { Stop } from './dom';
import type { Running } from '../sync/extension/content';

declare global {
  interface Window {
    __mirixLoaded?: boolean;
  }
}

const CHORES_MS = 2000;
// Обход всех теневых деревьев дорогой, вне комнаты его делаем реже.
const IDLE_TICKS = 5;
const connect = (): chrome.runtime.Port => chrome.runtime.connect({ name: 'mirix' });

// Расширение обновили или выключили, а этот скрипт остался на странице сиротой.
const isOrphan = (): boolean => chrome.runtime?.id === undefined;

function startTop(): void {
  const player = new PagePlayer();
  const full = new Fullscreen();
  const menu = new PageMenu(() => full.leave());
  const page = new Page(() => player.present());
  const sync = startPage({ connect, page, menu, player });
  const own = {
    hasVideo: () => player.hasVideo(),
    playing: () => player.playing(),
    adRemaining: () => player.adRemaining()
  };
  const tab: TabInfo = new TabInfo(() => panel.render(), () => panel.noteActivity(), () => full.playerLeft());
  const panel = new PanelController({ sync: sync.panel, tab, player: own });
  const care = new DeadFrameCare(tab);

  const onMessage = (message: unknown): void => {
    if (isRecord(message) && message.evt === TOGGLE_PANEL_EVENT) panel.summon();
  };
  chrome.runtime.onMessage.addListener(onMessage);
  const onShow = (e: PageTransitionEvent): void => {
    // Вернулись кнопкой «назад»: страница ожила как была, а фреймы могли смениться.
    if (e.persisted) tab.askFrames();
  };
  window.addEventListener('pageshow', onShow);

  // Сайт пересоздал плеер. Прежний фрейм мог исчезнуть, не попрощавшись.
  let frame = playerFrame();
  const onFrame = (): void => {
    const now = playerFrame();
    if (now === frame) return;
    frame = now;
    tab.askFrames();
  };

  let tick = 0;
  const stop = together(
    tab.start(),
    onPageChange(onFrame),
    care.start(),
    sync.panel.onView((view) => {
      player.setInRoom(view.link !== 'none');
      care.setInRoom(view.link !== 'none');
    }),
    player.onChange(() => tab.setOwnVideo(player.hasVideo())),
    every(CHORES_MS, () => {
      if (isOrphan()) {
        stop();
        sync.stop();
        panel.destroy();
        return;
      }
      panel.keepMounted();
      if (isEager() && (panel.joined || tick++ % IDLE_TICKS === 0)) dropCvhFrames();
    }),
    () => chrome.runtime.onMessage.removeListener(onMessage),
    () => window.removeEventListener('pageshow', onShow)
  );
}

function startInFrame(): void {
  // Плеер CVH расширение не использует, а в рекламе бывает и длинное видео. Внутри них делать нечего.
  if (isCvhUrl(location.href) || isAdFrame(location.href)) return;
  const player = new PagePlayer();
  const menu = new PageMenu();
  let sync: Running | null = null;
  const news = new FrameNewsSender(() => player.hasVideo(), () => sync !== null);
  let tick = 0;

  // Фреймов на странице много: реклама, счётчики, виджеты. Движку показываем только тот, где нашлось
  // видео, кнопка пуска или меню серий, и появиться они могут не сразу.
  const look = (): void => {
    news.tell();
    if (sync === null && fitsPlayer() && (player.present() || menu.present())) sync = startFrame({ connect, menu, player });
  };
  const stop: Stop = together(
    news.start(),
    onPageChange(look),
    player.onChange(look),
    every(CHORES_MS, () => {
      if (isOrphan()) {
        stop();
        sync?.stop();
        return;
      }
      if (isEager() && tick++ % IDLE_TICKS === 0) dropCvhFrames();
    })
  );
  look();
}

if (!window.__mirixLoaded) {
  window.__mirixLoaded = true;
  if (IS_TOP) startTop();
  else startInFrame();
}
