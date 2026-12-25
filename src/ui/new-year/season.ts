// Когда панель наряжается к Новому году. Сама, с середины декабря до старого Нового года. Снежинка в шапке панели
// выключает наряд, и это помнится на всех сайтах и в следующие праздники тоже.
const KEY = 'newYear';

export function isSeason(now = new Date()): boolean {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  return day >= 1215 || day <= 114;
}

export async function loadFestive(): Promise<boolean> {
  try {
    const stored = await chrome.storage.local.get(KEY);
    return stored[KEY] !== false;
  } catch {
    /* расширение обновили, этот экземпляр доживает */
    return true;
  }
}

export function saveFestive(on: boolean): void {
  try {
    chrome.storage.local.set({ [KEY]: on }).catch(() => {});
  } catch {
    /* выбор просто не сохранится */
  }
}
