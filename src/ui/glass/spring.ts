// Пружина для CSS-переходов. response - за сколько секунд качнулась бы без трения, damping - насколько она
// вязкая, единица не проскакивает вовсе.
const POINTS = 28;

export function spring(seconds: number, response = 0.36, damping = 0.8): string {
  const speed = (2 * Math.PI) / response;
  const swing = speed * Math.sqrt(1 - damping * damping);
  const at = (t: number): number =>
    1 - Math.exp(-damping * speed * t) * (Math.cos(swing * t) + ((damping * speed) / swing) * Math.sin(swing * t));
  const points = Array.from({ length: POINTS }, (_, i) => at((seconds * i) / (POINTS - 1)).toFixed(4));
  points[POINTS - 1] = '1';
  return `linear(${points.join(', ')})`;
}
