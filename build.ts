// Сборка расширения: два бандла из одного дерева исходников.
//
// Контент-скрипт инъектируется как КЛАССИЧЕСКИЙ скрипт (ES-модули в
// content_scripts не поддерживаются) — отсюда format iife и запрет на внешние
// импорты в рантайме: всё, что нужно странице, должно оказаться внутри файла.
// Service worker объявлен в манифесте как "type": "module" — ему нужен esm.
//
// Минификация выключена намеренно: ревью Chrome Web Store читает код бандла
// глазами, и файл с исходными именами и отступами проходит проверку заметно
// спокойнее. Комментарии этим НЕ спасаются: бандлер bun'а вырезает обычные
// `//`-комментарии независимо от минификации (переживают только легальные
// `/*! … */`), поэтому все пояснения к синхронизации живут в src/ и в zip для
// стора не попадают. Отдельной опции, чтобы их сохранить, у Bun.build нет.

import { readdirSync, readFileSync, watch } from 'node:fs';
import { cp, rm } from 'node:fs/promises';

const ROOT = import.meta.dir;
const SRC_DIR = `${ROOT}/src`;
const OUT_DIR = `${ROOT}/dist`;
// Готовый к загрузке каталог под Firefox. Собирается по требованию
// (bun run build --firefox), в репозиторий не кладётся: в отличие от dist/,
// который Chrome грузит прямо из корня, это производный артефакт.
const FIREFOX_DIR = `${ROOT}/firefox`;
// Пересборку после правки файла откладываем: редактор успевает записать
// несколько файлов подряд, и каждое сохранение не должно поднимать сборку.
const WATCH_DEBOUNCE_MS = 80;

interface BundleTarget {
  name: string;
  entrypoint: string;
  format: 'iife' | 'esm';
  outfile: string;
}

const TARGETS: BundleTarget[] = [
  {
    name: 'content',
    entrypoint: `${SRC_DIR}/content/index.tsx`,
    format: 'iife',
    outfile: 'content.js'
  },
  {
    name: 'background',
    entrypoint: `${SRC_DIR}/background/index.ts`,
    format: 'esm',
    outfile: 'background.js'
  },
  // Мост в главный мир страницы кинопоиска: читает props React-плеера
  // (пропускаемые фрагменты) и кладёт их в data-атрибут, откуда их забирает
  // контент-скрипт, а ещё зовёт play() и pause() самого плеера по его просьбе.
  // Отдельный бандл, потому что в манифесте он объявлен с
  // "world": "MAIN" — из изолированного мира React-свойства не видны.
  {
    name: 'kp-bridge',
    entrypoint: `${SRC_DIR}/kp-bridge/index.ts`,
    format: 'iife',
    outfile: 'kp-bridge.js'
  },
  // Страница выдачи доступа. Нужна Firefox: там host_permissions при установке
  // не выдаются, а попросить их из фона нельзя — permissions.request работает
  // только из обработчика клика на странице расширения. Обычный скрипт
  // страницы, поэтому iife.
  {
    name: 'onboarding',
    entrypoint: `${SRC_DIR}/onboarding/index.ts`,
    format: 'iife',
    outfile: 'onboarding.js'
  }
];

// Версия из манифеста. Её же видно в chrome://extensions, в заголовке панели
// и в строке диагностики — по ней сразу ясно, та ли сборка сейчас работает.
let version = 'dev';

