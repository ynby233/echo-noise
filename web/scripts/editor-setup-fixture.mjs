import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { parse, compileScript } from '@vue/compiler-sfc'
import ts from 'typescript'

const require = createRequire(import.meta.url)
export const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
export const load = (source, dependencies, globals) => {
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText
  const exports = {}
  new Function('exports', 'require', ...Object.keys(globals), js)(exports, path => {
    if (Object.hasOwn(dependencies, path)) return dependencies[path]
    if (path.startsWith('@tiptap/')) return require(path)
    if (path.endsWith('.vue')) return {}
    throw Error(`Missing composer fixture dependency ${path}`)
  }, ...Object.values(globals))
  return exports
}

export function setupSource(filename) {
  const source = read(`../components/index/${filename}`)
  const { descriptor } = parse(source, { filename })
  return compileScript(descriptor, { id: 'editor-fixture' }).content
}
