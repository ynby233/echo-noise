import assert from 'node:assert/strict'
import * as Vue from 'vue'
import { load, setupSource } from './editor-setup-fixture.mjs'
import { createModel, noteModel } from './note-editor-model-fixture.mjs'

const destroyed = []
const scope = Vue.effectScope()
const props = Vue.reactive({ modelValue: '', theme: 'classic' })
const events = []
let api
const component = load(setupSource('NoteEditor.vue'), {
  vue: { ...Vue, onBeforeUnmount: callback => destroyed.push(callback) },
  '#imports': { useRuntimeConfig: () => ({ public: {} }), useToast: () => ({}) },
  '~/store/user': { useUserStore: () => ({ isLogin: true }) },
  '~/utils/note-editor-extensions': noteModel,
  '~/utils/media-upload': {},
  '~/utils/note-music': {},
}, {}).default
const setup = scope.run(() => component.setup(props, { expose: value => { api = value }, emit: (...args) => events.push(args) }))
const editors = []
async function ready() {
  const editor = createModel(setup.seed.value, ({ editor }) => setup.onMarkdownUpdate(editor.getMarkdown()))
  editors.push(editor)
  // Headless TipTap exposes a working transaction dispatcher, but reports an
  // unmounted view as destroyed. Supply the live host state UEditor exposes.
  setup.host.value = { editor: {
    isDestroyed: false, get state() { return editor.state },
    view: editor.view, schema: editor.schema, markdown: editor.markdown,
  } }
  await Vue.nextTick()
  return editor
}
try {
  const discarded = '[文件附件：cancel.txt](/api/files/cancel.txt)'
  const one = '[文件附件：same.txt](/api/files/one.txt)'
  const two = '[文件附件：same.txt](/api/files/two.txt)'
  api.insertValue(discarded)
  api.clear()
  api.insertValue(one)
  api.insertMD(two)
  props.theme = 'dark'
  const editor = await ready()
  assert.equal(api.getValue(), one + two, 'queued inserts flush in order before readiness and clear cancels earlier inserts')
  assert.deepEqual(events.at(-1), ['ready'])
  assert.equal(editor.getMarkdown(), one + two)
  props.theme = 'classic'
  await Vue.nextTick()
  assert.equal(setup.editor.value.state.doc, editor.state.doc, 'changing theme retains the active document')
  api.setValue('新草稿')
  const fresh = await ready()
  assert.equal(fresh.getMarkdown(), '新草稿', 'a replaced document cannot replay stale inserts')
  assert.equal(events.filter(([event]) => event === 'ready').length, 2)
} finally {
  for (const callback of destroyed) callback()
  scope.stop()
  for (const editor of editors) editor.destroy()
}
console.log('NoteEditor queued inserts, readiness, document replacement and theme retention passed')
