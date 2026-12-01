<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import type { Level } from '@tiptap/extension-heading'

const props = defineProps<{ editor: Editor; expanded: boolean; preview: boolean }>()
const emit = defineEmits<{
  expand: [table: boolean]
  close: []
  preview: []
  upload: [kind: 'image' | 'video']
}>()
const menu = ref<'link' | 'table' | null>(null)
const toolbar = ref<HTMLElement>()
const linkInput = ref<HTMLInputElement>()
const href = ref('')
const rows = ref(3)
const cols = ref(3)
const inTable = computed(() => props.editor.isActive('table'))
const levels: Level[] = [1, 2, 3, 4, 5, 6]
const level = computed(() => levels.find(value => props.editor.isActive('heading', { level: value })) || 0)
const formats = [
  ['bold', 'toggleBold', '粗体', 'i-lucide-bold'],
  ['italic', 'toggleItalic', '斜体', 'i-lucide-italic'],
  ['strike', 'toggleStrike', '删除线', 'i-lucide-strikethrough'],
  ['code', 'toggleCode', '行内代码', 'i-lucide-code'],
  ['bulletList', 'toggleBulletList', '无序列表', 'i-lucide-list'],
  ['orderedList', 'toggleOrderedList', '有序列表', 'i-lucide-list-ordered'],
  ['taskList', 'toggleTaskList', '任务列表', 'i-lucide-list-checks'],
  ['blockquote', 'toggleBlockquote', '引用', 'i-lucide-text-quote'],
  ['codeBlock', 'toggleCodeBlock', '代码块', 'i-lucide-square-code'],
] as const
const tableActions = [
  ['addRowBefore', '上方插行'], ['addRowAfter', '下方插行'], ['deleteRow', '删除行'],
  ['addColumnBefore', '左侧插列'], ['addColumnAfter', '右侧插列'], ['deleteColumn', '删除列'],
  ['toggleHeaderRow', '切换表头'], ['deleteTable', '删除表格'],
] as const

function setHeading(event: Event) {
  const value = Number((event.target as HTMLSelectElement).value) as Level | 0
  const chain = props.editor.chain().focus()
  if (value) chain.setHeading({ level: value }).run()
  else chain.setParagraph().run()
}
function toggleMenu(which: 'link' | 'table') {
  menu.value = menu.value === which ? null : which
  if (menu.value === 'link') {
    href.value = props.editor.getAttributes('link').href || ''
    nextTick(() => linkInput.value?.focus())
  }
}
function applyLink() {
  const url = href.value.trim()
  const chain = props.editor.chain().focus().extendMarkRange('link')
  if (!url) chain.unsetLink().run()
  else if (props.editor.state.selection.empty && !props.editor.isActive('link')) {
    chain.insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] }).run()
  } else chain.setLink({ href: url }).run()
  menu.value = null
}
function insertTable() {
  props.editor.chain().focus().insertTable({ rows: rows.value, cols: cols.value, withHeaderRow: true }).run()
  menu.value = null
}
function leaveToolbar(event: FocusEvent) {
  if (!toolbar.value?.contains(event.relatedTarget as Node | null)) menu.value = null
}
</script>

