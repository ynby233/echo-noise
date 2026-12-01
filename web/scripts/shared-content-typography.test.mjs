import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const read = (path) => readFile(join(webRoot, path), 'utf8')

const [renderer, feed, comments, home] = await Promise.all([
  read('components/index/MarkdownRenderer.vue'),
  read('components/index/InfoFeedList.vue'),
  read('components/comments/BuiltinComments.vue'),
  read('pages/index.vue'),
])

assert.match(feed, /<MarkdownRenderer\b[\s\S]*?:content="getDisplayRaw\(item\)"/, 'information feed content must use the shared Markdown renderer')
assert.match(comments, /class="comment-content"[\s\S]*?<MarkdownRenderer\s+:content="c\.content"/, 'guestbook content must use the shared Markdown renderer')
assert.match(home, /class="about-page"[\s\S]*?<MarkdownRenderer\s+:content="\(frontendConfig\.aboutMarkdown/, 'about content must use the shared Markdown renderer')

assert.match(
  renderer,
  /\.markdown-preview\s*\{[\s\S]*?font-family:\s*"LXGW WenKai Screen"\s*!important;/,
  'shared Markdown content uses the site typeface'
)

assert.match(
  renderer,
  /\.markdown-preview :where\([^)]+\)[^{]*\{[\s\S]*?font-family:\s*inherit\s*!important;/,
  'visible Markdown text descendants must inherit the shared non-default site typeface'
)

assert.match(
  renderer,
  /\.markdown-preview\[data-inherit-font\]\s*\{\s*font-family: inherit/,
  'inherit-font mode respects the surrounding page typeface'
)

assert.match(
  renderer,
  /\.markdown-preview :where\(h1, h2, h3, h4, h5, h6\)\s*\{[\s\S]*?font-weight:\s*600\s*!important;[\s\S]*?line-height:\s*1\.25\s*!important;/,
  'shared Markdown headings retain their weight and line height'
)

assert.match(renderer, /\.markdown-preview h1\s*\{\s*font-size:\s*1\.75em\s*!important;/, 'level-one Markdown headings must keep the intended visual hierarchy')

console.log('shared content typography checks passed')
