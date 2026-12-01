import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createComposer } from './composer-fixture.mjs'

const { form, posts, store, storage, dispose } = createComposer()
try {
  // A blank-line click followed by an upload can leave the live model newer than the last v-model snapshot.
  const attachment = '[文件附件：note.txt](/api/files/note.txt)'
  let live = attachment
  form.noteEditor.value = { getValue: () => live, clear: () => { live = '' } }
  form.onEditorReady()
  assert(form.saveDraft())
  const pending = form.addMessage()
  await form.addMessage()
  assert.equal(posts.length, 1, 'two submissions while the response is pending issue one request')
  assert.equal(posts[0].path, 'messages')
  assert.equal(posts[0].body.content, attachment)
  assert.equal(form.isPublishing.value, true)
  assert.equal(JSON.parse(storage.get('addform_draft_v1')).content, attachment)
  posts[0].resolve({ code: 0, msg: 'try again' })
  await pending
  assert.equal(form.isPublishing.value, false)
  assert.equal(form.MessageContent.value, attachment)
  assert.equal(JSON.parse(storage.get('addform_draft_v1')).content, attachment)
  live += '\n最新修改'
  const retry = form.addMessage()
  assert.equal(posts.length, 2)
  assert.equal(posts[1].body.content, live, 'retry serializes the current document')
  posts[1].resolve({ code: 1, data: { id: 17, content: live } })
  await retry
  assert.equal(store.messages.length, 1)
  assert.equal(form.isPublishing.value, false)
  assert.equal(live, '')
  assert.equal(storage.has('addform_draft_v1'), false)
} finally { dispose() }

const source = readFileSync(new URL('../components/index/AddForm.vue', import.meta.url), 'utf8')
const button = source.match(/<button\b[^>]*@click="addMessage"[^>]*>/)?.[0]
assert.match(button, /:disabled="isPublishing \|\| isEditorLoading"/)
assert.match(button, /:aria-busy="isPublishing"/)
console.log('Composer single-flight request, failed publish, draft retention and retry passed')
