import type { MarkdownToken } from '@tiptap/core'
import { Lexer, Marked, type MarkedOptions, type TokensList, type marked } from 'marked'
import { isManagedAttachmentURL } from '../media-url'
import { parseNoteMusicTrackID } from '../note-music'

const attachmentLabel = /^(?:(?:图片|视频|音频|文件)附件|附件)[：:]/
const widthComment = /^<!-- note-table-widths: (\d+(?:,\d+)*) -->$/
const breakTag = /^<br\b(?:[^>"']|"[^"]*"|'[^']*')*\/?>/i
const mediaTag = /^<(audio|video|picture)\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|^<(?:img|source|track|audio|video)\b(?:[^>"']|"[^"]*"|'[^']*')*\/?>/i

const inlineHtmlBlock = /^\s*(?:<!--|<\/?(?:audio|video|img|source|track|picture|br)\b)/i
const canJoinParagraph = (token: MarkdownToken) => token.type === 'paragraph' || (token.type === 'html' && inlineHtmlBlock.test(token.raw || ''))

// Marked normalizes CRLF before tokenizing. Restore line endings inside source
// atoms, including mixed endings, without changing its block parsing rules.
function readVerbatimSource(source: string) {
  if (!source.includes('\r')) return undefined
  const endings = new Map<number, string>()
  let removed = 0
  const normalized = source.replace(/\r\n?/g, (ending, offset: number) => {
    endings.set(offset - removed, ending)
    removed += ending.length - 1
    return '\n'
  })
  let cursor = 0
  return (token: MarkdownToken) => {
    const raw = token.raw
    if (!raw?.includes('\n')) return
    const start = normalized.indexOf(raw, cursor)
    if (start < 0) return
    cursor = start + raw.length
    token.raw = raw.replace(/\n/g, (_, offset: number) => endings.get(start + offset) ?? '\n')
  }
}

function projectToken(token: MarkdownToken, inlineTokens: (source: string) => MarkdownToken[], readSource?: (token: MarkdownToken) => void) {
  if (token.type === 'link' || token.type === 'image') {
    if (/^!?\[/.test(token.raw || '') && /\]\(/.test(token.raw || '') &&
        (attachmentLabel.test(token.text || '') || isManagedAttachmentURL(token.href) || parseNoteMusicTrackID(token.href))) {
      token.type = 'noteAttachment'
      readSource?.(token)
      return
    }
  }
  if (token.type === 'html' && token.block) {
    const source = (token.raw || '').replace(/\n+$/, '')
    if (inlineHtmlBlock.test(source)) {
      token.type = 'paragraph'
      // HTML blocks can include a comment adjacent to ordinary inline text.
      // Leave parsing of that text (and marks/links) to the inline lexer.
      token.tokens = inlineTokens(source)
    } else if (/<(?:audio|video|img|picture)\b/i.test(source)) {
      // Older notes can wrap their media in a figure or styled div.
      token.type = 'paragraph'
      token.tokens = [{ type: 'noteRaw', raw: source }]
    }
  }
  if (token.type === 'escape') {
    token.type = 'noteRaw'
  }
  if (token.type === 'noteRaw' || token.type === 'code' || token.type === 'codespan' || (token.type === 'br' && token.raw?.startsWith('<'))) readSource?.(token)
  for (const children of [token.tokens, token.items, token.nestedTokens]) {
    for (const child of children || []) projectToken(child, inlineTokens, readSource)
  }
  if (token.type === 'table') {
    for (const row of [token.header, ...token.rows]) {
      for (const cell of row) for (const child of cell.tokens) projectToken(child, inlineTokens, readSource)
    }
  }
}

function projectBlocks(tokens: TokensList, sourceText: string, inlineTokens: (source: string) => MarkdownToken[]) {
  const blocks: MarkdownToken[] = []
  const readSource = readVerbatimSource(sourceText)
  let newlines = 0
  let previous: MarkdownToken | undefined
  const addGaps = (count: number) => {
    for (let i = 0; i < count; i++) blocks.push({ type: 'paragraph', noteGap: true })
  }
  for (const token of tokens as MarkdownToken[]) {
    if (token.type === 'space') { newlines += (token.raw?.match(/\n/g) || []).length; continue }
    const source = token.raw || ''
    const trailing = source.match(/\n+$/)?.[0].length || 0
    const widths = previous?.type === 'table' && token.type === 'html' && widthComment.exec(source.trimEnd())
    if (widths && previous && newlines <= 2) {
      const values = widths[1]!.split(',').map(Number)
      if (values.length === previous.header.length && values.every(Number.isSafeInteger)) {
        previous.widths = values
        newlines = trailing
        continue
      }
    }
    addGaps(newlines - (previous ? 2 : 0))
    if (newlines === 1 && previous && canJoinParagraph(previous) && canJoinParagraph(token)) {
      // A standalone comment interrupts a GFM paragraph. The legacy image
      // wrapper in MessageEditDialog relies on precisely one LF on both sides.
      previous.inlineLines ??= [(previous.raw || '').replace(/\n+$/, '')]
      previous.inlineLines.push(source.replace(/\n+$/, ''))
    } else {
      blocks.push(token)
      previous = token
    }
    newlines = trailing
  }
  // Some native tokenizers synthesize a final LF in raw (notably taskList).
  addGaps(sourceText.match(/(?:\r\n?|\n)+$/)?.[0].replace(/\r\n?/g, '\n').length || 0)
  for (const block of blocks) {
    if (block.inlineLines) {
      block.type = 'paragraph'
      block.text = block.inlineLines.join('\n')
      block.tokens = inlineTokens(block.text || '')
    }
    projectToken(block, inlineTokens, readSource)
  }
  tokens.splice(0, tokens.length, ...blocks as TokensList[number][])
  return tokens
}

export function createNoteEditorMarkdownOptions() {
  // MarkdownManager constructs a lexer without options for nested task items.
  // Bind those lexers to this editor's tokenizer registry as well.
  const parser = new class extends Marked {
    override lexer(source: string) {
      const tokens = super.lexer(source)
      return projectBlocks(tokens, source, text => new this.Lexer(this.defaults).inlineTokens(text))
    }
  }()
  parser.Lexer = class<P = string, R = string> extends Lexer<P, R> {
    constructor(options?: MarkedOptions<P, R>) { super(options ?? parser.defaults as unknown as MarkedOptions<P, R>) }
  }
  parser.use({ extensions: [{
    name: 'noteInlineHtml', level: 'inline',
    start: source => source.indexOf('<'),
    tokenizer(source) {
      const br = breakTag.exec(source)
      if (br) return { type: 'br', raw: br[0] }
      const raw = /^<!--[\s\S]*?-->/.exec(source)?.[0] ?? mediaTag.exec(source)?.[0]
      if (raw) return { type: 'noteRaw', raw }
    },
  }] })
  // TipTap 3.19 types this option as the marked singleton. It uses only the
  // instance methods lexer/use/setOptions and the Lexer constructor.
  return { marked: parser as unknown as typeof marked, markedOptions: { gfm: true, breaks: true } }
}
