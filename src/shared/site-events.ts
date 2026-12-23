// Имена, которые должны совпадать в разных частях расширения.

// Клик по иконке расширения: фон просит страницу показать панель.
export const TOGGLE_PANEL_EVENT = 'toggle-panel';
// Просьбы мосту в мире страницы (src/kp-bridge) вызвать play() и pause() самого плеера. Событие летит
// на <video>, ответа у него нет.
export const SITE_PLAY_EVENT = 'mirix-play';
export const SITE_PAUSE_EVENT = 'mirix-pause';
