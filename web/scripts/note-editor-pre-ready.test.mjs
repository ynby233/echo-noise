import assert from 'node:assert/strict'
import { createComposer } from './composer-fixture.mjs'

const { form, storage, mounted, dispose } = createComposer()
const key = 'addform_draft_v1'
try {
  storage.set(key, JSON.stringify({ content: '已有草稿', visibility: 'private' }))
  for (const callback of mounted) await callback()
  const one = '\n[文件附件：first.txt](/api/files/first.txt)\n'
  const two = '\n[图片附件：second.png](/api/images/second.png)\n'
  form.handleImageHostingSuccess(one)
  form.handleImageHostingSuccess(two)
  assert.equal(form.isEditorLoading.value, true)
  const expected = `已有草稿${one}${two}`
  assert.equal(form.MessageContent.value, expected, 'uploads completing before mount extend the restored draft in order')
  assert(form.saveDraft())
  assert.equal(JSON.parse(storage.get(key)).content, expected)
  assert.equal(JSON.parse(storage.get(key)).visibility, 'private')

  let liveValue = form.MessageContent.value
  form.noteEditor.value = { getValue: () => liveValue, clear: () => { liveValue = '' } }
  form.onEditorReady()
  form.onEditorReady()
  assert.equal(form.isEditorLoading.value, false)
  assert.equal(form.syncContentFromEditor(), expected, 'ready does not replay uploads already included in the model')
  form.clearForm()
  assert.equal(form.syncContentFromEditor(), '')
  assert.equal(storage.has(key), false)
} finally { dispose() }
console.log('Composer pre-ready restore, ordered attachment insertion, and clear passed')
