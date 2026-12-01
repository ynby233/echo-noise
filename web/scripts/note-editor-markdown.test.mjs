import assert from 'node:assert/strict'
import { createModel } from './note-editor-model-fixture.mjs'

// Companion to note-editor-markdown.browser.mjs for the default Node suite.
// Exercise old persisted spellings and neighboring nodes across editor reloads.
const legacy = '<!-- 附件图片(编辑时可删除) -->\n![附件图片](/api/images/p.png)\n<!-- 附件图片结束 -->'
const mixedEndings = '<!-- first\r\n  second\nthird --> + <audio controls\r\n  preload="none">\n<source src="/api/audio/v.ogg" />\r\n</audio>'
const table = '| one | two |\n| --- | --- |\n| <br />[文件附件：A\\|B](</api/files/A  B>)<br /> | x |'
const fixtures = [
  legacy,
  mixedEndings,
  `[音频附件：v](<https://old.example/api/audio/MiXeD%2Fv.ogg?x=1&X=2>)\n\n\n${legacy}`,
  `${table}\n<!-- note-table-widths: 0,153 -->`,
  `${table}\n\n<!-- future-note-data: 1,2 -->`,
  '```html\n<!-- note-table-widths: 0,153 -->\n\n\n<br />\n```',
  'a\n\n\u00a0\n\n\n\nb\n\n',
  '- [ ] [音频附件：声音](</api/audio/A  B.ogg>)\n- [x] **完成**',
]
for (const content of fixtures) {
  const editor = createModel(content)
  try {
    const serialized = editor.getMarkdown()
    assert.equal(serialized, content)
    editor.commands.setContent(serialized, { contentType: 'markdown' })
    assert.equal(editor.getMarkdown(), content)
  } finally {
    editor.destroy()
  }
}
console.log('Note editor stored Markdown compatibility tests passed')
