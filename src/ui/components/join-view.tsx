// Вид «не в комнате»: имя, создание комнаты и вход по коду.
//
// Ошибка входа встаёт на место выключателя сайта, строка в строку: форма при этом не сдвигается, и кнопка
// остаётся под курсором. Поле, в котором ошиблись, краснеет и вздрагивает, как пароль в системе.

import { useEffect, useRef } from 'react';
import { usePanel } from '../context';
import { MAX_NAME_LENGTH } from '../texts';
import { words } from '../../words';
import { WarnIcon } from './note';
import type { ReactElement } from 'react';

const SHAKE = [0, -7, 6, -4, 2, 0].map((x) => ({ translate: `${x}px` }));
const SHAKE_MS = 360;

export function JoinView(): ReactElement {
  const { panel } = usePanel();
  const { refused } = panel;
  const nameRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const joinRef = useRef<HTMLButtonElement>(null);

  // Поле имени неуправляемое: подставляем сохранённое имя только при его
  // загрузке/изменении в panel.name, чтобы не стирать ввод после потери фокуса
  // (например, при переходе в поле «код» или переносе пилюли).
  useEffect(() => {
    const input = nameRef.current;
    if (input === null) return;
    // Внутри closed Shadow DOM document.activeElement указывает на хост, а не на input.
    const root = typeof input.getRootNode === 'function'
      ? (input.getRootNode() as Document | ShadowRoot)
      : document;
    const active = 'activeElement' in root ? root.activeElement : document.activeElement;
    if (active !== input && input.value !== panel.name) {
      input.value = panel.name === words.guest ? '' : panel.name;
    }
  }, [panel.name]);

  const badCode = refused?.field === 'code';
  useEffect(() => {
    if (!badCode) return;
    const input = codeRef.current;
    input?.focus();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) input?.animate(SHAKE, SHAKE_MS);
  }, [refused, badCode]);

  // Форма ушла с экрана - ошибка своё отжила. Иначе, вернувшись, форма снова вздрогнула бы и забрала фокус.
  useEffect(() => () => panel.forgive(), [panel]);

  const create = (): void => panel.create(nameRef.current?.value ?? '');
  const join = (): void => panel.join(codeRef.current?.value ?? '', nameRef.current?.value ?? '');

  return (
    <div className="view">
      <input ref={nameRef} maxLength={MAX_NAME_LENGTH} placeholder={words.enter.name} />
      <button onClick={create} disabled={panel.joining}>{words.enter.create}</button>
      <div className="row">
        <input
          ref={codeRef}
          maxLength={6}
          placeholder={words.enter.code}
          aria-invalid={badCode}
          onInput={() => panel.forgive()}
          onKeyDown={(e) => {
            // Enter = нажать «Войти» той же кнопкой: пока идёт вход, она
            // заблокирована, и клик по ней ничего не запускает.
            if (e.key === 'Enter') joinRef.current?.click();
          }}
        />
        <button ref={joinRef} className="secondary" onClick={join} disabled={panel.joining}>
          {words.enter.join}
        </button>
      </div>
      {/* Выключатель для этого сайта. Если сайт уже выключен, даём кнопку
          вернуть показ насовсем. */}
      {refused !== null ? (
        <div className="error" role="alert">
          <WarnIcon size={14} />
          {refused.text === undefined ? refused.title : `${refused.title}, ${refused.text}`}
        </div>
      ) : panel.muted ? (
        <button className="mute" onClick={() => panel.unmuteSite()}>
          {words.enter.unmute}
        </button>
      ) : (
        <button className="mute" onClick={() => panel.muteSite()}>
          {words.enter.mute}
        </button>
      )}
    </div>
  );
}
