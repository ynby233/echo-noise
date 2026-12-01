const assert = require('node:assert/strict')
const { withEditorSite, readDraft } = require('./note-editor-browser-fixture.cjs')

withEditorSite(async visit => {
  const { default: manifest } = await import('../node_modules/.cache/nuxt/.nuxt/dist/server/client.manifest.mjs')
  const editorChunk = manifest['components/index/NoteEditor.vue'].file
  const downloads = []
  const posts = []
  const firstResponse = Promise.withResolvers()
  const first = '[文件附件：first.txt](/api/files/first.txt)'
  const second = '[图片附件：second.png](/api/images/second.png)'
  await visit('', async (page, editor) => {
    const publish = page.getByRole('button', { name: '发布', exact: true })
    await page.getByText('正在加载编辑器…', { exact: true }).waitFor()
    assert(await publish.isDisabled())
    await page.locator('#file-input').setInputFiles([
      { name: 'first.txt', mimeType: 'text/plain', buffer: Buffer.from('fixture') },
      { name: 'second.png', mimeType: 'image/png', buffer: Buffer.from('fixture') },
    ])
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('addform_draft_v1'))?.content.includes('second.png'))
    const seeded = await readDraft(page)
    assert.deepEqual(seeded.trim().split(/\n+/), [first, second], 'both pre-ready uploads are persisted in selection order')
    assert.equal(downloads.length, 1)
    await downloads[0].continue()
    await editor.waitFor()
    assert.equal(await readDraft(page), seeded)
    assert.equal(await editor.locator('[data-attachment-source]').count(), 2)
    const pending = page.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname === '/api/messages')
    await publish.evaluate(button => { button.click(); button.click() })
    const post = await pending
    assert.equal(post.postDataJSON().content, seeded.trim())
    const busy = page.getByRole('button', { name: '发布中', exact: true })
    await busy.waitFor()
    assert(await busy.isDisabled())
    assert.equal(posts.length, 1)
    firstResponse.resolve()
    await publish.waitFor()
    assert.equal(await readDraft(page), seeded, 'a rejected POST leaves the entire draft available to retry')
    await publish.click()
    await page.waitForFunction(() => !localStorage.getItem('addform_draft_v1'))
    assert.equal(await readDraft(page), '')
    assert.equal(posts.length, 2)
    assert.deepEqual(posts[1], posts[0])
  }, async page => {
    await page.route(`**/_nuxt/${editorChunk}`, route => { downloads.push(route) })
    await page.route('**/api/attachments/upload', route => route.fulfill({ json: { code: 1, data: '/api/files/first.txt' } }))
    await page.route('**/api/images/upload', route => route.fulfill({ json: { code: 1, data: '/api/images/second.png' } }))
    await page.route('**/api/messages', async route => {
      assert.equal(route.request().method(), 'POST')
      const content = route.request().postDataJSON().content
      posts.push(route.request().postDataJSON())
      if (posts.length === 1) {
        await firstResponse.promise
        await route.fulfill({ json: { code: 0, msg: '重试发布' } })
      } else {
        await route.fulfill({ json: { code: 1, data: { id: 18, user_id: 1, content, visibility: 'public', username: 'fixture' } } })
      }
    })
  })

  await visit('- [ ] 首项', async (page, editor) => {
    const first = editor.getByText('首项', { exact: true })
    await first.click()
    await first.evaluate(item => {
      const range = document.createRange()
      range.selectNodeContents(item)
      range.collapse(false)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
    await page.keyboard.press('Enter')
    const checks = editor.getByRole('checkbox')
    assert.equal(await checks.count(), 2, 'Enter continues a task list')
    assert.equal(await checks.nth(1).isChecked(), false)
    const ime = await page.context().newCDPSession(page)
    try {
      for (const text of ['中', '中文', '中文输入']) {
        await ime.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
      }
      await ime.send('Input.insertText', { text: '中文输入' })
    } finally { await ime.detach() }
    const committed = await readDraft(page)
    assert.match(committed, /[-*] \[ \] 首项\n[-*] \[ \] 中文输入$/)
    await page.keyboard.press('Control+z')
    assert(!(await readDraft(page)).includes('中文输入'))
    await page.keyboard.press('Control+Shift+z')
    assert.equal(await readDraft(page), committed)
  })
  console.log('Pre-ready upload, network publish/retry, native task Enter, composition and undo passed')
}).catch(error => { console.error(error); process.exitCode = 1 })
