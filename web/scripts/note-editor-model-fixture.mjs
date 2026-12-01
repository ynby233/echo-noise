import { createRequire } from 'node:module'
import { createJiti } from 'jiti'

// Use one TipTap runtime for the schema, extensions, and ProseMirror transactions.
const require = createRequire(import.meta.url)
const { Editor } = require('@tiptap/core')
const { Markdown } = require('@tiptap/markdown')
const { StarterKit } = require('@tiptap/starter-kit')
const { Image } = require('@tiptap/extension-image')
export const noteModel = createJiti(import.meta.url)('../utils/note-editor-extensions.ts')

export function createModel(content, onUpdate = () => {}) {
  return new Editor({
    element: null,
    content,
    contentType: 'markdown',
    extensions: [
      Markdown.configure(noteModel.createNoteEditorMarkdownOptions()),
      StarterKit.configure(noteModel.noteEditorStarterKit), Image.configure({ inline: true }),
      ...noteModel.noteEditorExtensions,
    ],
    onUpdate,
  })
}
