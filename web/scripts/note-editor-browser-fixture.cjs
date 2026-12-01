const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

// Exercise the generated homepage with a fresh account, storage and synthetic API per case.
async function withEditorSite(run) {
  const output = path.resolve(process.env.TEST_OUTPUT_ROOT || path.join(__dirname, '../.output/public'))
  assert(fs.existsSync(path.join(output, 'index.html')), 'Generate the site before running editor browser tests')
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://local').pathname
    const file = path.resolve(output, '.' + decodeURIComponent(pathname === '/' ? '/index.html' : pathname))
    if (!file.startsWith(output + path.sep)) return res.writeHead(403).end()
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end()
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream')
    fs.createReadStream(file).pipe(res)
  })
  let browser
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true })
    await run(async (content, test, configure = async () => {}) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' })
      try {
        const page = await context.newPage()
        page.setDefaultTimeout(15000)
        const errors = []
        page.on('pageerror', error => errors.push(error.message))
        await page.route('**/api/**', route => {
          const pathname = new URL(route.request().url()).pathname
          if (pathname.endsWith('/setup/status')) return route.fulfill({ status: 404, json: {} })
          let data = {}
          if (pathname.endsWith('/user')) data = { id: 1, userid: 1, username: 'fixture', is_admin: true }
          if (pathname.endsWith('/frontend/config')) data = { frontendSettings: { announcementEnabled: false, pwaEnabled: false, musicEnabled: false, homeLayoutDefault: 'masonry', commentEnabled: true } }
          if (pathname.endsWith('/messages/page')) data = { total: 0, items: [] }
          if (pathname.endsWith('/announcements/unread')) data = { items: [] }
          if (pathname.endsWith('/comments')) data = []
          return route.fulfill({ json: { code: 1, data } })
        })
        await configure(page)
        await page.addInitScript(content => {
          if (sessionStorage.getItem('editor-fixture-initialized')) return
          localStorage.setItem('homeLayoutDesktop', 'masonry')
          if (content) localStorage.setItem('addform_draft_v1', JSON.stringify({ content, visibility: 'public' }))
          sessionStorage.setItem('editor-fixture-initialized', '1')
        }, content)
        await page.goto(`http://127.0.0.1:${server.address().port}`, { waitUntil: 'domcontentloaded' })
        await page.getByRole('button', { name: '写笔记', exact: true }).click()
        await test(page, page.getByRole('textbox', { name: '笔记内容', exact: true }))
        assert.deepEqual(errors, [], 'no uncaught editor errors')
      } finally { await context.close() }
    })
  } finally {
    await browser?.close()
    await new Promise(resolve => server.close(resolve))
  }
}

// Use the same synchronous draft checkpoint as recovery navigation. It reads the
// live editor model even if the debounce timer has not run yet.
async function readDraft(page) {
  return page.evaluate(() => {
    if (!window.dispatchEvent(new Event('save-draft-before-recovery', { cancelable: true }))) throw Error('draft checkpoint failed')
    return JSON.parse(localStorage.getItem('addform_draft_v1'))?.content ?? ''
  })
}

module.exports = { withEditorSite, readDraft }
