<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import type { EditorEvents } from '@tiptap/core'
import { Slice, type Node as DocumentNode, type ResolvedPos } from '@tiptap/pm/model'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorProps } from '@tiptap/pm/view'
import { useRuntimeConfig, useToast } from '#imports'
import { useUserStore } from '~/store/user'
import { uploadMediaFiles } from '~/utils/media-upload'
import { parseNoteMusicTrackID } from '~/utils/note-music'
import { createNoteEditorMarkdownOptions, noteEditorExtensions, noteEditorStarterKit } from '~/utils/note-editor-extensions'
import NoteEditorToolbar from './NoteEditorToolbar.vue'

const props = withDefaults(defineProps<{ modelValue?: string; theme?: string }>(), { modelValue: '', theme: 'classic' })
const emit = defineEmits<{ 'update:modelValue': [value: string]; ready: [] }>()
const markdownOptions = createNoteEditorMarkdownOptions()
const root = ref<HTMLElement>()
const dialog = ref<HTMLDialogElement>()
const fileInput = ref<HTMLInputElement>()
const host = shallowRef<{ editor?: Editor } | null>(null)
const editor = shallowRef<Editor>()
const currentValue = ref(props.modelValue)
// UEditor's model watcher reparses Markdown. Give each document a stable seed and
// accept its update event only after ProseMirror changes the document itself.
const seed = ref(props.modelValue)
const generation = ref(0)
let initialDoc: DocumentNode | undefined
const queued: string[] = []
const expanded = ref<'table' | 'document' | null>(null)
const preview = ref(false)
const attachmentPreview = ref('')
const user = useUserStore()
const toast = useToast()
const baseApi = String(useRuntimeConfig().public.baseApi || '/api')