// Версия в манифесте. Два режима:
//
//   bun run build                — поднять последнее число (рабочая сборка);
//   bun run build --release X.Y.Z — поставить ровно X.Y.Z (сборка для стора).
//
// Автоподъём делается раз на полный прогон, а не на каждую пересборку в watch:
// иначе номер убегал бы на десятки за один вечер правок. А релизный номер
// назначается руками, потому что стор принимает только версию СТРОГО выше уже
// опубликованной — сюда нельзя попасть случайно.
async function setVersion(): Promise<void> {
  const file = `${ROOT}/manifest.json`;
  const manifest = JSON.parse(await Bun.file(file).text()) as Record<string, unknown>;
  const requested = releaseArg();
  if (requested !== null) {
    version = requested;
  } else if (process.argv.includes('--keep-version')) {
    // Перепаковка уже собранного выпуска: номер не трогаем.
    //
    // Обычная сборка (и под Chrome, и под Firefox) номер ПОДНИМАЕТ, и это не
    // случайность — по нему в панели и в логах видно, та ли сборка работает
    // (см. src/shared/build.ts). Поэтому флаг именно явный: он нужен, когда
    // пакет пересобирают под второй браузер уже после того, как номер выдан.
    version = String(manifest.version ?? '0.0.0');
  } else {
    const parts = String(manifest.version ?? '0.0.0').split('.').map((n) => Number(n) || 0);
    while (parts.length < 3) parts.push(0);
    parts[parts.length - 1] += 1;
    version = parts.join('.');
  }
  manifest.version = version;
  checkStoreLimits(manifest, 'chrome');
  await Bun.write(file, `${JSON.stringify(manifest, null, 2)}\n`);
  console.info(`[build] версия ${version}${requested === null ? '' : ' (релиз)'}`);
}

// --release 3.1.0 — только «цифры через точку», чтобы опечатка не уехала в стор
// молча: манифест такого не примет, а узнать об этом на загрузке дороже.
function releaseArg(): string | null {
  const at = process.argv.indexOf('--release');
  if (at < 0) return null;
  const value = process.argv[at + 1] ?? '';
  if (!/^\d+(\.\d+){1,3}$/.test(value)) {
    console.error(`[build] --release ожидает версию вида 3.1.0, получено: «${value}»`);
    process.exit(1);
  }
  return value;
}

// ---------- Firefox ----------
//
// Второй манифест НЕ пишется руками, а выводится из основного: два файла с
// одним и тем же списком прав и матчей разъехались бы на первой же правке.
//
// Отличий ровно три, и все в манифесте — код общий:
//
//   • background. MV3 у Firefox работает через event page, ключа
//     service_worker он не понимает. Бандл фона и так собирается в esm, так
//     что меняется только форма записи;
//   • browser_specific_settings.gecko. Без id Firefox расширение не установит.
//     Про strict_min_version — ниже, у самой константы;
//   • minimum_chrome_version Firefox не понимает — выбрасываем.
//
// Чего этот вывод НЕ чинит: у Firefox host_permissions выдаются не при
// установке, а человеком через меню расширения. Расширение это переживает — на
// отсутствие прав оно и так вешает «!» на иконку и просит их по клику
// (src/background/permissions/site-access.ts), — но на Кинопоиске первый раз
// придётся разрешить руками.
const GECKO_ID = 'kino-together@mirix.tv';
// Нижняя граница определяется не тем, что расширению нужно, а самым молодым
// ключом манифеста.
//
// Расширению хватило бы 128: с неё у content_scripts работает "world": "MAIN",
// без которого мост к плееру Кинопоиска (src/kp-bridge) не прочитает
// пропускаемые фрагменты. Но data_collection_permissions (см. ниже) понимается
// только с 140 на десктопе и с 142 на Android, а на версиях ниже он молча
// игнорируется — то есть там расширение отправляло бы ровно те же данные, но
// уже без объявления. Планка стоит по ключу, чтобы такого окна не было.
//
// Чем это оплачено: Firefox 128–139 остаётся без обновлений. Практически это
// никого не задевает — ESR 128 своё отжил, его сменил ESR 140.
const GECKO_MIN_VERSION = '140.0';
const GECKO_ANDROID_MIN_VERSION = '142.0';
// Версии, с которых ключ вообще существует. Держим отдельными числами рядом с
// минимумами: связь между ними неочевидна, и если минимум когда-нибудь опустят
// обратно (скажем, ради ESR), сборка должна сказать об этом вслух.
const DATA_COLLECTION_SINCE = 140;
const DATA_COLLECTION_SINCE_ANDROID = 142;
// Название в AMO своё, там оно короче, чем разрешает Chrome. Оба лежат рядом в _locales.
const GECKO_NAME = '__MSG_nameFirefox__';

