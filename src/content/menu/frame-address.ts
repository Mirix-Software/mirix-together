// Сайт про серию молчит, но её видно по адресу плеера: …/AniLiberty/1/12. Последняя надежда для
// страниц без меню, которое мы понимаем.
import { playerFrame } from '../player/frame';
import { decoded, frameAddress } from '../urls';
import { onPageChange } from '../watch';
import type { Stop } from '../dom';
import type { Part } from '../../sync/shared/protocol';
import type { MenuLook, SiteMenu } from '../../sync/extension/site';

export class FrameAddressMenu implements SiteMenu {
  look(): MenuLook {
    const key = frameAddress(playerFrame()?.src ?? '');
    return {
      // Внутри плеера может быть свой список серий, тогда адрес у него один на все. Поэтому это только догадка.
      episode: key === '' ? null : { chosen: { key, label: label(key) }, items: null, guess: true },
      dub: null,
      player: null,
      settled: true
    };
  }

  onChange(listener: () => void): Stop {
    return onPageChange(listener);
  }

  onPick(): Stop {
    return () => {};
  }

  // Адрес пришёл от другого участника, поэтому пускаем только на тот сайт, чей плеер здесь уже стоит.
  // Узел пересоздаём целиком: простую подмену src сайты порой не замечают.
  press(what: Part, key: string): void {
    const frame = playerFrame();
    if (what !== 'episode' || frame === null) return;
    const wanted = frameAddress(key);
    if (wanted === '' || new URL(wanted).host !== new URL(frame.src).host) return;
    const fresh = frame.cloneNode(false) as HTMLIFrameElement;
    fresh.src = wanted;
    frame.replaceWith(fresh);
  }
}

// «AniLiberty · 12» из хвоста пути.
function label(address: string): string {
  const { pathname, hostname } = new URL(address);
  const parts = decoded(pathname).split('/').filter((p) => p !== '' && !/^\d{4,}$/u.test(p));
  return parts.slice(-3).join(' · ') || hostname;
}
