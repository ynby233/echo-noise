<template>
  <section class="note-manager" :class="theme?.text || ''">
    <AdminModuleHeader
      :title="recycleBin ? '笔记回收站' : '笔记管理'"
      :description="recycleBin ? '集中恢复或永久删除已移入回收站的笔记，普通笔记列表不会显示这些内容。' : '筛选、检查并维护全站笔记；可勾选当前页笔记，或主动选择当前筛选结果后执行批量操作。'"
      :icon="recycleBin ? 'i-heroicons-trash' : 'i-heroicons-document-text'"
      :badge="loading ? '读取中' : `${total} 条`"
      :accent="recycleBin ? 'warning' : 'primary'"
      :theme="theme"
    >
      <template #actions>
        <UButton class="admin-action" size="sm" color="neutral" variant="soft" icon="i-heroicons-arrow-path" :loading="loading" @click="load">刷新</UButton>
      </template>
    </AdminModuleHeader>

    <div class="note-manager-body">
      <div v-if="recycleBin && isPrimaryAdmin" class="note-policy-card" :class="[theme?.border || 'border-slate-200 dark:border-slate-700', theme?.subtleBg || 'bg-slate-50 dark:bg-slate-800/60']">
        <div class="note-policy-copy">
          <span class="note-policy-icon"><UIcon name="i-heroicons-clock" class="h-4 w-4" /></span>
          <div>
            <div class="text-sm font-medium">自动清理策略</div>
            <p class="mt-0.5 text-xs leading-5" :class="theme?.mutedText || 'text-slate-500'">从移入回收站的时间开始计算；缩短期限会影响现有回收站笔记。</p>
          </div>
        </div>
        <div class="note-policy-controls">
          <USelect v-model="retentionDays" class="admin-select w-full sm:w-48" :items="retentionOptions" :disabled="retentionLoading" aria-label="自动清理保留期限" @update:model-value="saveRetention" />
          <label class="note-notify-toggle"><span>站长删除时通知作者</span><USwitch v-model="notifyByPrimary" :disabled="retentionLoading" @update:model-value="saveRetention" /></label>
        </div>
      </div>

      <section class="note-filter-card" :class="theme?.border || 'border-slate-200 dark:border-slate-700'" aria-labelledby="note-filter-title">
        <div class="note-section-heading">
          <div>
            <h3 id="note-filter-title" class="text-sm font-semibold">筛选与排序</h3>
            <p class="mt-1 text-xs" :class="theme?.mutedText || 'text-slate-500'">组合条件定位笔记，日期和选择项变更后会立即刷新。</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <UButton class="admin-action" size="sm" color="primary" variant="solid" icon="i-heroicons-funnel" :loading="loading" @click="applyFilters">应用筛选</UButton>
            <UButton class="admin-action" size="sm" color="neutral" variant="soft" :disabled="loading" @click="resetFilters">清空条件</UButton>
          </div>
        </div>
        <div class="note-filter-grid">
          <label class="note-filter-field"><span>正文关键词</span><UInput class="admin-input" v-model="filters.keyword" placeholder="输入正文内容" @keyup.enter="applyFilters" /></label>
          <label class="note-filter-field"><span>笔记 ID</span><UInput class="admin-input" :model-value="filters.id" type="number" @update:model-value="filters.id = String($event ?? '')" placeholder="精确匹配" @keyup.enter="applyFilters" /></label>
          <label class="note-filter-field"><span>作者 ID</span><UInput class="admin-input" :model-value="filters.authorId" type="number" @update:model-value="filters.authorId = String($event ?? '')" placeholder="精确匹配" @keyup.enter="applyFilters" /></label>
          <label class="note-filter-field"><span>作者用户名</span><UInput class="admin-input" v-model="filters.username" placeholder="输入用户名" @keyup.enter="applyFilters" /></label>
          <label class="note-filter-field"><span>标签</span><UInput class="admin-input" v-model="filters.tag" placeholder="不含 #" @keyup.enter="applyFilters" /></label>
          <label class="note-filter-field"><span>可见性</span><USelect class="admin-select" :model-value="filters.visibility || 'all'" :items="visibilityOptions" @update:model-value="setSelectFilter('visibility', $event)" /></label>
          <label class="note-filter-field"><span>创建日期（从）</span><UInput class="admin-input" v-model="filters.createdFrom" type="date" @update:model-value="applyFilters" /></label>
          <label class="note-filter-field"><span>创建日期（至）</span><UInput class="admin-input" v-model="filters.createdTo" type="date" @update:model-value="applyFilters" /></label>
          <label class="note-filter-field"><span>全站置顶</span><USelect class="admin-select" :model-value="filters.pinned || 'all'" :items="booleanOptions('全站置顶')" @update:model-value="setSelectFilter('pinned', $event)" /></label>
          <label class="note-filter-field"><span>附件</span><USelect class="admin-select" :model-value="filters.hasAttachment || 'all'" :items="booleanOptions('附件')" @update:model-value="setSelectFilter('hasAttachment', $event)" /></label>
          <label class="note-filter-field"><span>排序方式</span><USelect class="admin-select" :model-value="filters.sort || 'all'" :items="sortOptions" @update:model-value="setSelectFilter('sort', $event)" /></label>
        </div>
      </section>

      <AdminSelectionBar :selected="selected.length" :total="rows.length" :all-selected="allSelected" :disabled="loading || actionLoading" scope-label="全选当前页" @select-all="toggleAll" @clear="clearSelection">
        <template #summary>已选 {{ selected.length }} 条笔记</template>
        <UButton class="admin-action" v-if="!recycleBin && canTrash" size="sm" color="warning" variant="soft" :disabled="!selected.length" :loading="actionLoading" @click="batchTrash">移入回收站</UButton>
        <UButton class="admin-action" v-if="recycleBin && canRestore" size="sm" color="primary" variant="soft" :disabled="!selected.length" :loading="actionLoading" @click="batchRestore">恢复所选</UButton>
        <UButton class="admin-action" v-if="recycleBin && canPermanentlyDelete" size="sm" color="error" variant="soft" :disabled="!selected.length" :loading="actionLoading" @click="batchPermanentDelete">永久删除所选</UButton>
      </AdminSelectionBar>
      <div v-if="recycleBin ? (canRestore || canPermanentlyDelete) : canTrash" class="note-filtered-actions">
        <span>当前筛选共 {{ total }} 条 · 以下操作包含其他页</span>
        <div>
          <UButton class="admin-action" v-if="!recycleBin && canTrash" size="sm" color="warning" variant="soft" :disabled="!total" :loading="actionLoading" @click="batchFiltered">全选当前筛选结果并移入回收站</UButton>
          <UButton class="admin-action" v-if="recycleBin && canRestore" size="sm" color="primary" variant="soft" :disabled="!total" :loading="actionLoading" @click="batchFilteredRestore">全选当前筛选结果并恢复</UButton>
          <UButton class="admin-action" v-if="recycleBin && canPermanentlyDelete" size="sm" color="error" variant="soft" :disabled="!total" :loading="actionLoading" @click="batchFilteredPermanentDelete">全选当前筛选结果并永久删除</UButton>
        </div>
      </div>

      <div class="note-list" :class="theme?.border || 'border-slate-200 dark:border-slate-700'">
        <div v-if="loading" class="note-empty"><UIcon name="i-heroicons-arrow-path" class="h-4 w-4 animate-spin" />正在读取笔记…</div>
        <div v-else-if="!rows.length" class="note-empty"><UIcon name="i-heroicons-inbox" class="h-6 w-6" />当前筛选下暂无笔记</div>
        <template v-else>
          <article v-for="row in rows" :key="row.id" class="note-list-row">
            <input v-model="selected" class="note-row-check" type="checkbox" :value="row.id" :aria-label="`选择笔记 ${row.id}`" />
            <div class="note-row-main">
              <div class="note-cell">
                <button class="note-title-button" @click="toggleDetail(row.id)">
                  <span class="note-id">#{{ row.id }}</span>
                  <span class="note-content font-medium">{{ oneLine(row.content) || '（仅附件）' }}</span>
                </button>
                <UBadge v-if="row.is_guestbook" class="admin-badge mt-1.5" color="primary" size="xs" variant="soft">规范留言板 · 不可作为普通笔记删除</UBadge>
              </div>
              <div class="note-row-meta">
                <span>作者：<span class="font-medium">{{ row.username || row.user_id }}</span><span v-if="row.username" class="ml-1 text-xs" :class="theme?.mutedText || 'text-slate-500'">ID {{ row.user_id }}</span></span>
                <span><UBadge class="admin-badge" color="neutral" size="xs" variant="soft">{{ visibilityLabel(row.visibility) }}</UBadge></span>
                <span>{{ recycleBin ? '删除时间' : '创建时间' }}：{{ formatDate(recycleBin ? row.deleted_at : row.created_at) }}</span>
              </div>
              <div v-if="detailId === row.id">
                <div class="note-detail-card" :class="theme?.border || 'border-slate-200 dark:border-slate-700'">
                  <div class="mb-2 text-xs font-semibold uppercase tracking-wide" :class="theme?.mutedText || 'text-slate-500'">笔记正文</div>
                  <pre class="max-h-64 overflow-auto whitespace-pre-wrap text-xs leading-5" :class="theme?.text || 'text-slate-700 dark:text-slate-200'">{{ row.content || '（无正文）' }}</pre>
                  <div class="mt-3 text-xs" :class="theme?.mutedText || 'text-slate-500'">点赞 {{ row.like_count || 0 }} · 全站置顶 {{ row.pinned ? '是' : '否' }} · 个人置顶 {{ row.personal_pinned ? '是' : '否' }}</div>
                  <div v-if="recycleBin" class="mt-1 text-xs" :class="theme?.mutedText || 'text-slate-500'">删除原因：{{ row.deleted_reason || '未记录' }}</div>
                </div>
              </div>
            </div>
                <div class="note-row-actions">
                  <UButton class="admin-action" size="sm" variant="soft" color="neutral" @click="toggleDetail(row.id)">{{ detailId === row.id ? '收起' : '详情' }}</UButton>
                  <template v-if="!recycleBin && !row.is_guestbook">
                    <UButton class="admin-action" v-if="canEdit" size="sm" variant="soft" color="primary" :loading="actionLoading" @click="editOne(row)">编辑</UButton>
                    <UButton class="admin-action" v-if="canChangeVisibility" size="sm" variant="soft" color="primary" :loading="actionLoading" @click="changeVisibilityOne(row)">可见性</UButton>
                    <UButton class="admin-action" v-if="canChangePublishTime" size="sm" variant="soft" color="primary" :loading="actionLoading" @click="changePublishTimeOne(row)">发布时间</UButton>
                    <UButton class="admin-action" v-if="canPinGlobal" size="sm" variant="soft" color="primary" :loading="actionLoading" @click="toggleGlobalPinOne(row)">{{ row.pinned ? '取消全站置顶' : '全站置顶' }}</UButton>
                  </template>
                  <UButton class="admin-action" v-if="!recycleBin && !row.is_guestbook && canTrash" size="sm" variant="soft" color="warning" :loading="actionLoading" @click="trashOne(row.id)">移入回收站</UButton>
                  <UButton class="admin-action" v-if="recycleBin && !row.is_guestbook && canRestore" size="sm" variant="soft" color="primary" :loading="actionLoading" @click="restoreOne(row.id)">恢复</UButton>
                  <UButton class="admin-action" v-if="recycleBin && !row.is_guestbook && canPermanentlyDelete" size="sm" variant="soft" color="error" :loading="actionLoading" @click="permanentDeleteOne(row.id)">永久删除</UButton>
                </div>

          </article>
        </template>
      </div>

      <div class="note-pagination" :class="theme?.mutedText || 'text-slate-500'">
        <span>共 {{ total }} 条 · 每页 {{ pageSize }} 条</span>
        <div class="flex items-center gap-2">
          <UButton class="admin-action" size="sm" variant="soft" color="neutral" :disabled="page <= 1 || loading" @click="page--; load()">上一页</UButton>
          <span class="min-w-16 text-center">第 {{ page }} 页</span>
          <UButton class="admin-action" size="sm" variant="soft" color="neutral" :disabled="page * pageSize >= total || loading" @click="page++; load()">下一页</UButton>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import AdminSelectionBar from '~/components/admin/AdminSelectionBar.vue'
