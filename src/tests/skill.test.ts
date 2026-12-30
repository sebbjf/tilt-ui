import { expect, test } from 'vitest'

import skill from '../../skills/tilt-ui/SKILL.md?raw'

const components = Object.keys(import.meta.glob('../components/ui/*.tsx'))

test('every component the skill recommends exists', () => {
  const rows = skill.split('\n').filter((line) => line.startsWith('|'))
  const names = rows.flatMap((row) => [...row.split('|')[2]!.matchAll(/`([\w-]+)`/g)].map((m) => m[1]!))
  expect(names.length).toBeGreaterThan(20)
  expect(names.filter((name) => !components.includes(`../components/ui/${name}.tsx`))).toEqual([])
})
