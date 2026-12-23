// Реклама Кинопоиска. Она вшита в поток серии, и у каждого человека своя, поэтому одна и та же
// секунда серии лежит у двоих на разных секундах видео:
//
//     у меня   [ ролик 33 с ][ серия… ]   серия 0:00 это секунда 33
//     у друга  [ ролик 15 с ][ серия… ]   серия 0:00 это секунда 15
//
// Наружу отдаём перевод в секунды серии и обратно. Источников два, оба опираются на факт. Главный -
// таблица кусков самого плеера, её достаёт из мира страницы kp-bridge. Запасной - сколько потока
// ушло за ролик на наших глазах. Мерить сдвиг по ползунку нельзя, он обновляется рывками и врёт.
import { readAddress } from '../urls';
import { MIN_EPISODE_SEC } from './finder';
import type { Seconds } from '../../sync/extension/site';

interface Fragment {
  type: string;
  startTime: number;
  endTime: number;
}

// Рекламой считаем только сами ролики. Заставка и титры это часть серии, они одинаковы у всех.
const AD_TYPE = /roll$/iu;
const CREDITS_TYPE = /^credits$/iu;
// Больше этого рекламы в серии не бывает, значит таблица прочитана неверно.
const MAX_AD_SEC = 600;
const SKIP_LABEL = /^пропустить/iu;
const SKIP_RETRY_MS = 1000;


export class KinopoiskAds implements Seconds {
  // Куски из таблицы плеера, только реклама. null, пока таблицы нет.
  #spans: Fragment[] | null = null;
  // Секунда видео, с которой пошли титры. С неё плеер сам предлагает следующую серию и уходит на неё.
  #creditsAt: number | null = null;
  #rawTable = '';
  // Ролик здесь показывали хоть раз. Таблица приходит из описания серии и называет ролик даже тому,
  // кому его не крутили, поэтому без этого признака сдвига нет.
  #sawAd = false;
  // Запасной сдвиг, когда таблицы нет.
  #eaten = 0;
  #startedAt: number | null = null;
  #length: number | null = null;
  #skipAt = 0;
  #href = '';
  #open = { film: '', season: '', episode: '' };

  // Зовётся перед каждым чтением плеера. Возвращает, идёт ли сейчас ролик.
  look(video: HTMLVideoElement | null): boolean {
    this.#forgetOldPage();
    this.#readTable();
    const roll = document.querySelector('[data-tid$="rollView"]');
    const now = video?.currentTime ?? null;
    if (roll !== null) {
      this.#sawAd = true;
      this.#startedAt ??= now;
      this.#length = rollLength(roll) ?? this.#length;
      return true;
    }
    if (this.#startedAt !== null && now !== null) {
      // Ролик мог крутиться и мимо видео серии, тогда поток стоял на месте и сдвига нет. А если шёл,
      // берём полную длину ролика, а не наше наблюдение: замечаем мы его не с первой секунды.
      const ran = now - this.#startedAt;
      const gone = this.#length ?? ran;
      if (ran > 1 && gone <= MAX_AD_SEC) this.#eaten += gone;
    }
    this.#startedAt = null;
    this.#length = null;
    return false;
  }

