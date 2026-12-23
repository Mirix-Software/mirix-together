// Прогон всех сценариев. bun run model/run.ts [часть имени] [сколько процентов зёрен]
// Сеансы идут в дочернем процессе, а этот следит за его памятью. Зависший сеанс изнутри не остановить.
// После каждого сеанса остаются только его числа и зерно, подробности даёт повтор через model/try.ts.
import { all } from './scenarios/all'
import type { Numbers, Scenario } from './scenarios/common'
import { checkMemory, mb, MEMORY_LIMIT } from './world/sim'

const args = process.argv.slice(2)
if (process.send) {
  await work().catch(error => {
    console.log(`\nОСТАНОВЛЕНО. ${error instanceof Error ? error.message : error}`)
    process.exit(1)
  })
}
else process.exit(await watch())

/** Гоняет дочерний процесс и убивает его, если тот перерос предел. */
async function watch(): Promise<number> {
  let now = 'старт'
  const child = Bun.spawn(['bun', 'run', import.meta.path, ...args], {
    stdio: ['ignore', 'inherit', 'inherit'],
    ipc: message => void (now = String(message)),
  })
  const stop = () => child.kill('SIGKILL')
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  process.on('exit', stop)
  while (child.exitCode === null && child.signalCode === null) {
    await Promise.race([child.exited, Bun.sleep(100)])
    const used = Number(Bun.spawnSync(['ps', '-o', 'rss=', '-p', String(child.pid)]).stdout.toString()) * 1024
    if (used > MEMORY_LIMIT) {
      stop()
      console.log(`\nОСТАНОВЛЕНО. Память ${mb(used)} МБ, предел ${mb(MEMORY_LIMIT)} МБ. ${now}`)
      return 1
    }
  }
  return child.exitCode ?? 1
}

async function work(): Promise<void> {
  const [filter = '', percent] = args
  const first = Number(process.env.MIRIX_SEED ?? 1)
  let failed = 0
  for (const scenario of all) {
    if (!scenario.name.includes(filter)) continue
    const seeds = percent ? Math.ceil((scenario.seeds * Number(percent)) / 100) : scenario.seeds
    const results: Numbers[] = []
    const errors: string[] = []
    for (let seed = first; seed < first + seeds; seed++) {
      const where = `Сценарий «${scenario.name}», зерно ${seed}`
      process.send!(where)
      await Bun.sleep(0)
      try {
        results.push(await scenario.run(seed))
      } catch (error) {
        errors.push(`    зерно ${seed}: ${error instanceof Error ? error.message : error}`)
      }
      // Мир сеанса больше не нужен. Без паузы сборщик мусора до него не доходит.
      await Bun.sleep(0)
      Bun.gc(false)
      checkMemory(where)
    }
    failed += print(scenario, results, errors, seeds)
  }
  const memory = mb(process.memoryUsage().rss)
  console.log(`\n${failed ? `Не уложились ${failed}` : 'Все числа в пределах'}. Память в конце ${memory} МБ`)
  process.exit(failed ? 1 : 0)
}

function print(scenario: Scenario, results: Numbers[], errors: string[], seeds: number): number {
  let failed = errors.length ? 1 : 0
  console.log(`\n${errors.length ? 'НЕТ ' : 'да  '}${scenario.name}, ${seeds - errors.length} из ${seeds}`)
  for (const [name, limit] of Object.entries(scenario.limits)) {
    const values = results.map(result => result[name]!).sort((a, b) => a - b)
    if (!values.length) continue
    const middle = values[Math.floor(values.length / 2)]!
    const high = values[Math.min(values.length - 1, Math.floor(values.length * 0.95))]!
    const worst = values.at(-1)!
    const ok = (limit.usual === undefined || middle <= limit.usual) && (limit.worst === undefined || worst <= limit.worst)
    if (!ok) failed++
    if (limit.usual === undefined && limit.worst === undefined) {
      console.log(`    ${name.padEnd(34)} всего ${values.reduce((sum, value) => sum + value, 0)}`)
      continue
    }
    const goal = [limit.usual !== undefined && `обычно ${limit.usual}`, limit.worst !== undefined && `худший ${limit.worst}`]
    console.log(
      `  ${ok ? ' ' : '!'} ${name.padEnd(34)} обычно ${show(middle)}  95 % ${show(high)}  худший ${show(worst)}  нужно ${goal.filter(Boolean).join(', ')}`,
    )
  }
  errors.slice(0, 3).forEach(line => console.log(line))
  return failed
}

function show(value: number): string {
  return (Math.abs(value) < 10 ? value.toFixed(3) : value.toFixed(0)).padStart(7)
}
