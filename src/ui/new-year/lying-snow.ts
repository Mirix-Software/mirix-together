// Снег, который лежит на панели или на кнопке. Мышь его сметает, крупинки падают, и он нарастает снова.
//
// Живёт мимо React и работает, только пока что-то меняется. Крупинки падают на каждом кадре, растущий снег
// перерисовываем, лишь когда разницу видно, а полный лежит как картинка и не тратит ничего. Пока накладку не видно,
// он тоже стоит, а выросшее за это время добавляет разом, когда её покажут.
//
// Нажатий снег не ловит, мышь он только слушает.
import { Pile } from './pile';
import { SnowStages } from './snow-stages';
import type { Edge } from './snow-stages';

// После такой паузы не соединяем два движения мыши в одно. Между ними она могла уйти во фрейм плеера, а там её не видно.
const LOST_S = 0.15;
// На столько лист для крупинок шире снега с каждой стороны, на столько выше и на столько тянется вниз от его верха.
export const [ASIDE, ABOVE, BELOW] = [90, 24, 170];

const seconds = (): number => performance.now() / 1000;

export class LyingSnow {
  readonly #svg: SVGSVGElement;
  readonly #canvas: HTMLCanvasElement;
  readonly #stages: SnowStages;
  readonly #pile: Pile;
  // Где слушаем мышь. Снег на панели торчит над ней, поэтому во всём окне, а кнопку стряхивают целиком, стоит её коснуться.
  readonly #target: EventTarget;
  #pen: CanvasRenderingContext2D | null = null;
  #mouse: { x: number; y: number; at: number } | null = null;
  #timer: ReturnType<typeof setTimeout> | undefined;
  #frame = 0;
  // Когда снег рос в последний раз, когда его пора перерисовать и когда двигали крупинки.
  #grownAt = seconds();
  #drawAt = 0;
  #fellAt = 0;

  constructor(svg: SVGSVGElement, canvas: HTMLCanvasElement, edge: Edge, button: HTMLElement | null) {
    this.#svg = svg;
    this.#canvas = canvas;
    this.#target = button ?? window;
    this.#stages = new SnowStages(edge);
    this.#pile = new Pile(this.#stages);
  }

  // shown - видно ли накладку. calm - снег полный и лежит неподвижно.
  show(shown: boolean, calm: boolean): void {
    this.destroy();
    if (!shown) return;
    if (calm) this.#pile.fill();
    // Сайт мог остановить событие по дороге, поэтому ловим его первыми.
    else this.#target.addEventListener('pointermove', this.#onMove, { capture: true, passive: true });
    this.#drawAt = 0;
    this.#step();
  }

  destroy(): void {
    this.#target.removeEventListener('pointermove', this.#onMove, true);
    clearTimeout(this.#timer);
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#mouse = null;
    this.#pile.grains = [];
    this.#scatter();
  }

  readonly #onMove = (event: Event): void => {
    const { clientX: x, clientY: y } = event as PointerEvent;
    const now = { x, y, at: seconds() };
    const last = this.#mouse !== null && now.at - this.#mouse.at < LOST_S ? this.#mouse : now;
    this.#mouse = now;
    // Пока мыши не было, снег рос. Сначала добавляем это, потом сметаем.
    this.#grow(now.at);
    const swept = this.#target === window
      ? this.#pile.sweep(this.#place(last), this.#place(now), now.at - last.at)
      : this.#pile.drop(now.x - last.x, now.at - last.at);
    if (!swept) return;
    this.#drawAt = 0;
    this.#wake();
  };

  // Точка окна в координатах рисунка.
  #place({ x, y }: { x: number; y: number }): [number, number] {
    const { left, top, width } = this.#svg.getBoundingClientRect();
    const box = this.#svg.viewBox.baseVal;
    const scale = box.width / width;
    return [(x - left) * scale + box.x, (y - top) * scale + box.y];
  }

  #grow(now: number): void {
    this.#pile.grow(now - this.#grownAt);
    this.#grownAt = now;
  }

  #wake(): void {
    clearTimeout(this.#timer);
    if (this.#frame === 0) this.#frame = requestAnimationFrame(this.#step);
  }

  readonly #step = (): void => {
    this.#frame = 0;
    const now = seconds();
    // Первый кадр крупинки стоят на месте, до него их ещё не двигали.
    this.#pile.fall(this.#pen === null ? 0 : Math.min(now - this.#fellAt, 0.1));
    this.#fellAt = now;
    this.#scatter();
    if (now >= this.#drawAt) {
      this.#grow(now);
      this.#svg.querySelector('path')!.setAttribute('d', this.#stages.outline(this.#pile.depths));
      this.#drawAt = this.#pile.full ? Infinity : now + this.#pile.wait();
    }
    if (this.#pile.grains.length > 0) this.#wake();
    else if (this.#drawAt < Infinity) this.#timer = setTimeout(() => this.#wake(), (this.#drawAt - now) * 1000);
  };

  // Лист для крупинок есть, только пока они летят.
  #scatter(): void {
    const { grains } = this.#pile;
    const canvas = this.#canvas;
    if (grains.length === 0) {
      if (this.#pen !== null) canvas.width = 0;
      this.#pen = null;
      return;
    }
    const { x, y, width } = this.#svg.viewBox.baseVal;
    const [left, top, wide, high] = [x - ASIDE, y - ABOVE, width + 2 * ASIDE, ABOVE + BELOW];
    if (this.#pen === null) {
      canvas.width = Math.round(wide * devicePixelRatio);
      canvas.height = Math.round(high * devicePixelRatio);
      this.#pen = canvas.getContext('2d')!;
      this.#pen.scale(canvas.width / wide, canvas.height / high);
      this.#pen.translate(-left, -top);
      this.#pen.fillStyle = '#fff';
    }
    const pen = this.#pen;
    pen.clearRect(left, top, wide, high);
    for (const grain of grains) {
      pen.globalAlpha = grain.alpha;
      pen.beginPath();
      pen.arc(grain.x, grain.y, grain.radius, 0, 2 * Math.PI);
      pen.fill();
    }
  }
}
