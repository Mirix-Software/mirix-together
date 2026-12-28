// Корень интерфейса: пилюля с логотипом и сама панель. Здесь же единственная
// подписка на движок — панель маленькая, и он и раньше перерисовывал её целиком
// одним render().
//
// Позиция пилюли живёт тут, а не внутри неё: панель обязана ездить следом,
// иначе перетащишь пилюлю в свободный угол, а панель продолжит открываться
// поверх чужих кнопок.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BUILD_VERSION } from '../../shared/build';
import { ConfirmDialog } from './confirm-dialog';
import { JoinView } from './join-view';
import { Notices } from './notices';
import { Pill } from './pill';
import { RoomView } from './room-view';
import { usePanel } from '../context';
import { useEngineUpdates } from '../store';
import { useIdleHide } from '../use-idle-hide';
import { Garland, PanelSnow, Snowfall } from '../new-year/decor';
import { NEW_YEAR_CSS } from '../new-year/styles';
import { FestiveToggle } from '../new-year/toggle';
import { LARGE, SMALL } from '../glass/numbers';
import { useGlass } from '../glass/use-glass';
import { applyPanelBox, clampPos, DEFAULT_POS, loadPos, panelShift } from '../pill-place';
import { overlayVisible } from '../site-mute';
import { PANEL_CSS } from '../styles';
import type { PillPos, Viewport } from '../pill-place';
import type { ReactElement } from 'react';

export function PanelRoot(): ReactElement | null {
  const { tab, panel, logoUrl } = usePanel();
  useEngineUpdates(panel.store);
  const [pos, setPos] = useState<PillPos>(DEFAULT_POS);
  const [view, setView] = useState<Viewport>({ width: 1280, height: 720 });
  const [panelHeight, setPanelHeight] = useState(0);
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const lensesRef = useRef<SVGSVGElement>(null);
  // Живая позиция пилюли, пока её тащат. React о ней не знает — она нужна
  // только чтобы посчитать край панели в обход рендера, см. onDragMove.
  const dragPos = useRef<PillPos | null>(null);
  // Плеер убрал свои контролы — убираем и мы, целиком, но не под курсором,
  // не во время переноса и не пока фокус в полях открытой панели.
  const idle = useIdleHide(() => {
    if (dragPos.current !== null) return true;
    const overlay = overlayRef.current;
    if (overlay !== null && typeof overlay.querySelector === 'function' && overlay.querySelector(':hover') !== null) {
      return true;
    }
    const box = panelRef.current;
    if (box !== null && !panel.collapsed && typeof box.matches === 'function' && box.matches(':focus-within')) {
      return true;
    }
    return false;
  });

  // Показываться на каждом сайте подряд накладке незачем — см. site-mute.ts.
  // Считаем до эффектов, чтобы ResizeObserver переподключался при возврате панели.
  const visible = panel.muted !== null && overlayVisible({
    inRoom: panel.joined,
    hasVideo: tab.hasVideo(),
    summoned: panel.summoned,
    muted: panel.muted
  });

  useEffect(() => {
    void loadPos().then((saved) => {
      setPos(clampPos(saved, window.innerWidth, window.innerHeight));
    });
  }, []);

  useGlass(panelRef, lensesRef, LARGE, visible);
  useGlass(pillRef, lensesRef, SMALL, visible);

  // Замер, окно и место до переноса — тоже ссылками: onDragMove зовут из обработчика мыши, а он
  // создан один раз и значений из свежего рендера не видит.
  const boxInputs = useRef({ height: panelHeight, view, pos });
  boxInputs.current = { height: panelHeight, view, pos };

  // Пока пилюлю тащат, панель едет мимо React — по той же причине, что и сама
  // пилюля (см. комментарий в pill.tsx): setState на каждое движение мыши
  // перерисовывал всё дерево панели.
  //
  // Края в стиле всегда стоят по позиции из состояния, а перенос ложится поверх
  // них сдвигом. Сдвиг берём не у мыши, а у panelBox: у края экрана панель
  // упирается раньше пилюли. Перерисовка посреди переноса ничего не портит, края
  // те же, а сдвиг считается от живой позиции.
  const applyBox = useCallback((): void => {
    const el = panelRef.current;
    if (el === null) return;
    const { height, view: viewport, pos: home } = boxInputs.current;
    applyPanelBox(el.style, home, height, viewport);
    el.style.translate = dragPos.current === null ? '' : panelShift(home, dragPos.current, height, viewport);
    el.style.willChange = dragPos.current === null ? '' : 'transform';
  }, []);

  // null — перенос кончился. Сдвиг снимет эффект ниже, в одном кадре с новыми
  // краями: иначе панель мелькнула бы на старом месте.
  const onDragMove = useCallback((live: PillPos | null): void => {
    dragPos.current = live;
    if (live !== null) applyBox();
  }, [applyBox]);

  // Единственный хозяин места панели. Без списка зависимостей намеренно — оно
  // должно переписываться на любой перерисовке, чем бы она ни была вызвана.
  useLayoutEffect(applyBox);

  // Окно изменили — возвращаем пилюлю в видимую область и пересчитываем панель.
  useEffect(() => {
    const onResize = (): void => {
      setView({ width: window.innerWidth, height: window.innerHeight });
      setPos((p) => clampPos(p, window.innerWidth, window.innerHeight));
    };
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Высоту панели меряем, а не угадываем: она меняется от содержимого —
  // появился участник, появилась подсказка о рекламе.
  useLayoutEffect(() => {
    if (!visible) return;
    const el = panelRef.current;
    if (el === null) return;
    const measure = (): void => setPanelHeight(el.offsetHeight);
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  if (!visible) return null;

  const open = !panel.collapsed && !idle;
  const classes = ['overlay'];
  if (idle) classes.push('idle');
  if (panel.festive) classes.push('festive');

  return (
    <div
      ref={overlayRef}
      className={classes.join(' ')}
    >
      <style>{PANEL_CSS}</style>
      {panel.festive === null ? null : <style>{NEW_YEAR_CSS}</style>}
      <svg ref={lensesRef} className="lenses" aria-hidden="true" />
      <Pill ref={pillRef} pos={pos} idle={idle} onPos={setPos} onDragMove={onDragMove} />
      {/* style здесь нет намеренно: край панели пишет layout-эффект выше, и
          хозяин у этих свойств должен быть один. */}
      <div
        ref={panelRef}
        className={panel.collapsed ? 'panel glass' : 'panel glass open'}
      >
        {panel.festive ? <><Snowfall shown={open} /><PanelSnow shown={open} /></> : null}
        <div className={panel.dialog === null ? 'panel-body' : 'panel-body asking'}>
          {panel.festive ? <Garland /> : null}
          <div className="head">
            <img src={logoUrl} alt="" />
            {/* Версия рядом с названием: «обновил расширение» и «в браузере
                работает новый код» — разные вещи, и проверять это должно быть
                видно не выходя из панели. */}
            <span className="title">
              <b>Mirix Together</b>
              <span className="ver">{BUILD_VERSION}</span>
            </span>
            <span className="status">{panel.statusText}</span>
            <FestiveToggle />
          </div>
          <Notices />
          {panel.joined ? <RoomView /> : <JoinView />}
        </div>
        <ConfirmDialog />
      </div>
    </div>
  );
}