// Positions belong to one editor generation. A picker and several asynchronous
// paste uploads can each have a distinct target while the author keeps typing.
type Anchor = { from: number; to: number }
const anchors = new Set<Anchor>()
let prepared: Anchor | null = null
let fileTarget: Anchor | null = null
const uploadKind = ref<'image' | 'video'>('image')
const pendingUploads = ref(0)
function mapAnchors({ transaction, appendedTransactions }: EditorEvents['transaction']) {
  for (const tr of [transaction, ...appendedTransactions]) {
    if (!tr.docChanged) continue
    for (const anchor of anchors) {
      const start = tr.mapping.mapResult(anchor.from, 1)
      const end = anchor.from === anchor.to ? start : tr.mapping.mapResult(anchor.to, -1)
      if (start.deletedAcross || end.deletedAcross || start.pos > end.pos) anchors.delete(anchor)
      else Object.assign(anchor, { from: start.pos, to: end.pos })
    }
  }
}
function remember(): Anchor | null {
  const ed = editor.value
  if (!ed) return null
  const range = restoredTextRange(ed) || ed.state.selection
  const anchor = { from: range.from, to: range.to }
  anchors.add(anchor)
  return anchor
}
function captureInsertTarget() {
  const ed = editor.value
  const anchor = remember()
  if (!ed || !anchor) return null
  return {
    insert(markdown: string) {
      if (ed === editor.value && anchors.delete(anchor)) {
        writeMarkdown(ed, markdown, anchor, true)
      }
    },
    cancel() { anchors.delete(anchor) },
  }
}
function clearAttachmentInsertTarget() {
  if (prepared) anchors.delete(prepared)
  prepared = null
}
function prepareAttachmentInsert() {
  clearAttachmentInsertTarget()
  prepared = remember()
}
function restoredTextRange(ed: Editor): Anchor | null {
  const dom = ed.view.dom
  const selection = dom.ownerDocument.getSelection()
  if (!selection?.rangeCount) return null
  const range = selection.getRangeAt(0)
  if (!dom.contains(range.startContainer) || !dom.contains(range.endContainer)) return null
  return { from: ed.view.posAtDOM(range.startContainer, range.startOffset), to: ed.view.posAtDOM(range.endContainer, range.endOffset) }
}
function writeMarkdown(ed: Editor, markdown: string, target: Anchor, preserveCaret = false) {
  if (!markdown || !ed.markdown) return false
  // uploadMediaFiles surrounds each marker with newlines for insertion into
  // prose. In a cell those wrappers would introduce empty paragraphs.
  const wrappedMedia = /^(?:\n!?\[(?:图片|视频|音频|文件)附件：[^\]\n]+\]\([^\n]+\)\n)+$/
  const source = tableAt(ed.state.doc.resolve(target.from)) && wrappedMedia.test(markdown)
    ? markdown.slice(1, -1).replace(/\n\n/g, '<br>')
    : markdown
  const parsed = ed.schema.nodeFromJSON(ed.markdown.parse(source))
  // Open just the outer paragraph at either end. A marker inserted between
  // two characters stays inline, including inside a table cell. Lists and
  // tables keep their structure when inserting a whole Markdown block.
  const slice = new Slice(parsed.content, parsed.firstChild?.type.name === 'paragraph' ? 1 : 0, parsed.lastChild?.type.name === 'paragraph' ? 1 : 0)
  const { state, view } = ed
  const tr = state.tr
  if (preserveCaret && (target.from !== state.selection.from || target.to !== state.selection.to)) {
    tr.replaceRange(target.from, target.to, slice)
  } else {
    if (target.from !== state.selection.from || target.to !== state.selection.to) {
      tr.setSelection(TextSelection.between(tr.doc.resolve(target.from), tr.doc.resolve(target.to)))
    }
    tr.replaceSelection(slice)
  }
  view.dispatch(tr)
  return true
}
function insertMD(markdown: string) {
  const ed = editor.value
  if (!ed) { queued.push(markdown); return }
  const target = prepared
  const valid = !target || anchors.has(target)
  clearAttachmentInsertTarget()
  if (valid) writeMarkdown(ed, markdown, target || restoredTextRange(ed) || ed.state.selection)
}
const insertValue = insertMD
function replaceSelectionWithText(text: string) {
  const ed = editor.value
  if (!ed) return
  // CommonTagPicker restores the narrowed DOM range synchronously. The native
  // selectionchange event can arrive after this callback.
  const range = restoredTextRange(ed)
  if (!range) return
  const tr = ed.state.tr
  tr.setSelection(TextSelection.between(tr.doc.resolve(range.from), tr.doc.resolve(range.to)))
  ed.view.dispatch(tr.insertText(text).scrollIntoView())
}
function getValue() { return currentValue.value }
function getRootElement() { return root.value || null }
function getEditableElement() { return editor.value?.view.dom || null }
function focus() { editor.value?.view.focus() }
function publish(value: string) {
  if (value === currentValue.value) return
  currentValue.value = value
  emit('update:modelValue', value)
}
function onMarkdownUpdate(value: string) {
  const ed = editor.value
  attachmentPreview.value = ''
  if (ed) publish(initialDoc?.eq(ed.state.doc) ? seed.value : value)
}
function loadDocument(value: string) {
  anchors.clear()
  prepared = fileTarget = null
  pendingUploads.value = 0
  queued.length = 0
  editor.value = undefined
  initialDoc = undefined
  preview.value = false
  attachmentPreview.value = ''
  closeExpanded(false)
  seed.value = currentValue.value = value
  generation.value++
}
function setValue(value: string) {
  if (currentValue.value !== value || queued.length) {
    loadDocument(value)
    emit('update:modelValue', value)
  }
}
function clear() {
  loadDocument('')
  emit('update:modelValue', '')
}
watch(() => props.modelValue, value => { if (value !== currentValue.value) loadDocument(value) })
watch(() => host.value?.editor, ed => {
  if (!ed || ed.isDestroyed) return
  editor.value = ed
  initialDoc = ed.state.doc
  for (const markdown of queued.splice(0)) writeMarkdown(ed, markdown, ed.state.selection)
  emit('ready')
}, { flush: 'post' })