  toEpisode = (videoSecond: number): number => {
    if (!this.#sawAd) return videoSecond;
    if (this.#spans === null) {
      const frozen = this.#startedAt === null ? videoSecond : Math.min(videoSecond, this.#startedAt);
      return Math.max(0, frozen - this.#eaten);
    }
    let ads = 0;
    for (const { startTime, endTime } of this.#spans) {
      if (startTime < videoSecond) ads += Math.min(endTime, videoSecond) - startTime;
    }
    return videoSecond - ads;
  };

  toVideo = (episodeSecond: number): number => {
    if (!this.#sawAd) return episodeSecond;
    if (this.#spans === null) return episodeSecond + this.#eaten;
    let second = episodeSecond;
    for (const { startTime, endTime } of this.#spans) {
      if (startTime > second) break;
      second += endTime - startTime;
    }
    return second;
  };

  // Секунда серии, с которой пошли титры. null, если плеер не сказал.
  credits(): number | null {
    return this.#creditsAt === null ? null : this.toEpisode(this.#creditsAt);
  }

  // Нажать «Пропустить» за человека, пока он в комнате: друзья ждут. Кнопка появляется сразу, но
  // первые секунды сайт её не слушает, поэтому повторяем. Рядом лежит «Буду смотреть», и чтобы не
  // попасть по ней, сверяем подпись.
  skip(): void {
    const now = performance.now();
    if (now - this.#skipAt < SKIP_RETRY_MS) return;
    this.#skipAt = now;
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-tid$="rollView"] button')) {
      if (!button.disabled && SKIP_LABEL.test((button.textContent ?? '').trim())) {
        button.click();
        return;
      }
    }
  }

  // Сколько секунд осталось ролику. null, если плеер не сказал.
  remaining(video: HTMLVideoElement | null): number | null {
    if (this.#length === null || this.#startedAt === null || video === null) return null;
    return Math.max(0, Math.round(this.#length - (video.currentTime - this.#startedAt)));
  }

  // Другая серия или фильм: прошлая реклама не про них. Сам по себе новый адрес ещё ничего не значит. Сразу
  // после ролика Кинопоиск дописывает в адрес своё, а серию порой называет, когда она уже идёт.
  #forgetOldPage(): void {
    if (location.href === this.#href) return;
    this.#href = location.href;
    const { film = '', season = '', episode = '' } = readAddress(location.href) ?? {};
    const old = this.#open;
    this.#open = { film, season, episode };
    if (film === old.film && (old.episode === '' || (episode === old.episode && season === old.season))) return;
    this.#sawAd = false;
    this.#eaten = 0;
    this.#startedAt = null;
    this.#length = null;
  }

  // Таблица пропадает на отдельных тиках, пока плеер перерисовывается. Раз узнанную не забываем:
  // подмена точного сдвига приблизительным это рывок на их разницу.
  #readTable(): void {
    const raw = document.documentElement.dataset.mirixFragments ?? '';
    if (raw === '' || raw === this.#rawTable) return;
    const table = parseTable(raw);
    if (table === null) return;
    this.#rawTable = raw;
    this.#spans = adSpans(table);
    this.#creditsAt = table.findLast((f) => CREDITS_TYPE.test(f.type))?.startTime ?? null;
  }
}

function parseTable(raw: string): Fragment[] | null {
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(list)) return null;
  const table: Fragment[] = [];
  for (const item of list as Partial<Fragment>[]) {
    const { type, startTime, endTime } = item ?? {};
    if (typeof type !== 'string' || typeof startTime !== 'number' || typeof endTime !== 'number') continue;
    if (startTime >= 0 && endTime > startTime) table.push({ type, startTime, endTime });
  }
  return table.sort((a, b) => a.startTime - b.startTime);
}

function adSpans(table: Fragment[]): Fragment[] | null {
  const spans = table.filter((f) => AD_TYPE.test(f.type));
  const total = spans.reduce((sum, s) => sum + s.endTime - s.startTime, 0);
  return total <= MAX_AD_SEC ? spans : null;
}

// Длина ролика из обратного отсчёта на кнопке «Пропустить»: сначала спрашиваем саму анимацию, потом
// её длительность в стиле.
function rollLength(roll: Element): number | null {
  for (const span of roll.querySelectorAll('span')) {
    for (const animation of span.getAnimations()) {
      const duration = animation.effect?.getTiming().duration;
      if (typeof duration === 'number' && duration > 0) return duration / 1000;
    }
    const css = /^([\d.]+)(ms|s)$/u.exec(span.style.animationDuration);
    if (css !== null) return Number(css[1]) / (css[2] === 'ms' ? 1000 : 1);
  }
  for (const video of document.querySelectorAll('video')) {
    if (video.duration > 0 && video.duration < MIN_EPISODE_SEC) return video.duration;
  }
  return null;
}
