// @unimport-disable — TipTap's renderMarkdown hooks must not import the lazy preview engine.
import { Extension, Node, type Extensions, type JSONContent, type MarkdownToken } from '@tiptap/core'
import Document from '@tiptap/extension-document'
import HardBreak from '@tiptap/extension-hard-break'
import Paragraph from '@tiptap/extension-paragraph'
import { TaskItem, TaskList } from '@tiptap/extension-list'
import { Table, TableKit } from '@tiptap/extension-table'
import { MARKDOWN_BLANK_LINE_SENTINEL } from './markdown-blank-lines'

export { createNoteEditorMarkdownOptions } from './note-editor/markdown'

// UEditor supplies StarterKit, Markdown and Image. Only replace the serializers
// that need a note-specific storage representation.
export const noteEditorStarterKit = { document: false, paragraph: false, hardBreak: false, trailingNode: false } as const

const NoteDocument = Document.extend({
  renderMarkdown(node, h) {
    const only = node.content?.length === 1 ? node.content[0] : undefined
    if (only?.type === 'paragraph' && !only.content?.length && !only.attrs?.noteGap && !only.attrs?.sentinel) return ''
    let result = ''
    let gaps = 0
    let haveBlock = false
    for (const block of node.content || []) {
      if (block.attrs?.noteGap && !block.content?.length) { gaps++; continue }
      result += '\n'.repeat(gaps + (haveBlock ? 2 : 0))
      result += h.renderChildren([block])
      gaps = 0
      haveBlock = true
    }
    return result + '\n'.repeat(gaps)
  },
})

const NoteParagraph = Paragraph.extend({
  addAttributes: () => ({ noteGap: { default: false, rendered: false }, sentinel: { default: null, rendered: false } }),
  parseMarkdown(token, h) {
    if (token.noteGap) return h.createNode('paragraph', { noteGap: true })
    if (token.text === MARKDOWN_BLANK_LINE_SENTINEL || token.text === '&nbsp;') return h.createNode('paragraph', { sentinel: token.text })
    return h.createNode('paragraph', {}, h.parseInline(token.tokens || []))
  },
  renderMarkdown(node, h) {
    if (node.content?.length) return h.renderChildren(node.content)
    return node.attrs?.sentinel ?? MARKDOWN_BLANK_LINE_SENTINEL
  },
})

const NoteBreak = HardBreak.extend({
  addAttributes: () => ({ source: { default: null, rendered: false } }),
  parseMarkdown: (token, h) => h.createNode('hardBreak', { source: token.raw }),
  renderMarkdown: node => node.attrs?.source ?? '  \n',
})

const NoteAttachment = Node.create({
  name: 'noteAttachment', inline: true, group: 'inline', atom: true,
  addAttributes() {
    return {
      source: { default: '', parseHTML: el => el.getAttribute('data-attachment-source') },
      label: { default: '', parseHTML: el => el.textContent },
      href: { default: '', parseHTML: el => el.getAttribute('data-attachment-url') },
    }
  },
  parseHTML: () => [{ tag: 'span[data-attachment-source]' }],
  renderHTML({ node }) {
    const { source, label, href } = node.attrs
    const music = /^\/music\/notes\/[\w-]+$/.test(href)
    return ['span', {
      'data-attachment-source': source, 'data-attachment-url': href, title: label, contenteditable: 'false',
      ...(music ? { 'data-note-music-href': href, role: 'button', tabindex: '0', 'aria-label': `${label}，点击试听` } : {}),
    }, label]
  },
  parseMarkdown: (token, h) => h.createNode('noteAttachment', { source: token.raw, label: token.text, href: token.href }),
  renderMarkdown: node => node.attrs?.source,
  renderText: ({ node }) => node.attrs.label,
})

// Keep authored HTML inert in the editing surface. The published renderer owns
// playback and sanitization. Clipboard HTML carries the same source attribute.
const NoteRaw = Node.create({
  name: 'noteRaw', inline: true, group: 'inline', atom: true,
  addAttributes: () => ({ source: { default: '', parseHTML: el => el.getAttribute('data-note-raw') } }),
  parseHTML: () => [{ tag: 'span[data-note-raw]' }],
  renderHTML({ node }) {
    const source = String(node.attrs.source)
    return ['span', { 'data-note-raw': source, contenteditable: 'false', title: source }, source]
  },
  parseMarkdown: (token, h) => h.createNode('noteRaw', { source: token.raw }),
  renderMarkdown: node => node.attrs?.source,
})

const CellAlignment = Extension.create({
  name: 'noteTableAlignment',
  addGlobalAttributes: () => [{ types: ['tableHeader', 'tableCell'], attributes: {
    align: { default: null, parseHTML: el => el.style.textAlign || el.getAttribute('align'),
      renderHTML: attrs => attrs.align ? { style: `text-align: ${attrs.align}` } : {} },
  } }],
})

const NoteTable = Table.extend({
  parseMarkdown(token, h) {
    const rows = [token.header, ...token.rows] as { tokens: MarkdownToken[] }[][]
    return h.createNode('table', {}, rows.map((row, i) => h.createNode('tableRow', {}, row.map((cell, j) => {
      const width = token.widths?.[j]
      return h.createNode(i ? 'tableCell' : 'tableHeader', { colwidth: width ? [width] : null, align: token.align[j] },
        [h.createNode('paragraph', {}, h.parseInline(cell.tokens))])
    }))))
  },
  renderMarkdown(node, h) {
    const rows = node.content || []
    const first = rows[0]?.content || []
    const renderRow = (cells: string[]) => `| ${cells.join(' | ')} |`
    const body = rows.map((row: JSONContent) => renderRow((row.content || []).map(cell => {
      const parts = (cell.content || []).map(block => h.renderChildren(block.content || []))
      // GFM's table lexer removes one backslash before each escaped pipe.
      return parts.join('<br>').replace(/\|/g, '\\|').replace(/ *\n/g, '<br>')
    })))
    if (!first.some((cell: JSONContent) => cell.type === 'tableHeader')) body.unshift(renderRow(first.map(() => '')))
    body.splice(1, 0, renderRow(first.map((cell: JSONContent) => {
      switch (cell.attrs?.align) {
        case 'left': return ':---'
        case 'right': return '---:'
        case 'center': return ':---:'
        default: return '---'
      }
    })))
    const widths = first.map((cell: JSONContent) => cell.attrs?.colwidth?.[0] || 0)
    if (widths.some(Boolean)) body.push(`<!-- note-table-widths: ${widths.join(',')} -->`)
    return body.join('\n')
  },
}).configure({ resizable: true })

export const noteEditorExtensions: Extensions = [NoteDocument, NoteParagraph, NoteBreak, NoteAttachment, NoteRaw,
  TableKit.configure({ table: false }), NoteTable, CellAlignment, TaskList, TaskItem.configure({ nested: true })]