function releaseFileTarget() {
  if (fileTarget) anchors.delete(fileTarget)
  fileTarget = null
}
function pickFiles(kind: 'image' | 'video') {
  releaseFileTarget()
  fileTarget = remember()
  uploadKind.value = kind
  if (fileInput.value) {
    fileInput.value.accept = `${kind}/*`
    fileInput.value.click()
  }
}
function filesChosen(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  const target = fileTarget
  fileTarget = null
  input.value = ''
  if (target) void upload(files, target, uploadKind.value)
}
async function upload(files: File[], target: Anchor, kind: 'image' | 'video' | 'auto') {
  const ed = editor.value
  if (!ed || !files.length || !user.isLogin) {
    anchors.delete(target)
    if (files.length && !user.isLogin) toast.add({ title: '请先登录后上传附件', color: 'warning' })
    return
  }
  pendingUploads.value++
  try {
    const uploaded = await uploadMediaFiles({ files, kind, baseApi, token: user.token || '' })
    if (ed === editor.value && anchors.has(target)) {
      anchors.delete(target)
      writeMarkdown(ed, uploaded.map(item => item.markdown).join(''), target, true)
    }
  } catch (error) {
    if (ed === editor.value) toast.add({ title: '附件上传失败', description: error instanceof Error ? error.message : '请稍后重试', color: 'error' })
  } finally {
    anchors.delete(target)
    if (ed === editor.value) pendingUploads.value--
  }
}
function tableAt($from: ResolvedPos) {
  for (let depth = $from.depth; depth > 0; depth--) {
    if ($from.node(depth).type.spec.tableRole === 'table') return { from: $from.before(depth), to: $from.after(depth) }
  }
  return null
}
function openAttachment(node: DocumentNode) {
  // The composer owns permission checks and activation of draft music.
  if (node.type.name !== 'noteAttachment' || parseNoteMusicTrackID(node.attrs.href)) return false
  const source = String(node.attrs.source)
  attachmentPreview.value = attachmentPreview.value === source ? '' : source
  return true
}
const editorProps: EditorProps = {
  attributes: { role: 'textbox', 'aria-label': '笔记内容', 'aria-multiline': 'true' },
  handleClickOn: (_view, _pos, node, _nodePos, _event, direct) => direct && openAttachment(node),
  handleKeyDown(view, event) {
    const selection = view.state.selection
    return !view.composing && event.key === 'Enter' && selection instanceof NodeSelection && openAttachment(selection.node)
  },
  handlePaste(view, event) {
    const data = event.clipboardData
    const ed = editor.value
    if (!ed || !data || view.composing) return false
    if (data.files.length) {
      const anchor = remember()
      if (!anchor) return false
      void upload(Array.from(data.files), anchor, 'auto')
      return true
    }
    const text = data.getData('text/plain')
    if (!text || data.getData('text/html') || ed.isActive('codeBlock') || ed.isActive('code')) return false
    // Let the platform handle plain text, indentation and spreadsheet grids.
    if (!/(?:^|\n) {0,3}(?:#{1,6} |```|~~~|[-*+] |\d+\. |> |\|.*\|)|!?\[[^\]]+\]\(|\*\*[^*]+\*\*/.test(text)) return false
    return writeMarkdown(ed, text, view.state.selection)
  },
  decorations(state) {
    const table = expanded.value === 'table' && tableAt(state.selection.$from)
    return table ? DecorationSet.create(state.doc, [Decoration.node(table.from, table.to, { class: 'note-expanded-table' })]) : DecorationSet.empty
  },
}
async function expand(table: boolean) {
  if (!dialog.value || !editor.value) return
  dialog.value.showModal()
  expanded.value = table ? 'table' : 'document'
  await nextTick()
  const ed = editor.value
  if (ed) {
    ed.view.dispatch(ed.state.tr.scrollIntoView())
    if (!preview.value) focus()
  }
}
function closeExpanded(restoreFocus = true) {
  if (!expanded.value) return
  expanded.value = null
  dialog.value?.close()
  nextTick(() => {
    const ed = editor.value
    if (ed) ed.view.dispatch(ed.state.tr)
    if (restoreFocus && !preview.value) focus()
  })
}
function togglePreview() {
  preview.value = !preview.value
  if (!preview.value) nextTick(focus)
}
onBeforeUnmount(() => {
  anchors.clear()
  queued.length = 0
  editor.value = undefined
})
defineExpose({ insertValue, insertMD, getValue, setValue, clear, focus, getRootElement, getEditableElement, replaceSelectionWithText, prepareAttachmentInsert, clearAttachmentInsertTarget, captureInsertTarget })
</script>

<template>
  <section ref="root" class="note-editor" :data-theme="theme">
    <dialog ref="dialog" class="note-dialog" :aria-label="expanded === 'table' ? '放大编辑表格' : '全屏编辑'" @cancel.prevent="closeExpanded()" />
    <Teleport :to="dialog || 'body'" :disabled="!expanded">
      <div class="note-workspace" :class="{ 'table-expanded': expanded === 'table', 'is-preview': preview }">
        <NoteEditorToolbar v-if="editor" :editor="editor" :expanded="!!expanded" :preview="preview" @expand="expand" @close="closeExpanded()" @preview="togglePreview" @upload="pickFiles" />
        <input ref="fileInput" type="file" multiple hidden @change="filesChosen" @cancel="releaseFileTarget" />
        <div v-if="pendingUploads" class="note-upload" role="status">正在上传附件…</div>
        <UEditor
          ref="host"
          :key="generation"
          :model-value="seed"
          content-type="markdown"
          :extensions="noteEditorExtensions"
          :starter-kit="noteEditorStarterKit"
          :markdown="markdownOptions"
          :image="{ inline: true }"
          :mention="false"
          :editor-props="editorProps"
          :on-transaction="mapAnchors"
          :placeholder="{ placeholder: '灵感记录~', mode: 'firstLine' }"
          @update:model-value="onMarkdownUpdate"
        />
        <aside v-if="attachmentPreview && !preview" class="note-attachment-preview" aria-label="附件预览">
          <button type="button" @click="attachmentPreview = ''; focus()">关闭附件预览</button>
          <LazyIndexMarkdownRenderer :content="attachmentPreview" :theme-mode="theme" draft-music-preview />
        </aside>
        <LazyIndexMarkdownRenderer v-if="preview" :content="currentValue" :theme-mode="theme" draft-music-preview />
      </div>
    </Teleport>
  </section>
</template>

<style scoped>
.note-editor { --note-surface: #fff; --note-text: #1f2937; --note-border: #cbd5e1; --note-hover: #edf2f7; min-width: 0; color: var(--note-text); }
.note-editor[data-theme=dark] { color-scheme: dark; --note-surface: #202a36; --note-text: #e2e8f0; --note-border: #485669; --note-hover: #344154; }
.note-workspace :deep([data-attachment-source]) { color: var(--ui-primary); text-decoration: underline; text-underline-offset: .15em; cursor: pointer; }
.note-attachment-preview { padding: .5rem 1rem; border-top: 1px solid var(--note-border); }
.note-attachment-preview > button { margin-bottom: .5rem; font-size: .85rem; text-decoration: underline; cursor: pointer; }
.note-workspace { min-width: 0; background: var(--note-surface); color: var(--note-text); border: 1px solid var(--note-border); border-radius: 8px; }
.note-workspace :deep(.tiptap) { min-height: 150px; padding: .75rem 1rem; font-family: 'LXGW WenKai Screen', sans-serif; overflow-wrap: anywhere; }
.note-workspace :deep(.tiptap > *) { margin-block: .45em; }
.note-workspace :deep(.tableWrapper) { overflow-x: auto; }
.note-workspace :deep(table) { width: 100%; table-layout: fixed; border-collapse: collapse; }
.note-workspace :deep(:is(th, td)) { position: relative; vertical-align: top; min-width: 3rem; border: 1px solid var(--note-border); padding: .35em .5em; }
.note-workspace :deep(th), .note-workspace :deep(.selectedCell) { background: var(--note-hover); }
.note-workspace :deep(.column-resize-handle) { position: absolute; inset: 0 -2px 0 auto; width: 4px; background: var(--ui-primary); pointer-events: none; }
.note-workspace :deep(.resize-cursor) { cursor: col-resize; }
.note-workspace :deep(ul[data-type=taskList]) { padding-left: 0; list-style: none; }
.note-workspace :deep(ul[data-type=taskList] > li) { display: flex; gap: .5em; }
.note-workspace :deep(ul[data-type=taskList] > li > div) { flex: 1; min-width: 0; }
.note-upload { padding: .4em 1em; font-size: .85em; }
.note-dialog { margin: auto; padding: 0; width: min(92rem, 96vw); height: 92dvh; max-height: 100dvh; border: 1px solid var(--note-border); border-radius: 12px; background: var(--note-surface); color: var(--note-text); overflow: auto; }
.note-dialog::backdrop { background: rgb(15 23 42 / .6); }
.note-dialog .note-workspace { min-height: 100%; border: 0; }
.table-expanded :deep(.tiptap:has(.note-expanded-table) > :not(.note-expanded-table, :has(.note-expanded-table))) { display: none; }
.table-expanded :deep(:is(th, td)) { padding: .7em; height: 3rem; }
.is-preview :deep([data-slot=content]) { display: none; }
</style>
