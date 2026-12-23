// Приводит то, что отдал код сайта, к пределам сервера. Иначе одно длинное название выкинет человека из комнаты.
import { LIMITS, type Film, type Item } from '../shared/protocol'
import { PARTS } from './choice'
import type { MenuLook, MenuPart } from './site'

export function fitFilm(film: Film | null): Film | null {
  if (!film || !film.id || film.id.length > LIMITS.key || !isGoodUrl(film.url)) return null
  return { id: film.id, title: film.title.slice(0, LIMITS.label), url: film.url }
}

export function fitMenu(look: MenuLook): MenuLook {
  const fit = { ...look }
  for (const part of PARTS) fit[part] = look[part] && fitPart(look[part])
  return fit
}

export function fitItem<T extends Item>(item: T): T {
  return { ...item, key: item.key.slice(0, LIMITS.key), label: item.label.slice(0, LIMITS.label) }
}

/** Пункт без ключа сравнить не с чем, его как будто нет. */
function fitPart({ chosen, items, ...rest }: MenuPart): MenuPart {
  return {
    ...rest,
    chosen: chosen?.key ? fitItem(chosen) : null,
    items: items && items.filter(item => item.key).map(fitItem),
  }
}

function isGoodUrl(text: string): boolean {
  if (text.length > LIMITS.url || !URL.canParse(text)) return false
  const url = new URL(text)
  return url.protocol === 'https:' && !url.username && !url.password
}
