import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const distDirectory = dirname(require.resolve('@nuxt/ui'))
const { version } = JSON.parse(readFileSync(join(distDirectory, '../package.json'), 'utf8'))

if (version === '2.21.1') {
  const table = join(distDirectory, 'runtime/components/data/Table.vue')
  const source = readFileSync(table, 'utf8')
  // Table.vue uses a plain JavaScript script block, so its template must use JavaScript syntax.
  const annotated = ':change="(ev: boolean) => onChangeCheckbox(ev, row)"'
  const unannotated = ':change="(ev) => onChangeCheckbox(ev, row)"'

  if (source.includes(annotated)) {
    writeFileSync(table, source.replace(annotated, unannotated))
  } else if (!source.includes(unannotated)) {
    throw new Error(`Unexpected Nuxt UI ${version} table template: ${table}`)
  }
}
