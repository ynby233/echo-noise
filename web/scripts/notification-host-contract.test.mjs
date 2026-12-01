import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const read = (path) => readFile(join(webRoot, path), 'utf8')
const app = await read('app.vue')
const standaloneHost = /<(?:UToaster|UNotifications|Notification)\b/

assert.equal(app.match(/<UApp\b/g)?.length, 1, 'the application shell must mount one provider')
assert.match(app, /<UApp>\s*<NuxtPage\s*\/>[\s\S]*?<\/UApp>/, 'all pages must share the provider toaster')
assert.doesNotMatch(app, standaloneHost, 'UApp already mounts the toast viewport')

for (const dir of ['components', 'pages']) {
  const files = await readdir(join(webRoot, dir), { recursive: true })
  for (const file of files.filter(file => file.endsWith('.vue'))) {
    const path = join(dir, file)
    const source = await read(path)
    assert.doesNotMatch(source, /<UApp\b/, `${path} must share the application provider`)
    assert.doesNotMatch(source, standaloneHost, `${path} must share the global toast viewport`)
  }
}

console.log('notification host contract checks passed')
