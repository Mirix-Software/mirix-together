// Плеер CVH на animego. Расширение его не трогает вовсе — ни как источник
// видео, ни как контейнер плеера.
//
// Опознаём по разметке самого сайта: это веб-компонент <video-player id="pcvh">,
// который держит своё <video> в теневом дереве. Признака два, потому что оба
// даёт сама вёрстка: собственный тег компонента и id с именем плеера. Список
// намеренно вынесен сюда одной строкой — если вёрстка поменяется, править надо
// здесь и больше нигде.
const CVH_TAGS = ['video-player'];
const CVH_ID_HINT = 'cvh';
// Хостовая форма того же плеера. На animego CVH живёт веб-компонентом в том же
// документе, и его видно обходом по родителям. На yummyanime его грузит Kodik —
// ОТДЕЛЬНЫМ кросс-доменным фреймом, и подняться до него нельзя, это другой
// документ. Там он заводит второе <video> почти той же длины, что настоящее, и
// выбор активного агента (он идёт по длительности) достаётся замершему CVH, а
// плеер, который человек реально смотрит, остаётся ни при чём.
//
// CVH — это CDN Video Hub, отсюда и хост.
const CVH_HOST_HINT = 'cdnvideohub';

// Минимум, который нам нужен от узла. Обход должен работать и на настоящем DOM,
// и на самописном стенде тестов, поэтому берём только то, что есть у обоих:
// tagName, id, parentNode и host у теневого корня. closest/getRootNode/matches
// сознательно НЕ используются — их в стенде нет.
interface WalkNode {
  tagName?: unknown;
  id?: unknown;
  parentNode?: unknown;
  host?: unknown;
}

function isCvhElement(node: WalkNode): boolean {
  const tag = typeof node.tagName === 'string' ? node.tagName.toLowerCase() : '';
  if (CVH_TAGS.includes(tag)) return true;
  const id = typeof node.id === 'string' ? node.id.toLowerCase() : '';
  return id.includes(CVH_ID_HINT);
}

// Ведёт ли адрес в CVH. Для относительных адресов (/engine/ajax/...?mod=cvh)
// используем фиктивную базу: так функция остаётся независимой от location.
export function isCvhUrl(raw: string | undefined | null): boolean {
  if (typeof raw !== 'string' || raw.length === 0) return false;
  try {
    const url = new URL(raw, 'https://local.invalid');
    if (url.hostname !== 'local.invalid' && url.hostname.toLowerCase().includes(CVH_HOST_HINT)) {
      return true;
    }
    // Обёртку сайт отдаёт со своего домена, и хостом её не отличить —
    // единственная метка в адресе это mod=cvh (yummyanime).
    return url.searchParams.get('mod')?.toLowerCase() === CVH_ID_HINT;
  } catch {
    return false;
  }
}

// Сайты, где этот плеер СВОЙ и трогать его нельзя. Единственное исключение:
// убрать плеер VK на самом VK означало бы сломать сайт, на который человек
// пришёл именно ради него. Везде остальном CVH выносится.
const OWN_HOSTS = ['vk.com', 'vk.ru'];

export function isCvhOwnSite(hostname: string | undefined | null): boolean {
  if (typeof hostname !== 'string') return false;
  const host = hostname.toLowerCase();
  return OWN_HOSTS.some((own) => host === own || host.endsWith(`.${own}`));
}

// Фрейм этого плеера. Признака два, и каждый нужен по своей причине.
//
// Первый — метка «cvh» в ЛЮБОМ атрибуте узла. Сайт метит свой плеер сам и
// сразу в нескольких местах:
//
//   <iframe src="/engine/ajax/controller.php?mod=cvh" name="cvh_w7u0x8d">
//
// (имя ставит его же скрипт: `"cvh_" + Math.random().toString(36)...`, а
// вставляет он его вместо своего же `<div class="cvh">`). Перечислять эти места
// поимённо смысла нет — сайт поменяет разметку, и перечисление устареет; ищем
// подстроку, ровно как isCvhElement выше ищет её в id.
//
// Второй — хост вложенного фрейма. Внутри обёртки грузится уже настоящий плеер,
// player.cdnvideohub.com, и вот в ЕГО адресе подстроки «cvh» нет вовсе —
// первый признак его не увидит.
//
// Плата за нестрогость: сгенерированное имя вида «xfplayer_ab3cvh1» тоже
// совпадёт, и мы уберём чужой плеер. Вероятность — доли процента на семь
// случайных символов, но если такое всплывёт, искать надо здесь.
// Метка CVH как отдельный токен в атрибутах-метках, чтобы не задевать
// случайные подстроки вроде YouTube ID («dQcVh9WgXcQ») или reCAPTCHA sitekey.
const CVH_MARK = /(?:^|[\s_\-—])cvh(?:$|[\s_\-—])/iu;
const CVH_MARK_ATTRS = ['name', 'id', 'class', 'title'];

export function isCvhFrame(frame: Element): boolean {
  for (const attr of CVH_MARK_ATTRS) {
    const value = frame.getAttribute?.(attr);
    if (typeof value === 'string' && CVH_MARK.test(value)) return true;
  }
  const src = frame.getAttribute?.('src') ?? (frame as HTMLIFrameElement).src;
  return isCvhUrl(src);
}

// Лежит ли узел внутри CVH. Поднимаемся по родителям, а на границе теневого
// дерева перепрыгиваем на его хозяина: <video> у CVH лежит именно в тени, и без
// этого прыжка мы бы его не связали с компонентом.
export function isInsideCvh(node: unknown): boolean {
  let current: unknown = node;
  // Потолок обхода: разметка плеера неглубокая, а зациклиться на битом дереве
  // нельзя — скан идёт по таймеру и повесил бы вкладку.
  for (let hops = 0; current !== null && current !== undefined && hops < 64; hops++) {
    const walk = current as WalkNode;
    if (isCvhElement(walk)) return true;
    // У теневого корня parentNode пуст, зато есть host.
    current = walk.parentNode ?? walk.host ?? null;
  }
  return false;
}

// Убрать фрейм CVH со страницы. Kodik и yummyanime грузят его отдельным чужим документом, и там лежит
// второе видео почти той же длины, что настоящее. Изнутри того документа не понять, что плеер не тот,
// поэтому убираем сам фрейм. Сайт порой возвращает его на каждой отрисовке, тогда убираем снова.
export function dropCvhFrames(): void {
  if (isCvhOwnSite(location.hostname)) return;
  for (const frame of allFrames(document, 0)) if (isCvhFrame(frame)) frame.remove();
}

const MAX_SHADOW_DEPTH = 6;

// Фрейм может лежать в теневом дереве, querySelectorAll через его границу не смотрит.
function allFrames(root: Document | ShadowRoot, depth: number): HTMLIFrameElement[] {
  const found = [...root.querySelectorAll('iframe')];
  if (depth >= MAX_SHADOW_DEPTH) return found;
  for (const el of root.querySelectorAll('*')) {
    if (el.shadowRoot !== null) found.push(...allFrames(el.shadowRoot, depth + 1));
  }
  return found;
}