import { runConfirmedFilteredLifecycle } from '~/utils/note-lifecycle-confirmation'
import { onDeactivated, onActivated, computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { deleteRequest, getRequest, postRequest, putRequest } from '~/utils/api'
import { useAdminCapabilities } from '~/composables/useAdminCapabilities'
import { createNoteManagerPermissionHandler } from '~/utils/note-manager-permission'

const props = defineProps<{ recycleBin?: boolean; theme?: any }>()
const toast = useToast()
const { can, refreshCapabilities } = useAdminCapabilities()
const canTrash = computed(() => can('notes.trash'))
const canRestore = computed(() => can('notes.restore'))
const canPermanentlyDelete = computed(() => can('notes.delete_permanently'))
const canEdit = computed(() => can('notes.edit'))
const canChangeVisibility = computed(() => can('notes.change_visibility'))
const canChangePublishTime = computed(() => can('notes.change_publish_time'))
const canPinGlobal = computed(() => can('notes.pin_global'))
const isPrimaryAdmin = ref(false)
const retentionDays = ref(0)
const notifyByPrimary = ref(false)
const retentionLoading = ref(false)
const retentionOptions = [
  { label: '永不自动清理', value: 0 },
  { label: '7 天', value: 7 },
  { label: '30 天', value: 30 },
  { label: '90 天', value: 90 },
  { label: '180 天', value: 180 },
  { label: '365 天', value: 365 }
]
const loading = ref(false)
const actionLoading = ref(false)
const rows = ref<any[]>([])
const selected = ref<number[]>([])
const detailId = ref<number | null>(null)
const page = ref(1)
const pageSize = 20
const total = ref(0)
const filters = reactive({ keyword: '', id: '', authorId: '', username: '', tag: '', visibility: '', createdFrom: '', createdTo: '', pinned: '', hasAttachment: '', sort: '' })
const visibilityOptions = [
  { label: '全部可见性', value: 'all' },
  { label: '公开', value: 'public' },
  { label: '登录用户', value: 'users' },
  { label: '联系人', value: 'contacts' },
  { label: '私密', value: 'private' }
]
const booleanOptions = (label: string) => [{ label: `${label}：全部`, value: 'all' }, { label: `${label}：是`, value: 'true' }, { label: `${label}：否`, value: 'false' }]
const sortOptions = computed(() => props.recycleBin
  ? [{ label: '默认排序', value: 'all' }, { label: '最新删除', value: 'deleted_desc' }, { label: '最早删除', value: 'deleted_asc' }, { label: '最新创建', value: 'created_desc' }, { label: '最早创建', value: 'created_asc' }]
  : [{ label: '默认排序', value: 'all' }, { label: '最新创建', value: 'created_desc' }, { label: '最早创建', value: 'created_asc' }, { label: '置顶优先', value: 'pinned' }])
const endpoint = computed(() => props.recycleBin ? 'admin/recycle-bin' : 'admin/notes')
const allSelected = computed(() => rows.value.length > 0 && rows.value.every((row) => selected.value.includes(row.id)))

const formatDate = (value: any) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value).replace('T', ' ').replace('Z', '') : date.toLocaleString('zh-CN', { hour12: false })
}
const oneLine = (value: any) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, 120)
const visibilityLabel = (value: string) => visibilityOptions.find((item) => item.value === value)?.label || value || '公开'
const query = () => ({ page: page.value, pageSize, keyword: filters.keyword, id: filters.id, authorId: filters.authorId, username: filters.username, tag: filters.tag, visibility: filters.visibility, createdFrom: filters.createdFrom, createdTo: filters.createdTo, pinned: filters.pinned, hasAttachment: filters.hasAttachment, sort: filters.sort })
const applyFilters = () => {
  page.value = 1
  clearSelection()
  void load()
}
const setSelectFilter = (key: 'visibility' | 'pinned' | 'hasAttachment' | 'sort', value: string) => {
  filters[key] = value === 'all' ? '' : value
  applyFilters()
}
const resetFilters = () => {
  Object.assign(filters, { keyword: '', id: '', authorId: '', username: '', tag: '', visibility: '', createdFrom: '', createdTo: '', pinned: '', hasAttachment: '', sort: '' })
  applyFilters()
}

