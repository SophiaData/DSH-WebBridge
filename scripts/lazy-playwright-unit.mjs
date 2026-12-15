import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('plugin entry imports without loading playwright-core', () => {
  const indexUrl = pathToFileURL(join(root, 'index.js')).href
  const probe = `
import { registerHooks } from 'node:module'
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'playwright-core' || specifier.startsWith('playwright-core/')) {
      return { url: 'data:text/javascript,' + encodeURIComponent('throw new Error("EAGER_PLAYWRIGHT_IMPORT")'), shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
const mod = await import(${JSON.stringify(indexUrl)})
if (typeof mod.apply !== 'function') throw new Error('plugin apply missing')
console.log('ENTRY_IMPORTED')
`
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { cwd: root, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.match(result.stdout, /ENTRY_IMPORTED/)
})
