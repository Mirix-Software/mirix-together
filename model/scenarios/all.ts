import type { Scenario } from './common'
import { chaos } from '../chaos'
import { corners } from './corners'
import { failing } from './failing'
import { network } from './network'
import { pages } from './pages'
import { plain } from './plain'
import { presses } from './presses'
import { selection } from './selection'
import { snow } from './snow'

export const all: Scenario[] = [...presses, ...selection, ...network, ...pages, ...corners, ...failing, ...plain, ...snow, ...chaos]