const permissionChanged = createNoteManagerPermissionHandler({
  clearState: () => {
    rows.value = []
    total.value = 0
    selected.value = []
    detailId.value = null
  },
  refreshCapabilities,
  notify: () => toast.add({ title: '权限已变化', description: '当前权限已变化，请刷新页面', color: 'warning' })
})
let resetScheduled = false
const resetPermissionGuard = () => {
  if (resetScheduled) return
  resetScheduled = true
  queueMicrotask(() => {
    resetScheduled = false
    permissionChanged.reset()
  })
}
const load = async () => {
  loading.value = true
  try {
    const response = await getRequest<any>(endpoint.value, query(), { silent: true })
    if (response?.status === 403) {
      await permissionChanged()
    } else if (response?.code === 1) {
      rows.value = Array.isArray(response.data?.items) ? response.data.items : []
      total.value = Number(response.data?.total || 0)
      selected.value = selected.value.filter((id) => rows.value.some((row) => row.id === id))
      detailId.value = null
    } else {
      rows.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
  }
}
// Each return may follow a change in another content/recycle-bin view.
let needsRefresh = false
onDeactivated(() => { needsRefresh = true })
onActivated(() => { if (needsRefresh) { needsRefresh = false; void load() } })
onMounted(() => {
  window.addEventListener('admin-capabilities-invalidated', resetPermissionGuard)
  void load()
  if (props.recycleBin) void loadRetentionSettings()
})
onBeforeUnmount(() => window.removeEventListener('admin-capabilities-invalidated', resetPermissionGuard))
const clearSelection = () => { selected.value = [] }
const toggleAll = () => {
  selected.value = allSelected.value ? [] : rows.value.map((row) => row.id)
}
const toggleDetail = (id: number) => { detailId.value = detailId.value === id ? null : id }
const confirmPermanent = (count: number) => typeof window === 'undefined' || window.confirm(`将永久删除 ${count} 条已在回收站的笔记，且不可恢复。是否继续？`)
const runAction = async (request: () => Promise<any>) => {
  actionLoading.value = true
  try {
    const response = await request()
    if (response?.status === 403) {
      await permissionChanged()
    } else if (response?.code === 1) {
      const result = response.data || {}
      const succeeded = Number(result.succeeded || 0)
      const failed = Number(result.failed || 0)
      const failures = Array.isArray(result.items) ? result.items.filter((item: any) => !item?.ok) : []
      const detail = failed > 0
        ? `成功 ${succeeded} 项，失败 ${failed} 项${failures.length ? `：${failures.map((item: any) => item.reason || '操作失败').join('；')}` : ''}`
        : (response.msg || '操作完成')
      toast.add({ title: failed > 0 ? '部分操作未完成' : '操作完成', description: detail, color: failed > 0 ? 'warning' : 'success' })
      clearSelection()
      await load()
    } else {
      toast.add({ title: '操作失败', description: response?.msg || '请缩小筛选范围后重试；如问题持续，请稍后再试', color: 'error' })
    }
  } catch (error: any) {
    toast.add({ title: '操作失败', description: error?.data?.msg || error?.message || '请缩小筛选范围后重试；如问题持续，请稍后再试', color: 'error' })
  } finally {
    actionLoading.value = false
  }
}
const trashOne = (id: number) => runAction(() => postRequest(`admin/notes/${id}/trash`, { reason: 'admin request' }, { silent: true }))
const restoreOne = (id: number) => runAction(() => postRequest(`admin/recycle-bin/${id}/restore`, {}, { silent: true }))
const permanentDeleteOne = (id: number) => {
  if (!confirmPermanent(1)) return
  return runAction(() => deleteRequest(`admin/recycle-bin/${id}`, undefined, { silent: true }))
}
const editOne = (row: any) => {
  if (typeof window === 'undefined' || !canEdit.value) return
  const content = window.prompt('编辑笔记正文（留空表示空正文）', String(row.content || ''))
  if (content === null) return
  return runAction(() => putRequest(`admin/notes/${row.id}`, { content }, { silent: true }))
}
const changeVisibilityOne = (row: any) => {
  if (typeof window === 'undefined' || !canChangeVisibility.value) return
  const visibility = window.prompt('输入可见性：public / users / contacts / private', String(row.visibility || 'public'))
  if (!visibility) return
  return runAction(() => putRequest(`admin/notes/${row.id}/visibility`, { visibility, private: visibility === 'private' }, { silent: true }))
}
const changePublishTimeOne = (row: any) => {
  if (typeof window === 'undefined' || !canChangePublishTime.value) return
  const createdAt = window.prompt('输入发布时间（ISO 8601），取消则不修改', String(row.created_at || ''))
  if (!createdAt) return
  return runAction(() => putRequest(`admin/notes/${row.id}/publish-time`, { created_at: createdAt }, { silent: true }))
}
const toggleGlobalPinOne = (row: any) => {
  if (!canPinGlobal.value) return
  return runAction(() => putRequest(`admin/notes/${row.id}/pin/global`, { pinned: !row.pinned }, { silent: true }))
}
const batchTrash = () => runAction(() => postRequest('admin/notes/batch-trash', { ids: selected.value, reason: 'admin batch request' }, { silent: true }))
const batchRestore = () => runAction(() => postRequest('admin/recycle-bin/batch-restore', { ids: selected.value }, { silent: true }))
const batchPermanentDelete = () => {
  if (!confirmPermanent(selected.value.length)) return
  return runAction(() => postRequest('admin/recycle-bin/batch-permanent-delete', { ids: selected.value, reason: 'admin batch request' }, { silent: true }))
}
const confirmInBrowser = (message: string) => typeof window === 'undefined' || window.confirm(message)
const batchFiltered = () => runConfirmedFilteredLifecycle('trash', total.value, confirmInBrowser, () => runAction(() => postRequest('admin/notes/batch-trash-filtered', { filter: query(), reason: 'filtered batch request' }, { silent: true })))
const batchFilteredRestore = () => runConfirmedFilteredLifecycle('restore', total.value, confirmInBrowser, () => runAction(() => postRequest('admin/recycle-bin/batch-restore-filtered', { filter: query() }, { silent: true })))
const batchFilteredPermanentDelete = () => runConfirmedFilteredLifecycle('permanent-delete', total.value, confirmInBrowser, () => runAction(() => postRequest('admin/recycle-bin/batch-permanent-delete-filtered', { filter: query(), reason: 'filtered batch request' }, { silent: true })))
const loadRetentionSettings = async () => {
  const auth = await getRequest<any>('admin/authorization/me', undefined, { silent: true })
  isPrimaryAdmin.value = auth?.code === 1 && auth?.data?.is_primary_admin === true
  if (!isPrimaryAdmin.value) return
  const settings = await getRequest<any>('settings', undefined, { silent: true })
  if (settings?.code === 1) {
    retentionDays.value = Number(settings.data?.recycleBinRetentionDays || 0)
    notifyByPrimary.value = settings.data?.notifyNoteDeletionByPrimary === true
  }
}
const saveRetention = async () => {
  if (!isPrimaryAdmin.value) return
  const next = Number(retentionDays.value || 0)
  const previous = Number((await getRequest<any>('settings', undefined, { silent: true }))?.data?.recycleBinRetentionDays || 0)
  if (next < previous && typeof window !== 'undefined' && !window.confirm('缩短保留期限会影响已有回收站笔记，已到期内容将在下次任务中永久删除。是否继续？')) {
    retentionDays.value = previous
    return
  }
  retentionLoading.value = true
  try {
    const response = await putRequest<any>('settings', { recycleBinRetentionDays: next, notifyNoteDeletionByPrimary: notifyByPrimary.value }, { silent: true })
    if (response?.code === 1) toast.add({ title: '自动清理设置已保存', color: 'success' })
    else toast.add({ title: '自动清理设置保存失败', description: response?.msg || '请稍后重试', color: 'error' })
  } finally {
    retentionLoading.value = false
  }
}
watch(() => props.recycleBin, () => { page.value = 1; clearSelection(); load(); if (props.recycleBin) void loadRetentionSettings() })
</script>

<style scoped>
.note-manager { min-width: 0; overflow: hidden; container-type: inline-size; }
.note-manager-body { display: flex; flex-direction: column; gap: var(--admin-gap, 12px); padding: 0 var(--admin-space, 16px) var(--admin-space, 16px); }
.note-manager .note-policy-card, .note-manager .note-filter-card, .note-manager .note-detail-card { border: 1px solid var(--admin-line); border-radius: var(--admin-radius, 8px); padding: var(--admin-space, 16px); }
.note-policy-card { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--admin-gap, 12px); margin-top: 16px; }
.note-policy-copy, .note-policy-controls, .note-notify-toggle { display: flex; align-items: center; gap: var(--admin-gap, 12px); min-width: 0; }
.note-policy-controls { flex-wrap: wrap; }
.note-policy-icon { display: inline-flex; color: var(--admin-accent); }
.note-notify-toggle { font-size: 12px; }
.note-section-heading { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: var(--admin-gap, 12px); margin-bottom: 12px; }
.note-filter-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: var(--admin-gap, 12px); }
.note-filter-field { display: flex; min-width: 0; flex-direction: column; gap: 6px; }
.note-filter-field > span { font-size: 12px; font-weight: 600; color: var(--admin-muted); }
.note-filtered-actions, .note-filtered-actions > div { display: flex; align-items: center; flex-wrap: wrap; gap: var(--admin-gap, 12px); }
.note-filtered-actions { padding: var(--admin-space, 16px); border: 1px solid var(--admin-line); border-radius: var(--admin-radius, 8px); justify-content: space-between; color: var(--admin-muted); font-size: 12px; }
.note-filtered-actions > div { justify-content: flex-end; }
.note-list { border: 1px solid var(--admin-line); border-radius: var(--admin-radius, 8px); overflow: hidden; }
.note-list-row { display: grid; grid-template-columns: 16px minmax(0, 1fr) minmax(200px, 30%); align-items: start; gap: var(--admin-gap, 12px); padding: var(--admin-space, 16px); }
.note-list-row + .note-list-row { border-top: 1px solid var(--admin-line); }
.note-list-row:hover { background: var(--admin-subtle); }
.note-row-check { margin-top: 4px; accent-color: var(--admin-accent); }
.note-row-main, .note-cell { min-width: 0; }
.note-title-button { display: flex; align-items: baseline; gap: 8px; width: 100%; text-align: left; font-size: 14px; }
.note-content { min-width: 0; overflow-wrap: anywhere; }
.note-id { flex: none; font-size: 11px; color: var(--admin-muted); }
.note-title-button:hover .note-content { text-decoration: underline; text-underline-offset: 3px; }
.note-title-button:focus-visible { outline: 2px solid var(--admin-accent); outline-offset: 3px; border-radius: 3px; }
.note-row-meta { display: flex; align-items: center; flex-wrap: wrap; gap: var(--admin-gap, 12px); margin-top: 12px; font-size: 12px; color: var(--admin-muted); }
.note-row-actions { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: var(--admin-gap, 12px); }
.note-detail-card { margin-top: 12px; background: var(--admin-subtle); }
.note-pagination { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--admin-gap, 12px); font-size: 12px; }
.note-empty { display: flex; align-items: center; justify-content: center; gap: 12px; min-height: 160px; color: var(--admin-muted); font-size: 13px; }
@container (max-width: 760px) {
  .note-list-row { grid-template-columns: 16px minmax(0, 1fr); }
  .note-row-actions { grid-column: 2; justify-content: flex-start; }
  .note-filtered-actions > div { justify-content: flex-start; }
}
</style>
