// Стили панели одним куском: они уезжают в <style> внутри closed shadow DOM,
// поэтому правила сайта до них не достают, а наши — не протекают на сайт.
// `all: initial` у хоста обрывает наследование, z-index максимальный — панель
// обязана быть поверх плеера, в том числе в полноэкранном режиме.
//
// Оформление — Liquid Glass из macOS 27. Стеклянных поверхностей ровно две, сама
// панель и круглая кнопка, внутри панели только полупрозрачные заливки: стекло на
// стекле Apple не кладёт, а видеокарте это лишняя работа. Изгиб по краям и тон
// ставит glass/use-glass.ts через переменную --lens. Где её нет, остаётся простое
// размытие: в Firefox, на слабой видеокарте (data-plain) и при выключенной
// прозрачности в системе.
//
// Всё, что движется, движется через transform, translate, scale и opacity, их
// ведёт видеокарта. Окно вылетает из кнопки и улетает в неё целиком, стекло
// вместе с содержимым: порознь это выглядит поломкой. Под каждый новый размер
// размытия видеокарта собирает программу и на это время останавливает всё, даже
// видео, поэтому glass/warm.ts готовит стекло под весь путь заранее.
import { spring } from './glass/spring';
import { PLAIN } from './glass/frames';

// Таким маленьким окно скрывается под кнопкой.
export const SMALLEST = 0.06;
const GROW = `460ms ${spring(0.46)}`;
const FLY = '.26s';
// Высота строки в списке людей и карточки серии и сколько людей видно без прокрутки.
const ROW = 48;
export const ROWS_SHOWN = 4;
const PRESS = `380ms ${spring(0.38, 0.3, 0.6)}`;
// Полный экран: на некоторых сайтах браузер не даёт размыть видео под панелью.
// Плотная подложка оставляет текст читаемым и без размытия.
export const FULL = 'data-full';

