const assert = require('node:assert/strict')
const { withEditorSite, readDraft } = require('./note-editor-browser-fixture.cjs')

const longFile = '[文件附件：这是一个长度超过二十四个字符的长文件名称用于回归测试报告.pdf](/api/files/one.pdf)'
const otherFile = '[文件附件：这是一个长度超过二十四个字符的长文件名称用于另一个测试报告.pdf](/api/files/two.pdf)'
const longAudio = '[音频附件：另一个长度超过二十四个字符的长音频名称用于顺序回归测试.webm](/api/audio/long.webm)'
const cases = [
  ['long-name', longFile],
  ['same-truncated-name-and-mixed', `前${longFile}中${otherFile}后${longAudio}末[文件附件：short.txt](/api/files/short.txt)`],
  ['same-name-different-url', '[文件附件：same.txt](/api/files/one.txt)中[文件附件：same.txt](/api/files/two.txt)'],
  ['identical-duplicates', `前${longFile}${longFile}后`],
  ['edge-and-inner-breaks', `<br />前${longFile}<br /><br />后${longAudio}<br />`],
  ['image-audio-file', `前[图片附件：image.png](/api/images/image.png)中${longAudio}后${longFile}`],
]

// Select the whole cell, including inline atoms and leading/trailing breaks.
// All mutations go through the browser keyboard and the mounted editor.
async function replaceCell(page, cell, text) {
  await cell.click()
  await cell.evaluate(cell => {
    const range = document.createRange()
    range.selectNodeContents(cell.querySelector('p'))
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    document.dispatchEvent(new Event('selectionchange'))
  })
  await page.keyboard.insertText(text)
}

