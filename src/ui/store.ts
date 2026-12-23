// Мост между движком и React. Движок остался императивным: он пишет поля панели
// (statusText / refused / hint / collapsed) и зовёт render() — ровно как делал это
// с ванильной панелью. Своей копии состояния store не держит, он считает
// ревизии: каждый emit() меняет номер, useSyncExternalStore будит дерево, а
// компоненты перечитывают живые поля app и панели. Так у React нет второй
// версии правды, которая могла бы разойтись с движком.

import { useSyncExternalStore } from 'react';

type Listener = () => void;

export class PanelStore {
  #listeners = new Set<Listener>();
  #revision = 0;

  // subscribe и getSnapshot уходят в useSyncExternalStore ссылками, поэтому они
  // стрелочные полями: React сравнивает subscribe по ссылке и на обычных
  // методах переподписывался бы на каждом рендере.
  subscribe = (listener: Listener): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getSnapshot = (): number => this.#revision;

  emit(): void {
    this.#revision += 1;
    // Копия набора: подписка может отвалиться прямо во время обхода.
    for (const listener of [...this.#listeners]) listener();
  }
}

// Одна подписка на всё дерево панели: она маленькая, и движок и раньше
// перерисовывал её целиком одним render().
export function useEngineUpdates(store: PanelStore): void {
  useSyncExternalStore(store.subscribe, store.getSnapshot);
}