// AMO требует объявить сбор данных явно, иначе загрузка падает с
// «The "data_collection_permissions" property is missing».
//
// Объявляем по ФАКТУ того, что уходит на wss://kino.mirix.tv (см. socket-url.ts
// и protocol.ts → ClientSetContent/ClientPing):
//
//   • browsingActivity — адрес просматриваемой страницы и адреса фреймов плеера;
//   • websiteContent — заголовок страницы, номер серии, озвучка и название плеера;
//   • websiteActivity — позиция, статус воспроизведения и признак рекламы;
//   • personallyIdentifyingInfo — имя, которое человек ввёл сам.
//
// Чего тут НЕТ и почему: аналитики и телеметрии в расширении нет вовсе, поэтому
// technicalAndInteraction не заявлен. Место кнопки и список выключенных сайтов
// лежат в chrome.storage.local и наружу не уходят — это не сбор.
const GECKO_DATA_COLLECTION = {
  required: [
    'browsingActivity',
    'websiteContent',
    'websiteActivity',
    'personallyIdentifyingInfo'
  ]
};

// Стор молча не прощает длинные поля: загрузка падает с «/name must NOT have
// more than 45 characters», причём уже после сборки и упаковки. Проверяем на
// сборке, чтобы узнавать об этом здесь, а не в форме загрузки.
//
// Название и описание лежат в _locales, по файлу на язык. По этим же папкам
// магазины понимают, на каких языках делать страницу расширения.
const LOCALES_DIR = `${ROOT}/_locales`;
const MAX_LENGTH = { name: { chrome: 75, firefox: 45 }, description: { chrome: 132, firefox: 132 } };

function checkStoreLimits(manifest: Record<string, unknown>, target: 'chrome' | 'firefox'): void {
  for (const lang of readdirSync(LOCALES_DIR)) {
    const messages = JSON.parse(readFileSync(`${LOCALES_DIR}/${lang}/messages.json`, 'utf8')) as Record<string, { message: string }>;
    for (const [field, limits] of Object.entries(MAX_LENGTH)) {
      const key = /^__MSG_(\w+)__$/u.exec(String(manifest[field]))?.[1] ?? '';
      const text = messages[key]?.message ?? '';
      const limit = limits[target];
      if (text !== '' && text.length <= limit) continue;
      console.error(`[build] ${target}, ${lang}: ${field} — ${text.length} символов при лимите ${limit}\n        «${text}»`);
      process.exit(1);
    }
  }
}

// Ключ, которого на заявленной версии ещё нет, — это не «шумный линтер», а
// объявление, которое там не читается. Сверяем на сборке: разъехаться минимум и
// требование ключа могут только молча.
function checkGeckoMinVersions(): void {
  const bounds: Array<[string, string, number]> = [
    ['gecko', GECKO_MIN_VERSION, DATA_COLLECTION_SINCE],
    ['gecko_android', GECKO_ANDROID_MIN_VERSION, DATA_COLLECTION_SINCE_ANDROID]
  ];
  for (const [key, min, since] of bounds) {
    const major = Number(min.split('.')[0]);
    if (Number.isFinite(major) && major >= since) continue;
    console.error(
      `[build] firefox: ${key}.strict_min_version = ${min}, ` +
      `а data_collection_permissions понимается только с ${since}.\n` +
      `        На версиях ниже ключ игнорируется — данные уходят без объявления.`
    );
    process.exit(1);
  }
}

function firefoxManifest(manifest: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...manifest };
  const background = manifest.background as Record<string, unknown> | undefined;
  const worker = typeof background?.service_worker === 'string' ? background.service_worker : '';
  out.background = { scripts: [worker], type: 'module' };
  checkGeckoMinVersions();
  out.browser_specific_settings = {
    gecko: {
      id: GECKO_ID,
      strict_min_version: GECKO_MIN_VERSION,
      data_collection_permissions: GECKO_DATA_COLLECTION
    },
    // Android считается совместимым по умолчанию, и минимум туда наследуется от
    // gecko. Планка там своя (ключ приехал на две версии позже), поэтому её
    // приходится задавать отдельно — иначе AMO ругается уже на Android.
    gecko_android: { strict_min_version: GECKO_ANDROID_MIN_VERSION }
  };
  out.name = GECKO_NAME;
  delete out.minimum_chrome_version;
  checkStoreLimits(out, 'firefox');
  return out;
}

