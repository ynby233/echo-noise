import assert from 'node:assert/strict'
import fixture from './note-editor-browser-fixture.cjs'

const { withEditorSite, readDraft } = fixture
const trackID = 'local-track_42'
const music = `[♫ 音乐 标题 — 歌手](/music/notes/${trackID})`
const source = `上文 ${music} 下文\n\n[普通链接](https://example.com)\n\n\`${music}\`\n\n\`\`\`text\n${music}\n\`\`\``
const publicMusic = { source: 'local', revision: 'test', tracks: [], frontendSettings: {
  musicEnabled: true, musicSource: 'local', musicPosition: 'bottom-left', musicTheme: 'light',
  musicLyric: false, musicAutoplay: false, musicDefaultMinimized: true, musicEmbed: false, musicHideOnMobile: false,
} }
await withEditorSite(visit => visit(source, async (page, editor) => {
  const marker = editor.locator('[data-note-music-href]')
  await marker.waitFor()
  assert.equal(await marker.count(), 1, 'code samples remain literal')
  assert.equal(await marker.getAttribute('contenteditable'), 'false')
  assert.equal(await marker.getAttribute('data-attachment-source'), music)
  const activate = async action => {
    const [request] = await Promise.all([page.waitForRequest(req => new URL(req.url()).pathname === `/api/music/preview/${trackID}`), action()])
    assert.equal(new URL(request.url()).search, '', 'draft playback needs no published message ID')
    assert.equal(new URL(page.url()).pathname, '/')
  }
  await activate(() => marker.click())
  assert.equal(await readDraft(page), source, 'playback does not edit the draft')
  await page.getByRole('button', { name: '预览', exact: true }).click()
  const preview = page.locator('.note-workspace .markdown-preview')
  await activate(() => preview.getByRole('button', { name: /点击试听/ }).click())
  assert.equal(await preview.getByRole('link', { name: '普通链接' }).getAttribute('href'), 'https://example.com')
  await page.getByRole('button', { name: '继续编辑', exact: true }).click()
  await editor.focus()
  await marker.evaluate(el => {
    const sel = window.getSelection()
    sel.collapse(el.parentNode, Array.from(el.parentNode.childNodes).indexOf(el) + 1)
    document.dispatchEvent(new Event('selectionchange'))
  })
  await page.keyboard.press('Backspace')
  assert.equal(await marker.count(), 0)
  const removed = await readDraft(page)
  assert.equal(removed.split(music).length - 1, 2, 'only the two code examples retain the marker source')
  assert.match(removed, /https:\/\/example.com/)
  await page.keyboard.press('Control+z')
  await marker.waitFor()
  assert.equal(await readDraft(page), source, 'undo restores the original marker, URL and surrounding text')
}, async page => {
  await page.route('**/api/music/public', route => route.fulfill({ json: { code: 1, data: publicMusic } }))
  await page.route(`**/api/music/preview/${trackID}`, route => route.fulfill({ json: { code: 0, msg: '试听资源暂不可用' } }))
}))
console.log('Draft music activation, preview, code exclusion, atomic deletion and undo passed')
