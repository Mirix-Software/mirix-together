// Проверка: собранный dist/ соответствует исходникам.
//
// Зачем. Бандлы лежат в репозитории, потому что именно их грузит Chrome и
// именно они уезжают в zip для стора. Значит забытая пересборка — это когда
// человек проверяет одну версию, а в стор отправляется другая. Поймать это
// должен CI, а не пользователь.
//
// Как. Считаем отпечатки того, что закоммичено, пересобираем РОВНО ту версию,
// что стоит в манифесте (--release не трогает номер, обычный build поднял бы
// патч), и требуем совпадения байт в байт. Сборка воспроизводима при том же
// bun, поэтому расхождение означает ровно одно: dist забыли пересобрать.
//
// Пересборка идёт поверх рабочего каталога. Если dist был свежий, файлы не
// изменятся вовсе; если нет — их и надо было пересобрать.
//
// Запуск: bun run scripts/check-bundle.ts

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, rmSync } from 'node:fs';

// Держать в одной версии с .github/workflows/ci.yml и packageManager в package.json:
// разные минорные/патч-версии bun могут по-разному трансформировать CJS-обёртки React.
const PINNED_BUN = '1.5.0';
if (Bun.version !== PINNED_BUN) {
  console.error(
    `[проверка] нужен bun ${PINNED_BUN}, сейчас ${Bun.version}: ` +
    'другой bun даёт другой dist/content.js'
  );
  process.exit(1);
}

const TRACKED = () => ['manifest.json', ...readdirSync('dist').map((f) => `dist/${f}`)].sort();

function fingerprints(): Map<string, string> {
  const out = new Map<string, string>();
  for (const file of TRACKED()) {
    out.set(file, createHash('sha256').update(readFileSync(file)).digest('hex'));
  }
  return out;
}

const version = JSON.parse(readFileSync('manifest.json', 'utf8')).version as string;
console.info(`[проверка] манифест обещает ${version} (bun ${Bun.version})`);

const before = fingerprints();

const build = Bun.spawnSync(['bun', 'run', 'build.ts', '--release', version, '--firefox'], {
  stdout: 'inherit',
  stderr: 'inherit'
});
if (build.exitCode !== 0) {
  console.error('[проверка] сборка не прошла');
  process.exit(1);
}

// Проверяем, что манифест для Firefox тоже валиден и содержит обязательные поля AMO.
try {
  const ff = JSON.parse(readFileSync('firefox/manifest.json', 'utf8')) as {
    browser_specific_settings?: {
      gecko?: { id?: string; data_collection_permissions?: { required?: string[] } };
    };
  };
  const gecko = ff.browser_specific_settings?.gecko;
  if (!gecko?.id || !Array.isArray(gecko.data_collection_permissions?.required)) {
    console.error('[проверка] firefox/manifest.json не содержит обязательные поля gecko');
    process.exit(1);
  }
} finally {
  rmSync('firefox', { recursive: true, force: true });
}

const after = fingerprints();

const changed: string[] = [];
for (const file of new Set([...before.keys(), ...after.keys()])) {
  if (before.get(file) !== after.get(file)) changed.push(file);
}

if (changed.length > 0) {
  console.error('[проверка] dist разошёлся с исходниками — пересобери и закоммить:');
  console.error(`  bun run build --release ${version}`);
  for (const file of changed.sort()) {
    const was = before.get(file) ?? '(не было)';
    const now = after.get(file) ?? '(исчез)';
    console.error(`  ${file}: ${was.slice(0, 12)} → ${now.slice(0, 12)}`);
  }
  process.exit(1);
}

console.info(`[проверка] dist соответствует исходникам (${after.size} файлов)`);
