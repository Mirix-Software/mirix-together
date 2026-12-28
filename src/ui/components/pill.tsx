// Пилюля: логотип, точка «в комнате», открытие панели и перетаскивание.
//
// Место выбирает человек перетаскиванием, и оно запоминается для этого сайта:
// правый нижний угол занят на любом сайте, а автоматика тут только угадывала бы
// (см. pill-place.ts).
//
// Когда накладку прятать — решает не пилюля, а use-idle-hide: уходит она вместе
// с панелью, целиком.
//
// Перетаскивание и клик различаем порогом сдвига: сдвинул больше нескольких
// пикселей — это перенос, и открывать панель по отпусканию уже не надо.
//
// ---------- почему перенос сделан именно так ----------
//
// Раньше каждый pointermove звал setState с новыми right/bottom. Это давало три
// беды сразу, и на видео они складывались в заметные рывки:
//
//   1. right/bottom — свойства РАСКЛАДКИ. Их правка на каждое движение мыши
//      заставляет браузер пересчитывать геометрию и перерисовывать слой, а у
//      пилюли и панели стоит backdrop-filter: blur(28px) — размытие подложки
//      приходится считать заново, и поверх играющего видео закэшировать его
//      нельзя. transform таких пересчётов не требует: его двигает композитор.
//   2. pointermove приходит чаще кадров. У мыши с частотой опроса 500–1000 Гц
//      это до тысячи перерисовок в секунду вместо шестидесяти.
//   3. позиция живёт в PanelRoot (панель обязана ехать следом), поэтому каждое
//      движение перерисовывало всё дерево панели, а не одну пилюлю.
//
// Поэтому во время переноса React не участвует: считаем сдвиг, копим его до
// ближайшего кадра и пишем transform прямо в узел. В состояние позиция уходит
// один раз — по отпусканию.

import { useLayoutEffect, useRef, useState } from 'react';
import { dropLensIfSlow } from '../glass/frames';
import { clampPos, savePos, snapPos } from '../pill-place';
import { usePanel } from '../context';
import { Face } from './face';
import { PillSnow } from '../new-year/decor';
import { words } from '../../words';
import type { PillPos } from '../pill-place';
import type { ReactElement, RefObject } from 'react';

// Сдвиг меньше этого — дрожь руки при клике, а не перенос.
const DRAG_THRESHOLD_PX = 4;

interface Props {
  ref: RefObject<HTMLDivElement | null>;
  pos: PillPos;
  // Накладка спряталась вместе с кнопками плеера.
  idle: boolean;
  onPos: (pos: PillPos) => void;
  // Панель обязана ехать вместе с пилюлей. Отдаём ей живую позицию, а не
  // сдвиг: край панели надо пересчитывать на каждом кадре, иначе у края экрана
  // она уезжает за него. null — перенос кончился, место снова задаёт React.
  onDragMove: (live: PillPos | null) => void;
}