export const PANEL_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI Variable Text', 'Segoe UI', Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
  .lenses { position: absolute; width: 0; height: 0; }
  /* Блик лежит сверху и снизу: свет в системе падает отвесно. Сдвинутая
     внутренняя тень даёт его сама, на скруглении она сходит на нет ровно так же,
     как у настоящего стекла. У системы есть ещё тёмная кромка по бокам, но поверх
     видео она читается как чужая серая полоска, поэтому её нет. */
  .glass {
    backdrop-filter: var(--lens, blur(20px) saturate(1.25) brightness(.62));
    -webkit-backdrop-filter: var(--lens, blur(20px) saturate(1.25) brightness(.62));
    box-shadow:
      inset 0 .5px 0 rgba(255, 255, 255, .25), inset 0 1px 0 rgba(255, 255, 255, .255),
      inset 0 -.5px 0 rgba(255, 255, 255, .25), inset 0 -1px 0 rgba(255, 255, 255, .255),
      inset 0 0 5px rgba(255, 255, 255, .10),
      0 8px 27px rgba(0, 0, 0, .17);
  }
  :host([${PLAIN}]) .glass {
    backdrop-filter: blur(20px) saturate(1.25) brightness(.62);
    -webkit-backdrop-filter: blur(20px) saturate(1.25) brightness(.62);
  }
  :host([${FULL}]) .glass { background: rgba(34, 32, 42, .6); }
  /* Обёртка нужна одному: прятать пилюлю и панель одним признаком. Своего
     бокса у неё быть не должно, поэтому display: contents — и заодно здесь
     нельзя заводить transform или filter: они создают containing block, и
     position: fixed у детей начнёт считаться от обёртки, а не от окна. */
  .overlay { display: contents; }
  .pill {
    position: fixed; z-index: 2147483647;
    width: 52px; height: 52px; border-radius: 26px;
    color: #fff; display: flex; align-items: center; justify-content: center;
    cursor: grab; user-select: none;
    touch-action: none;
    transition: opacity .18s ease, transform .18s ease;
  }
  .pill:active .face { scale: .88; transition: scale .09s ease-out; }
  /* will-change только на время переноса: готовая картинка едет как есть, без
     перерисовки на каждый кадр. Панели его ставит panel-root.tsx. */
  .pill.dragging { cursor: grabbing; will-change: transform; }
  /* Идёт просмотр и курсор стоит — уходим с глаз в ритме контролов плеера.
     Прячется вся накладка разом: панель привязана к пилюле и повисла бы в
     воздухе. Именно исчезаем, а не бледнеем — полупрозрачная кнопка съедает
     клик по кнопке сайта под ней ровно так же, как непрозрачная. */
  .overlay.idle .pill, .overlay.idle .panel {
    opacity: 0; pointer-events: none;
  }
  /* Тёмный тон только под лицом: на светлом видео жёлтый глаз без него теряется, а край стекла остаётся прозрачным. */
  .pill::before {
    content: ''; position: absolute; inset: 0; border-radius: inherit;
    background: radial-gradient(circle, rgba(52, 16, 90, .6) 42%, rgba(52, 16, 90, .18) 66%, transparent 72%);
  }
  .face { position: relative; width: 26px; height: 26px; fill: #fff; pointer-events: none; transition: scale ${PRESS}; }
  .face .friend { fill: #ffc02e; transition: fill .35s ease, opacity .35s ease; }
  .face.alone .friend { fill: #fff; opacity: .45; }
  .pill .dot {
    position: absolute; top: 3px; right: 3px; width: 10px; height: 10px;
    border-radius: 50%; background: #32d74b; display: none;
    box-shadow: 0 0 0 1.5px rgba(0, 0, 0, .35);
  }
  .pill.in-room .dot { display: block; }
  /* Закрытая панель остаётся в раскладке невидимой: так её высота известна
     заранее, и линза готова до первого открытия. Вырастает она из пилюли, точку
     роста ставит pill-place.ts. */
  .panel {
    position: fixed; z-index: 2147483646;
    width: 330px; color: #fff; border-radius: 26px;
    font-size: 13px; line-height: 1.35; padding: 0;
    display: flex; flex-direction: column;
    /* Прокрутка вынесена в .panel-body, чтобы .dialog (position: absolute; inset: 0)
       всегда перекрывал видимую часть панели, даже если список прокручен вниз. */
    max-height: calc(100vh - 24px); overflow: hidden;
    /* Гаснет, только когда уже спряталось под кнопку. */
    visibility: hidden; opacity: 0; pointer-events: none; transform: scale(${SMALLEST});
    transition: transform ${FLY} cubic-bezier(.55, 0, .65, 1), opacity .05s linear .2s, visibility 0s ${FLY};
  }
  .panel.open {
    visibility: visible; opacity: 1; pointer-events: auto; transform: none;
    transition: opacity .06s linear, transform ${GROW};
  }
  .overlay.idle .panel.open { transition: opacity .18s ease; }
  /* Подготовка стекла, см. glass/warm.ts. */
  .copy { position: fixed; z-index: 2147483646; opacity: .01; pointer-events: none; }
  .panel.warm { visibility: visible; opacity: .01; transform: none; transition: none; }
  .panel-body {
    padding: 16px; display: flex; flex-direction: column; gap: 12px;
    overflow-y: auto; max-height: calc(100vh - 24px);
    scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, .32) transparent;
    transition: opacity .18s ease;
  }
  .panel-body.asking { opacity: 0; }
  /* Пока окно закрывается, внутри ничего не меняется. Иначе, если свернуть его
     вместе с вопросом, сквозь вопрос на ходу проступала бы комната. */
  .panel:not(.open) .panel-body, .panel:not(.open) .dialog { transition: opacity 0s ${FLY}, visibility 0s ${FLY}; }
  .panel.warm .panel-body { opacity: .5; transition: none; }
  .head { display: flex; align-items: center; gap: 9px; height: 26px; }
  .head img { width: 24px; height: 24px; }
  .head b { font-size: 15px; font-weight: 600; letter-spacing: -.1px; white-space: nowrap; }
  /* Рядом с длинным состоянием версии места нет, тогда она уходит на вторую строку, а та не видна. */
  .title { flex: 1; display: flex; flex-wrap: wrap; column-gap: 9px; height: 26px; line-height: 26px; overflow: hidden; }
  .ver { font-size: 10px; color: rgba(255, 255, 255, .52); padding-top: 3px; }
  .status { font-size: 12px; color: rgba(255, 255, 255, .74); white-space: nowrap; }
  .view { display: flex; flex-direction: column; gap: 12px; }
  .code, .list, .prompt, .note { background: rgba(255, 255, 255, .11); border-radius: 16px; }
  input {
    width: 100%; height: 36px; padding: 0 14px; border-radius: 18px; outline: none; border: 0;
    background: rgba(0, 0, 0, .16); box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .24);
    color: #fff; font-size: 13px; transition: box-shadow .15s ease;
  }
  input::placeholder { color: rgba(255, 255, 255, .62); }
  input:focus { box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .24), 0 0 0 3px rgba(0, 122, 255, .6); }
  input[aria-invalid="true"] { box-shadow: inset 0 0 0 .5px rgba(255, 150, 142, .9), 0 0 0 3px rgba(255, 69, 58, .62); }
  button {
    height: 36px; padding: 0 16px; border-radius: 18px; border: 0; cursor: pointer;
    background: #007aff; color: #fff; font-size: 13px; font-weight: 500;
    transition: background .15s ease, scale ${PRESS};
  }
  button:hover { background: #2490ff; }
  button:active:not(:disabled) { scale: .965; transition: background .15s ease, scale .09s ease-out; }
  button.secondary { background: rgba(255, 255, 255, .16); }
  button.secondary:hover { background: rgba(255, 255, 255, .23); }
  button.danger { background: #ff453a; }
  button.danger:hover { background: #ff5f55; }
  button:disabled { opacity: .45; cursor: default; }
  button:focus-visible, .pill:focus-visible, .code:focus-visible {
    outline: 3px solid rgba(90, 170, 255, .85); outline-offset: 1px;
  }
  .row { display: flex; gap: 8px; }
  .row input { flex: 1; min-width: 0; text-transform: uppercase; letter-spacing: 3px; }
  .row button { flex: none; width: 84px; }
  .code {
    position: relative; height: 58px; padding-left: 6px; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-family: 'SF Pro Rounded', ui-rounded, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    font-size: 27px; font-weight: 600; letter-spacing: 6px;
    transition: background .15s ease, scale ${PRESS};
  }
  .code:hover { background: rgba(255, 255, 255, .16); }
  .code:active { scale: .985; transition: background .15s ease, scale .09s ease-out; }
  .code.said { font-size: 17px; letter-spacing: 0; padding-left: 0; }
  .code svg { position: absolute; right: 16px; opacity: .66; }
  .muted { color: rgba(255, 255, 255, .74); font-size: 12px; line-height: 1.4; padding: 0 4px; }
  .code + .muted { margin-top: -4px; }
  /* Ошибка входа, ровно на месте выключателя сайта и той же высоты. */
  .view > .error {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    height: 18px; font-size: 12px; font-weight: 500; animation: appear .18s ease-out;
  }
  .warn { flex: none; color: #ffd60a; }
  .error .warn { color: #ff6961; }
  /* Восклицательный знак вверх ногами и есть «i». */
  .calm .warn { color: rgba(255, 255, 255, .7); transform: rotate(180deg); }
  .note { display: flex; gap: 10px; padding: 11px 12px; font-weight: 500; text-wrap: balance; animation: appear .18s ease-out; }
  .note .muted { padding: 0; font-weight: 400; margin-top: 2px; }
  @keyframes appear { from { opacity: 0; } }
  /* Выключатель сайта: он всегда под рукой, но никогда не спорит за внимание
     с «Создать комнату» — потому и без фона, и мельче. */
  button.mute {
    height: 18px; background: none; padding: 0 4px; border-radius: 6px;
    color: rgba(255, 255, 255, .7); font-size: 12px; font-weight: 400;
  }
  button.mute:hover { background: none; color: #fff; }
  .prompt:not(.note) { padding: 12px; display: flex; flex-direction: column; gap: 8px; font-weight: 500; }
  /* Серия и люди двумя карточками. Между людьми волосяная черта от имени до края. */
  .list { overflow: hidden; flex: none; }
  /* Четыре строки на виду, остальные прокруткой. Дальше неё колесо крутит само окно, если то не влезло в экран. */
  .people { max-height: ${ROWS_SHOWN * ROW}px; overflow-y: auto; scrollbar-width: thin; }
  /* Полоска прокрутки стоит всегда, иначе о пятом никто не узнает. Числа справа при ней остаются на месте.
     Firefox рисует свою и показывает её на ходу. */
  @supports selector(::-webkit-scrollbar) {
    .people { scrollbar-width: auto; scrollbar-color: auto; }
    .people::-webkit-scrollbar { width: 7px; }
    .people::-webkit-scrollbar-track { margin: 9px 0; }
    .people::-webkit-scrollbar-thumb {
      border: solid transparent; border-width: 0 3px 0 0; border-radius: 5px;
      background: rgba(255, 255, 255, .36) padding-box;
    }
    .people.more .person { padding-right: 5px; }
  }
  .episode, .person { position: relative; display: flex; align-items: center; gap: 10px; height: ${ROW}px; padding: 0 12px; }
  .person + .person::before {
    content: ''; position: absolute; left: 48px; right: 0; top: 0; border-top: .5px solid rgba(255, 255, 255, .24);
  }
  .pname, .dub { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pname { font-weight: 500; }
  .who { flex: 1; min-width: 0; }
  /* Своё имя. Кнопка, но выглядит именем, карандаш рядом проступает под курсором. */
  button.own-name {
    display: flex; align-items: center; gap: 5px; align-self: flex-start; max-width: 100%;
    height: auto; padding: 0; border-radius: 4px; background: none; line-height: inherit;
  }
  .own-name svg { flex: none; opacity: .55; transition: opacity .15s ease; }
  .own-name:hover svg { opacity: 1; }
  /* Поле встаёт поверх имени, буквы остаются на своих местах, и строка не прыгает. */
  .name-field {
    width: calc(100% + 7px); height: 21.55px; margin: -2px 0 -2px -7px; padding: 0 7px;
    border-radius: 6px; font-weight: 500;
  }
  .name-field:focus { box-shadow: 0 0 0 2px rgba(0, 122, 255, .75); }
  /* Слева имя и состояние, справа секунда и пинг, строка под строкой. */
  .who, .nums { display: flex; flex-direction: column; gap: 1px; }
  /* Время всегда на строке имени, пинг всегда на строке состояния, даже если он один. */
  .nums { flex: none; align-self: stretch; padding: 7.3px 0; align-items: flex-end; font-variant-numeric: tabular-nums; }
  .person.stale > * { opacity: .5; }
  .ava {
    width: 26px; height: 26px; border-radius: 50%; flex: none; font-size: 12px; font-weight: 600;
    background: rgba(255, 255, 255, .17); display: flex; align-items: center; justify-content: center;
  }
  .pstate, .ping, .dub { font-size: 11px; color: rgba(255, 255, 255, .76); white-space: nowrap; }
  .pstate { display: flex; align-items: center; gap: 5px; }
  .pstate::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: rgba(255, 255, 255, .45); }
  .pstate.play::before { background: #7ff0a0; }
  .pstate.pause::before, .pstate.off::before, .pstate.pick::before { background: #ffd479; }
  .pstate.buff::before { background: #9cccff; }
  .pstate.ad::before { background: #dcb2ff; }
  .ping { display: flex; align-items: center; gap: 4px; margin-top: auto; }
  .ping.bars2 { color: #ffd479; }
  .ping.bars1 { color: #ff9d96; }
  .sync-line {
    display: flex; align-items: center; gap: 6px; padding: 0 4px;
    color: rgba(255, 255, 255, .76); font-size: 12px; font-variant-numeric: tabular-nums;
  }
  /* Иконка состояния синхры. Акценты те же, что у точек участников выше:
     одно состояние — один цвет в обоих местах панели. */
  .sync-line .ico { flex: none; color: rgba(255, 255, 255, .55); }
  .sync-line .ico.ok { color: #7ff0a0; }
  .sync-line .ico.pause { color: #ffd479; }
  .sync-line .ico.buffer, .sync-line .ico.tune, .sync-line .ico.catch { color: #9cccff; }
  .sync-line .ico.ad { color: #dcb2ff; }
  .kick {
    width: 22px; height: 22px; border-radius: 50%; flex: none; padding: 0;
    background: rgba(255, 255, 255, .17); color: rgba(255, 255, 255, .85);
    display: none; align-items: center; justify-content: center;
  }
  .person:hover .kick, .person:focus-within .kick { display: flex; }
  @media (hover: none) { .kick { display: flex; } }
  .kick:hover { background: #ff453a; color: #fff; }
  /* Вопрос — поверх содержимого панели, чтобы решение принималось осознанно, а
     не мимо кнопки. Само содержимое под ним уходит в размытие. */
  .dialog {
    position: absolute; inset: 0; border-radius: 26px; padding: 18px;
    background: rgba(12, 10, 24, .22);
    visibility: hidden; opacity: 0; transition: opacity .16s ease, visibility 0s .16s;
    display: flex; flex-direction: column; justify-content: safe center; gap: 6px;
    overflow-y: auto;
  }
  .dialog.open { visibility: inherit; opacity: 1; transition: opacity .2s ease; }
  .panel.warm .dialog { visibility: visible; opacity: .5; transition: none; }
  .dialog h3 { margin: 0; font-size: 15px; font-weight: 600; }
  .dialog p { margin: 0 0 12px; font-size: 13px; color: rgba(255, 255, 255, .86); line-height: 1.4; }
  .dialog .row button { flex: 1; width: auto; }
  .hidden { display: none !important; }
  @media (prefers-reduced-transparency: reduce) {
    .glass, :host([${FULL}]) .glass, :host([${PLAIN}]) .glass {
      backdrop-filter: none; -webkit-backdrop-filter: none; background: #37343f;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .panel.open, .panel-body, .pill, .face, button, .code { transition: opacity .15s ease; }
    .panel { transform: none; transition: opacity .15s ease, visibility 0s .15s; }
  }
`;