// Самодостаточный каталог: манифест плюс те же dist/, icons/ и _locales/, что
// грузит Chrome. Его можно указать в about:debugging и им же паковать зип для AMO.
async function emitFirefox(): Promise<void> {
  const manifest = JSON.parse(await Bun.file(`${ROOT}/manifest.json`).text()) as Record<string, unknown>;
  await rm(FIREFOX_DIR, { recursive: true, force: true });
  await Bun.write(
    `${FIREFOX_DIR}/manifest.json`,
    `${JSON.stringify(firefoxManifest(manifest), null, 2)}\n`
  );
  await cp(OUT_DIR, `${FIREFOX_DIR}/dist`, { recursive: true });
  await cp(`${ROOT}/icons`, `${FIREFOX_DIR}/icons`, { recursive: true });
  await cp(LOCALES_DIR, `${FIREFOX_DIR}/_locales`, { recursive: true });
  console.info(`[build] firefox/ готов (about:debugging → загрузить временное дополнение)`);
}

async function buildTarget(target: BundleTarget): Promise<boolean> {
  try {
    const result = await Bun.build({
      entrypoints: [target.entrypoint],
      outdir: OUT_DIR,
      naming: target.outfile,
      format: target.format,
      target: 'browser',
      minify: false,
      sourcemap: 'none',
      // React смотрит на process.env.NODE_ENV, а никакого process на странице
      // сайта нет — значение подставляем на сборке.
      //
      // Версия уходит внутрь бандла. Звучит мелочью, но именно её отсутствие
      // стоило нескольких кругов разбора: логи присылали со старой сборки
      // (кнопка ↻ в chrome://extensions НЕ перевнедряет контент-скрипт в уже
      // открытые вкладки, нужна перезагрузка страницы), и понять это по
      // содержимому лога было нечем.
      define: {
        'process.env.NODE_ENV': '"production"',
        __BUILD_VERSION__: JSON.stringify(version)
      },
      throw: false
    });
    for (const log of result.logs) console.error(String(log));
    if (!result.success) return false;
    const bytes = result.outputs.reduce((sum, output) => sum + output.size, 0);
    console.info(`[build] ${target.outfile} (${target.format}) — ${Math.round(bytes / 1024)} КБ`);
    return true;
  } catch (error) {
    console.error(`[build] ${target.name} упал:`, error);
    return false;
  }
}

async function buildAll(): Promise<boolean> {
  let ok = true;
  for (const target of TARGETS) {
    if (!await buildTarget(target)) ok = false;
  }
  return ok;
}

// Разметка страницы выдачи доступа — обычный файл, бандлер её не трогает.
async function copyPages(): Promise<void> {
  await Bun.write(
    `${OUT_DIR}/onboarding.html`,
    await Bun.file(`${SRC_DIR}/onboarding/index.html`).text()
  );
}

async function runOnce(): Promise<void> {
  // Версия и проверка лимитов ПЕРЕД чисткой dist: если поле не влезло в стор,
  // сборка обрывается, и каталог не должен остаться пустым.
  await setVersion();
  await rm(OUT_DIR, { recursive: true, force: true });
  if (!await buildAll()) process.exit(1);
  await copyPages();
  // Каталог под Firefox собирается из того же dist/ и того же манифеста, что
  // и сборка под Chrome, — значит разойтись они не могут.
  if (process.argv.includes('--firefox')) await emitFirefox();
}

function runWatch(): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  watch(SRC_DIR, { recursive: true }, () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void buildAll().then(copyPages);
    }, WATCH_DEBOUNCE_MS);
  });
  console.info(`[build] слежу за ${SRC_DIR}`);
}

await runOnce();
if (process.argv.includes('--watch')) runWatch();