<template>
  <div ref="toolbar" class="note-tools" role="toolbar" aria-label="笔记编辑工具" @focusout="leaveToolbar" @keydown.esc.stop="menu = null; editor.commands.focus()">
    <template v-if="!preview">
      <select class="note-heading" aria-label="段落样式" :value="level" @change="setHeading">
        <option :value="0">正文</option>
        <option v-for="n in levels" :key="n" :value="n">标题 {{ n }}</option>
      </select>
      <button v-for="[name, command, label, icon] in formats" :key="name" type="button" :title="label" :aria-label="label" :aria-pressed="editor.isActive(name)" @mousedown.prevent @click="editor.chain().focus()[command]().run()"><UIcon :name="icon" /></button>
      <button type="button" title="分隔线" aria-label="分隔线" @mousedown.prevent @click="editor.chain().focus().setHorizontalRule().run()"><UIcon name="i-lucide-minus" /></button>
      <button type="button" title="链接" aria-label="链接" :aria-expanded="menu === 'link'" @click="toggleMenu('link')"><UIcon name="i-lucide-link" /></button>
      <button type="button" title="表格" aria-label="表格" :aria-expanded="menu === 'table'" @click="toggleMenu('table')"><UIcon name="i-lucide-table-2" /></button>
      <button v-if="inTable && !expanded" type="button" title="放大编辑表格" aria-label="放大编辑表格" @mousedown.prevent @click="emit('expand', true)"><UIcon name="i-lucide-scaling" /></button>
      <button type="button" title="上传图片" aria-label="上传图片" @mousedown.prevent @click="emit('upload', 'image')"><UIcon name="i-lucide-image-plus" /></button>
      <button type="button" title="上传视频" aria-label="上传视频" @mousedown.prevent @click="emit('upload', 'video')"><UIcon name="i-lucide-video" /></button>
      <button type="button" title="撤销" aria-label="撤销" :disabled="!editor.can().undo()" @mousedown.prevent @click="editor.chain().focus().undo().run()"><UIcon name="i-lucide-undo-2" /></button>
      <button type="button" title="重做" aria-label="重做" :disabled="!editor.can().redo()" @mousedown.prevent @click="editor.chain().focus().redo().run()"><UIcon name="i-lucide-redo-2" /></button>
    </template>
    <button type="button" :title="preview ? '继续编辑' : '预览'" :aria-label="preview ? '继续编辑' : '预览'" :aria-pressed="preview" @mousedown.prevent @click="menu = null; emit('preview')"><UIcon :name="preview ? 'i-lucide-pencil' : 'i-lucide-eye'" /></button>
    <button type="button" :title="expanded ? '收起编辑器' : '全屏编辑'" :aria-label="expanded ? '收起编辑器' : '全屏编辑'" @mousedown.prevent @click="expanded ? emit('close') : emit('expand', false)"><UIcon :name="expanded ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" /></button>
    <form v-if="menu === 'link'" class="note-panel" @submit.prevent="applyLink">
      <label>链接地址 <input ref="linkInput" v-model="href" placeholder="https://" /></label>
      <button type="submit">应用</button>
    </form>
    <div v-if="menu === 'table'" class="note-panel">
      <template v-if="inTable">
        <button v-for="[command, label] in tableActions" :key="command" type="button" :disabled="!editor.can()[command]()" @click="menu = null; editor.chain().focus()[command]().run()">{{ label }}</button>
      </template>
      <form v-else @submit.prevent="insertTable">
        <label>行 <input v-model.number="rows" type="number" min="1" max="100" required /></label>
        <label>列 <input v-model.number="cols" type="number" min="1" max="50" required /></label>
        <button type="submit">插入表格</button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.note-tools { position: sticky; top: 0; z-index: 3; display: flex; flex-wrap: wrap; align-items: center; gap: 2px; padding: 5px; background: var(--note-surface); border-bottom: 1px solid var(--note-border); }
button, select { cursor: pointer; color: inherit; }
.note-tools > button { width: 1.9rem; height: 1.9rem; display: inline-grid; place-items: center; border-radius: 5px; }
button:hover, button[aria-pressed=true] { background: var(--note-hover); }
button:disabled { opacity: .35; cursor: default; }
.note-heading, .note-panel input { padding: .2rem .35rem; border: 1px solid var(--note-border); border-radius: 5px; background: var(--note-surface); font-size: .85rem; }
.note-panel { position: absolute; top: 100%; inset-inline-start: 0; max-width: 100%; display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; border: 1px solid var(--note-border); border-radius: 8px; background: var(--note-surface); padding: .6rem; box-shadow: 0 4px 16px #0002; font-size: .85rem; }
.note-panel button { padding: .25rem .5rem; border-radius: 5px; border: 1px solid var(--note-border); }
.note-panel form { display: flex; gap: .5rem; align-items: center; }
.note-panel input[type=number] { width: 3.75rem; }
</style>
