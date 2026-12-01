import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const bundle = await build({
  stdin: { contents: `
    export { Editor } from '@tiptap/core'
    export { Markdown } from '@tiptap/markdown'
    export { StarterKit } from '@tiptap/starter-kit'
    export { Image } from '@tiptap/extension-image'
    export * from './utils/note-editor-extensions'
  `, resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
  bundle: true, write: false, format: 'iife', platform: 'browser', globalName: 'fixture',
})
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true })
try {
  const page = await browser.newPage()
  await page.setContent('<main></main>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const file = String.raw`[文件附件：MiX  Résumé \[2\].pdf](<https://old.example/api/files/A%2fb (v2).PDF?X=1&x=2#p> 'Title')`
  const image = '![图片附件：原图](/api/images/photo(2).png)'
  const music = '[♫ 歌曲 — Artist](/music/notes/track_42)'
  const comment = '<!--NoTe   marker &x;-->'
  const media = `<video controls data-caption='one  two' src="/api/video/a%2fb"></video>`
  const cell = `<br />前 ${file} 中 **重点** ${image} ${comment} ${music} 后<BR/>`
  const table = `| 标题 | width |\n| :--- | ---: |\n| ${cell} | a\\|b |`
  const result = await page.evaluate(({ table, media, comment }) => {
    const { Editor, Markdown, StarterKit, Image, noteEditorExtensions, noteEditorStarterKit, createNoteEditorMarkdownOptions } = fixture
    const mount = content => {
      const element = document.querySelector('main').appendChild(document.createElement('div'))
      return new Editor({ element, content, contentType: 'markdown', extensions: [
        Markdown.configure(createNoteEditorMarkdownOptions()), StarterKit.configure(noteEditorStarterKit),
        Image.configure({ inline: true }), ...noteEditorExtensions,
      ] })
    }
    const formatted = '# 标题\n\n> 引用\n\n- [x] 完成\n- [ ] 待办\n\n1. 列表\n\n```html\n<br />\n\n\n<!--code-->\n```'
    const editor = mount(`${formatted}\n\n${table}\n\n\n${media}\n\n\u00a0\n\n${comment}\n\n末尾`)
    const dom = editor.view.dom
    const td = dom.querySelector('td')
    const cellOrder = [...td.querySelector('p').childNodes].map(el => el.nodeName)
    const attachments = [...td.querySelectorAll('[data-attachment-source]')].map(el => el.dataset.attachmentSource)
    const musicControl = td.querySelector('[data-note-music-href]')
    const accessible = [musicControl.getAttribute('role'), musicControl.tabIndex, musicControl.getAttribute('aria-label'), td.querySelectorAll('[role=button]').length]
    const formats = ['h1', 'blockquote p', 'li[data-checked="true"]', 'li[data-checked="false"]', 'ol li', 'pre code'].map(sel => !!dom.querySelector(sel))
    const widths = editor.state.tr
    editor.state.doc.descendants((node, pos) => {
      if (node.type.spec.tableRole === 'header_cell' || node.type.spec.tableRole === 'cell') {
        const first = node.attrs.align === 'left'
        widths.setNodeMarkup(pos, undefined, { ...node.attrs, colwidth: [first ? 181 : 93] })
      }
    })
    editor.view.dispatch(widths)
    const tail = editor.state.doc.content.size - 1
    editor.view.dispatch(editor.state.tr.insertText('!', tail))
    const saved = editor.getMarkdown()
    const reopened = mount(saved)
    const reloaded = reopened.getMarkdown()
    const restored = [...reopened.view.dom.querySelectorAll('col')].map(el => el.style.width)
    const cases = ['', 'a\nb', 'a\n\n\nb', '# a\n\n\n\nb', '\n\na\n\n', 'a\n\n&nbsp;\n\nb', '<br />前<!--x-->后<BR/>',
      '<!-- 附件图片(编辑时可删除) -->\n![附件图片](/api/images/foo.png)\n<!-- 附件图片结束 -->',
      '<figure><audio controls><source src="/a.ogg" /></audio></figure>', '- [x] [文件附件：a](</api/files/A  B>)']
    const blanks = cases.map(s => { reopened.commands.setContent(s, { contentType: 'markdown' }); return [s, reopened.getMarkdown()] })
    reopened.destroy()
    editor.destroy()
    return { cellOrder, attachments, accessible, formats, saved, reloaded, restored, blanks }
  }, { table, media, comment })
  assert.deepEqual(result.attachments, [file, image, music])
  assert.deepEqual(result.accessible, ['button', 0, '♫ 歌曲 — Artist，点击试听', 1])
  assert.deepEqual(result.cellOrder.slice(0, 11), ['BR', '#text', 'SPAN', '#text', 'STRONG', '#text', 'SPAN', '#text', 'SPAN', '#text', 'SPAN'])
  assert.ok(result.formats.every(Boolean), JSON.stringify(result.formats))
  assert.ok(result.saved.includes(`${table}\n<!-- note-table-widths: 181,93 -->\n\n\n${media}\n\n\u00a0\n\n${comment}\n\n末尾!`), result.saved)
  assert.match(result.saved, /```html\n<br \/>\n\n\n<!--code-->\n```/)
  assert.equal(result.reloaded, result.saved)
  assert.deepEqual(result.restored, ['181px', '93px'])
  for (const [input, output] of result.blanks) assert.equal(output, input)
  console.log('Mounted note editor Markdown regression tests passed')
} finally {
  await browser.close()
}