withEditorSite(async visit => {
  for (const [name, value] of cases) {
    const source = `| 类型 | 内容 |\n| --- | --- |\n| 附件 | ${value} |`
    await visit(source, async (page, editor) => {
      const first = editor.getByRole('cell').nth(0)
      const second = editor.getByRole('cell').nth(1)
      const sources = [...value.matchAll(/\[[^\]]+\]\([^)]+\)/g)].map(match => match[0])
      const markerSources = () => second.locator('[data-attachment-source]').evaluateAll(nodes => nodes.map(node => node.dataset.attachmentSource))
      await first.waitFor()
      assert.deepEqual(await markerSources(), sources, `${name}: inline markers in native cell order`)
      await replaceCell(page, first, '原位修改')
      const direct = source.replace('| 附件 |', '| 原位修改 |')
      assert.equal(await readDraft(page), direct, `${name}: direct native edit preserves all attachment bytes`)
      await page.keyboard.press('Tab')
      assert(await second.evaluate(cell => cell.contains(getSelection().anchorNode)), 'Tab moves within the model table')
      const expand = page.getByRole('button', { name: '放大编辑表格', exact: true })
      const dialog = page.getByRole('dialog', { name: '放大编辑表格', exact: true })
      const close = page.getByRole('button', { name: '收起编辑器', exact: true })
      let expected = direct
      for (let cycle = 0; cycle < 2; cycle++) {
        await expand.click()
        await dialog.getByRole('textbox', { name: '笔记内容' }).waitFor()
        assert.deepEqual(await markerSources(), sources, `${name}: expanded cell keeps marker order`)
        const marker = `放大修改${cycle}`
        await replaceCell(page, first, marker)
        expected = source.replace('| 附件 |', `| ${marker} |`)
        await close.click()
        await dialog.waitFor({ state: 'hidden' })
        assert.equal(await readDraft(page), expected, `${name}: closing expansion preserves current document`)
      }
      await expand.click()
      await replaceCell(page, second, '替换附件')
      const removed = expected.replace(value, '替换附件')
      assert.equal(await readDraft(page), removed, `${name}: replacement removes all old markers`)
      await page.getByRole('button', { name: '撤销', exact: true }).click()
      assert.equal(await readDraft(page), expected, `${name}: undo restores complete ordered markers`)
      await page.getByRole('button', { name: '重做', exact: true }).click()
      await close.click()
      assert.equal(await readDraft(page), removed, `${name}: redo survives dialog close`)
      console.log(`Passed native, expanded, undo and redo: ${name}`)
    })
  }
  await visit('| 左 | 右 |\n| --- | --- |\n| 中国 | 文字 |', async (page, editor) => {
    const header = editor.getByRole('columnheader').first()
    await editor.getByRole('cell').first().click()
    await page.getByRole('button', { name: '放大编辑表格' }).click()
    const box = await header.boundingBox()
    const edge = box.x + box.width - 2
    const y = box.y + box.height / 2
    await page.mouse.move(edge, y)
    await page.mouse.down()
    await page.mouse.move(edge + 65, y, { steps: 5 })
    await page.mouse.up()
    const resized = await readDraft(page)
    assert.match(resized, /<!-- note-table-widths: [1-9]\d*,\d+ -->/, 'resizing an expanded column persists its authored width')
    await page.getByRole('button', { name: '收起编辑器' }).click()
    assert.equal(await readDraft(page), resized)
    await page.reload()
    await page.getByRole('button', { name: '写笔记', exact: true }).click()
    await header.waitFor()
    assert.equal(await readDraft(page), resized, 'column width and cell content survive draft restore')
    console.log('Passed expanded column resize and restored draft width')
  })
  const zip = '[文件附件：archive.zip](/api/files/archive.zip)'
  const voice = '[音频附件：voice.webm](/api/audio/voice.webm)'
  const mediaTable = `| 文件 | 录音 |\n| --- | --- |\n| ${zip} | ${voice} |`
  await visit(mediaTable, async (page, editor) => {
    const marker = source => editor.locator(`[data-attachment-source="${source}"]`)
    const preview = page.getByLabel('附件预览')
    await marker(zip).click()
    const download = preview.getByRole('link', { name: '下载附件：archive.zip' })
    assert.equal(await download.getAttribute('download'), 'archive.zip')
    await preview.getByRole('button', { name: '关闭附件预览' }).click()
    for (const expanded of [false, true]) {
      if (expanded) await page.getByRole('button', { name: '放大编辑表格' }).click()
      await marker(voice).click()
      await preview.locator('.site-attachment-audio__play').waitFor()
      await preview.getByRole('button', { name: '关闭附件预览' }).click()
      assert.equal(await readDraft(page), mediaTable)
    }
    await page.getByRole('button', { name: '收起编辑器' }).click()
  })
  const rows = Array.from({ length: 100 }, (_, index) => `| row-${index} | 保持原文 |`)
  const source = ['| 编号 | 内容 |', '| --- | --- |', ...rows].join('\n')
  const gate = Promise.withResolvers()
  await visit(source, async (page, editor) => {
    const target = editor.getByRole('row').nth(51).getByRole('cell').nth(1)
    const other = editor.getByRole('row').nth(53).getByRole('cell').nth(0)
    await target.click()
    await page.keyboard.press('End')
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: '上传附件', exact: true }).click(),
    ])
    const request = page.waitForRequest(req => req.url().endsWith('/api/attachments/upload'))
    await chooser.setFiles({ name: 'report.pdf', mimeType: 'application/pdf', buffer: Buffer.from('fixture') })
    await request
    await replaceCell(page, other, '切换光标')
    gate.resolve()
    const file = '[文件附件：report.pdf](/api/files/refs/fixture/report.pdf)'
    const marker = target.locator('[data-attachment-source]')
    await marker.waitFor()
    const expected = source.replace(rows[50], `| row-50 | 保持原文${file} |`).replace(rows[52], '| 切换光标 | 保持原文 |')
    assert.equal(await readDraft(page), expected, 'delayed upload lands at the captured cell and leaves every unrelated row intact')
    await marker.click()
    const preview = page.getByLabel('附件预览').getByRole('link', { name: '打开附件：report.pdf' })
    await preview.waitFor()
    assert.match(await preview.getAttribute('href'), /\/api\/files\/refs\/fixture\/report\.pdf$/)
    await page.getByRole('button', { name: '关闭附件预览' }).click()
    assert.equal(await readDraft(page), expected)
  }, page => page.route('**/api/attachments/upload', async route => {
    await gate.promise
    await route.fulfill({ json: { code: 1, data: '/api/files/refs/fixture/report.pdf' } })
  }))
  console.log('Passed delayed upload target, attachment preview and unrelated row preservation')
}).catch(error => { console.error(error); process.exitCode = 1 })