export function Pill({ ref, pos, idle, onPos, onDragMove }: Props): ReactElement {
  const { panel, sync } = usePanel();
  const [dragging, setDragging] = useState(false);
  // Ссылка нужна обработчикам мыши: они живут вне рендера и должны видеть
  // свежее значение, а не то, что было при подписке.
  const posRef = useRef(pos);
  posRef.current = pos;

  // Позиция доехала до состояния — сдвиг уже учтён в right/bottom, снимаем его.
  // Именно layout-эффект: он успевает до отрисовки, поэтому кадра со старым
  // местом не видно.
  //
  // Снимать обязательно БЕЗ перехода. У пилюли в CSS стоит
  // `transition: transform .18s`, и если вернуть переход в том же кадре, в
  // котором обнуляется transform, браузер честно проанимирует сдвиг к нулю: с
  // новыми right/bottom пилюля сперва прыгает на двойное расстояние и за 0.18 с
  // едет обратно. Выглядит это как отскок после каждого переноса.
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === null) return;
    if (el.style.transform === '' && el.style.transition === '') return;
    el.style.transition = 'none';
    el.style.transform = '';
    // Принудительный пересчёт: без него отмена перехода и обнуление сдвига
    // слились бы в один кадр, и переход всё равно бы сработал.
    void el.offsetWidth;
    el.style.transition = '';
  }, [pos, ref]);

  const onPointerDown = (down: React.PointerEvent): void => {
    if (down.button !== 0) return;
    const start = { x: down.clientX, y: down.clientY };
    const from = posRef.current;
    let moved = false;
    let held = true;
    let target = from;
    let frame = 0;

    // Захват указателя обязателен: пилюлю тащат ПОВЕРХ плеера, а плеер почти
    // везде живёт в кросс-доменном iframe. Без захвата pointermove и pointerup
    // уходят в документ фрейма, наши обработчики их не видят, и перенос
    // «залипает» — пилюля продолжает ехать за курсором после отпускания.
    const node = ref.current;
    try {
      node?.setPointerCapture(down.pointerId);
    } catch {
      /* указателя уже нет — перенос всё равно отработает по document */
    }

    const paint = (): void => {
      frame = 0;
      const el = ref.current;
      if (el === null) return;
      // Куда пилюля уехала от своего места в right/bottom. Знаки обратные:
      // вправо и вниз курсор отступы уменьшает.
      const x = from.right - target.right;
      const y = from.bottom - target.bottom;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      // Панели отдаём саму позицию: свой край она посчитает по ней сама.
      onDragMove(target);
    };

    const onMove = (move: PointerEvent): void => {
      const dx = move.clientX - start.x;
      const dy = move.clientY - start.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < DRAG_THRESHOLD_PX) return;
      if (!moved) {
        moved = true;
        setDragging(true);
        // Класс .dragging снимает переход, но приезжает он со следующим
        // рендером — а сдвиг мы пишем уже сейчас. Без этой строки первый рывок
        // успел бы проехать по transition .18s.
        if (ref.current) {
          ref.current.style.transition = 'none';
          void dropLensIfSlow(ref.current, () => held);
        }
      }
      target = snapPos(clampPos(
        { right: from.right - dx, bottom: from.bottom - dy },
        window.innerWidth,
        window.innerHeight
      ));
      // Движений мыши больше, чем кадров: рисуем не чаще одного раза за кадр.
      if (frame === 0) frame = requestAnimationFrame(paint);
    };

    const onUp = (): void => {
      held = false;
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.removeEventListener('pointercancel', onUp);
      if (frame !== 0) cancelAnimationFrame(frame);
      try {
        node?.releasePointerCapture(down.pointerId);
      } catch {
        /* захвата уже нет */
      }
      setDragging(false);
      // Фокус нужен только клавиатуре. Оставить его после мыши - и кнопка обведётся рамкой, стоит вернуться в
      // окно из другой программы.
      node?.blur();
      // Перенос кончился — место панели снова задаёт React.
      //
      // Снимаем ИМЕННО здесь, а не в layout-эффекте ниже. У того есть ранний
      // выход, и он вдобавок может не отработать вовсе: накладка исчезает,
      // когда со страницы пропадает видео (см. overlayVisible), и тогда живая
      // позиция осталась бы висеть в ссылке — а эффект PanelRoot переклеивал бы
      // по ней панель на КАЖДОМ рендере. Снаружи это выглядело так: панель
      // навсегда прибита к месту, где её последний раз таскали, и живёт отдельно от
      // пилюли.
      onDragMove(null);
      // Клик без переноса — обычное открытие панели.
      if (!moved) {
        panel.toggle();
        return;
      }
      // Сохраняем и отдаём наверх ИМЕННО итог переноса: в состоянии всё это
      // время лежала позиция до его начала.
      savePos(target);
      onPos(target);
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerup', onUp, { passive: true });
    // Захват может отобрать система (переключение окна, жест) — тогда приходит
    // pointercancel, и без него перенос остался бы висеть навсегда.
    document.addEventListener('pointercancel', onUp, { passive: true });
  };

  const alone = panel.joined && !sync.view.people.some((person) => !person.me && person.online);
  const classes = ['pill', 'glass'];
  if (panel.joined) classes.push('in-room');
  if (dragging) classes.push('dragging');

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      aria-label="Mirix Together"
      aria-expanded={!panel.collapsed}
      className={classes.join(' ')}
      title={words.pill}
      style={{ right: `${pos.right}px`, bottom: `${pos.bottom}px` }}
      onPointerDown={onPointerDown}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          panel.toggle();
        }
      }}
    >
      <Face alone={alone} />
      {panel.festive ? <PillSnow shown={!idle} /> : null}
      <span className="dot" />
    </div>
  );
}
