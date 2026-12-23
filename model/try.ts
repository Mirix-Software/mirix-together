// Один сценарий с журналом, чтобы разбирать неудачи руками. bun run model/try.ts <часть имени> <зерно> [строк журнала]
import { all } from './scenarios/all'
import { Stage } from './world/stage'

const [name = '', seed = '1', lines = '60'] = process.argv.slice(2)
const scenario = all.find(one => one.name.includes(name))!
let stage: Stage | null = null
const gather = Stage.prototype.gather
Stage.prototype.gather = function (this: Stage, url: string) {
  stage = this
  return gather.call(this, url)
}
try {
  console.log(scenario.name, await scenario.run(Number(seed)))
} catch (error) {
  console.log(String(error))
}
if (stage) console.log((stage as Stage).journal(Number(lines)))
