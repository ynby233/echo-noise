import assert from 'node:assert/strict'
import { createModel } from './note-editor-model-fixture.mjs'

for (const [kind, markdown, expected] of [
  ['taskList', '- [ ] 待办\n- [x] 完成', /[-*] \[ \] 待办\n[-*] \[x\] 完成/i],
  ['orderedList', '1. 第一项\n2. 第二项', /1\. 第一项\n2\. 第二项/],
  ['bulletList', '- 第一项\n- 第二项', /[-*] 第一项\n[-*] 第二项/],
  ['blockquote', '> 引用', /> 引用/],
]) {
  const editor = createModel(`上文\n\n${markdown}\n\n下文`)
  try {
    assert.equal(editor.state.doc.child(1).type.name, kind)
    editor.commands.insertContent({ type: 'text', text: '修改' })
    const output = editor.getMarkdown()
    assert.match(output, /^修改上文\n\n/)
    assert.match(output, expected)
    assert.match(output, /\n\n下文$/)
    assert.deepEqual(editor.schema.nodeFromJSON(editor.markdown.parse(output)).toJSON(), editor.state.doc.toJSON())
  } finally { editor.destroy() }
}
console.log('Formatted blocks retain their Markdown structure after a model edit')
