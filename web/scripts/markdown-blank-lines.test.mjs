import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createJiti } from 'jiti'

const webRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const jiti = createJiti(import.meta.url)
const {
  MARKDOWN_BLANK_LINE_SENTINEL,
  MARKDOWN_PRESERVED_BLANK_LINE_CLASS,
  encodeMarkdownExtraBlankLines,
  isMarkdownBlankLineSentinel,
} = await jiti.import(join(webRoot, 'utils/markdown-blank-lines.ts'))

assert.equal(MARKDOWN_BLANK_LINE_SENTINEL, '\u00a0')
assert.equal(MARKDOWN_PRESERVED_BLANK_LINE_CLASS, 'markdown-preserved-blank-line')
assert.equal(isMarkdownBlankLineSentinel('\u00a0'), true)
assert.equal(isMarkdownBlankLineSentinel('\u200b\u00a0'), true)
assert.equal(isMarkdownBlankLineSentinel('x'), false)

assert.equal(
  encodeMarkdownExtraBlankLines('A\n\n\nB'),
  'A\n\n\u00a0\n\nB',
  'raw markdown with more than one blank separator should gain an explicit blank-line sentinel'
)

assert.equal(
  encodeMarkdownExtraBlankLines('A\n\n\u00a0\n\nB'),
  'A\n\n\u00a0\n\nB',
  'already encoded blank-line sentinels must stay idempotent'
)

assert.equal(
  encodeMarkdownExtraBlankLines('A\r\n\r\n\r\nB'),
  'A\n\n\u00a0\n\nB',
  'Windows newlines should normalize before blank-line encoding'
)

assert.equal(
  encodeMarkdownExtraBlankLines('```js\nA\n\n\nB\n```\n\n\nC'),
  '```js\nA\n\n\nB\n```\n\n\u00a0\n\nC',
  'blank lines inside fenced code blocks must remain code content'
)

assert.equal(
  encodeMarkdownExtraBlankLines('~~~\nA\n\n\nB\n~~~\n\n\nC'),
  '~~~\nA\n\n\nB\n~~~\n\n\u00a0\n\nC',
  'tilde fenced code blocks must be protected from blank-line sentinels'
)

const renderer = await readFile(join(webRoot, 'components/index/MarkdownRenderer.vue'), 'utf8')
const announcement = await readFile(join(webRoot, 'components/widgets/AnnouncementBar.vue'), 'utf8')
const nuxtConfig = await readFile(join(webRoot, 'nuxt.config.ts'), 'utf8')

assert.match(
  nuxtConfig,
  /['"]@\/assets\/css\/markdown-line-spacing\.css['"]/,
  'the shared line-spacing contract must load globally for editor and rendered Markdown surfaces'
)

assert.doesNotMatch(
  renderer,
  /\.markdown-preview p\s*\{[\s\S]{0,120}?margin:\s*6px 0\s*!important/,
  'the published renderer must not override the shared line-count spacing contract'
)

assert.match(
  renderer,
  /encodeMarkdownExtraBlankLines\(stripFullImageAttachmentsMarker\(markdown\s*\?\?\s*''\)\)/,
  'published markdown rendering must pass through the shared blank-line encoder'
)

assert.match(
  renderer,
  /markMarkdownPreservedBlankLineElements\(previewElement\.value\)/,
  'published markdown rendering must materialize encoded blank-line sentinels into visible blank-line blocks'
)

assert.match(
  announcement,
  /:deep\(\.markdown-preview p\)[^{]*\{[^}]*white-space:\s*nowrap\s*!important/,
  'announcement markdown must remain single-line even when normal markdown preserves user line breaks'
)

console.log('Markdown blank-line preservation tests passed')
