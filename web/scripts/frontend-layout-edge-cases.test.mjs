import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAdminPanelSourceSync } from './admin-panel-source.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const read = (path) => readFileSync(resolve(root, path), 'utf8').replace(/\r\n?/g, '\n')
const assert = (condition, message) => {
  if (!condition) {
    console.error(message)
    process.exit(1)
  }
}

const appVue = read('app.vue')
const addForm = read('components/index/AddForm.vue')
const audioRecorder = read('components/index/AudioRecorder.vue')
const messageEditDialog = read('components/index/MessageEditDialog.vue')
const messageList = [read('components/index/MessageList.vue'), messageEditDialog, read('utils/message-list-media.ts'), read('utils/message-content-layout.ts'), read('utils/message-target-navigation.ts')].join('\n')
const messageStore = read('store/message.ts')
const appConfig = read('app.config.ts')
const notificationCenter = read('components/index/UserNotificationCenter.vue')
const searchMode = read('components/index/Searchmode.vue')
const authLogin = read('pages/auth/login.vue')
const authRegister = read('pages/auth/register.vue')
const homePage = [read('pages/index.vue'), read('composables/useHomeLayout.ts'), read('composables/useHomePager.ts'), read('composables/useHomeNotifications.ts'), read('composables/useHomeGallery.ts'), read('components/index/HomeGallery.vue')].join('\n')
const builtinComments = read('components/comments/BuiltinComments.vue')
const infoFeedList = read('components/index/InfoFeedList.vue')
const markdownRenderer = [read('components/index/MarkdownRenderer.vue'), read('utils/rendered-attachment.ts'), read('utils/rendered-table-dialog.ts')].join('\n')
const renderedMediaLayout = read('utils/rendered-media-layout.ts')
const renderedTaskList = read('utils/rendered-task-list.ts')
const renderedTableEnhancer = read('utils/rendered-table-enhancer.ts')
const statusPanel = readAdminPanelSourceSync().replace(/\r\n?/g, '\n')
const calendarWidget = read('components/widgets/CalendarWidget.vue')
const mediaUpload = read('utils/media-upload.ts')
const fancyboxVideoClose = read('utils/fancybox-video-close.ts')
const mediaFancybox = [read('utils/media-fancybox.ts'), read('utils/media-viewer-delegation.ts')].join('\n')
const userStore = read('store/user.ts')
const floatingCss = read('assets/css/tailwind.css')
const attachmentAudioCss = read('assets/css/attachment-audio-player.css')
const backendRouter = read('../internal/routers/routers.go')
const ensureFancyboxVideoThumbnailBody = fancyboxVideoClose.slice(
  fancyboxVideoClose.indexOf('export const ensureFancyboxVideoThumbnail'),
  fancyboxVideoClose.indexOf('export const ensureFancyboxVideoThumbnail') + 4000
)
const prepareFancyboxVideoSlideBody = fancyboxVideoClose.slice(
  fancyboxVideoClose.indexOf('export const prepareFancyboxHtml5VideoSlide'),
  fancyboxVideoClose.indexOf('export const ensureFancyboxVideoThumbnail')
)

const sourceSlice = (source, start, end) => {
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  return from >= 0 && to > from ? source.slice(from, to) : ''
}
const renderedAdaptiveColumnWidthBody = sourceSlice(markdownRenderer, 'const adaptiveRenderedTableColumnWidths', 'const applyAdaptiveRenderedTableColumns')
const renderedTableResizeHandlesBody = sourceSlice(markdownRenderer, 'const ensureRenderedTableResizeHandles', 'const openRenderedTableExpand')
const regressionAdaptiveColumnWidths = (naturalWidths, availableWidth, minWidth = 48) => {
  const columnCount = naturalWidths.length
  const safeAvailable = Math.max(minWidth * columnCount, Math.floor(availableWidth || 0))
  const average = safeAvailable / columnCount
  const natural = naturalWidths.map((width) => Math.max(minWidth, Math.ceil(width)))
  if (natural.every((width) => width <= average)) {
    const base = Math.floor(average)
    const remainder = safeAvailable - base * columnCount
    return Array.from({ length: columnCount }, (_, index) => base + (index < remainder ? 1 : 0))
  }
  let widths = natural.map((width) => Math.max(minWidth, width))
  const total = widths.reduce((sum, width) => sum + width, 0)
  if (total < safeAvailable) {
    const extra = safeAvailable - total
    const share = Math.floor(extra / columnCount)
    const remainder = extra - share * columnCount
    widths = widths.map((width, index) => width + share + (index < remainder ? 1 : 0))
  }
  return widths.map((width) => Math.max(minWidth, Math.ceil(width)))
}

assert(
  JSON.stringify(regressionAdaptiveColumnWidths([52, 90, 120], 600)) === JSON.stringify([200, 200, 200]) &&
    JSON.stringify(regressionAdaptiveColumnWidths([52, 360, 80], 600)) === JSON.stringify([88, 396, 116]) &&
    JSON.stringify(regressionAdaptiveColumnWidths([52, 900, 80], 600)) === JSON.stringify([52, 900, 80]),
  'expanded table adaptive width rule must keep all columns equal when every natural width fits the average, only reallocating width when a column exceeds the average'
)

assert(
  renderedAdaptiveColumnWidthBody.includes('natural.every((width) => width <= average)') &&
    renderedAdaptiveColumnWidthBody.includes('safeAvailable - base * columnCount') &&
    renderedAdaptiveColumnWidthBody.includes('index < remainder ? 1 : 0') &&
    !renderedAdaptiveColumnWidthBody.includes('width <= average ?'),
  'rendered expanded table column widths must follow the average-first distribution rule'
)

assert(
  markdownRenderer.includes('.rendered-table-expand-scroll {\n  min-width: 0;\n  min-height: 0;\n  overflow: auto;\n  padding: 12px;\n  scrollbar-gutter: stable;'),
  'rendered expanded table scroll containers must reserve stable scrollbar gutter so vertical overflow does not shrink the table width'
)

const regressionHasRealOverflow = (scrollSize, clientSize, tolerance = 2) => scrollSize - clientSize > tolerance

assert(
  !regressionHasRealOverflow(873, 872) &&
    !regressionHasRealOverflow(874, 872) &&
    regressionHasRealOverflow(875, 872) &&
    regressionHasRealOverflow(900, 872),
  'expanded table scrollbars must ignore <=2px pseudo overflow while preserving real overflow'
)

assert(
  markdownRenderer.includes('const RENDERED_TABLE_SCROLL_OVERFLOW_TOLERANCE = 2') &&
    markdownRenderer.includes('scroll.scrollWidth - scroll.clientWidth > RENDERED_TABLE_SCROLL_OVERFLOW_TOLERANCE') &&
    markdownRenderer.includes('scroll.scrollHeight - scroll.clientHeight > RENDERED_TABLE_SCROLL_OVERFLOW_TOLERANCE') &&
    markdownRenderer.includes("scroll.classList.toggle('has-real-horizontal-overflow', horizontalOverflow)") &&
    markdownRenderer.includes("scroll.classList.toggle('has-real-vertical-overflow', verticalOverflow)"),
  'rendered expanded table scrollbars must be controlled by real horizontal and vertical overflow detection'
)

assert(
  markdownRenderer.includes('.rendered-table-expand-scroll:not(.has-real-horizontal-overflow) {\n  overflow-x: hidden;\n}') &&
    markdownRenderer.includes('.rendered-table-expand-scroll:not(.has-real-vertical-overflow) {\n  overflow-y: hidden;\n}'),
  'expanded table scroll containers must hide only the axis that does not have real overflow'
)

assert(
  renderedTableResizeHandlesBody.includes("rowHandle.className = 'rendered-table-expand-row-resize-handle'") &&
    renderedTableResizeHandlesBody.includes("columnHandle.className = 'rendered-table-expand-column-resize-handle'") &&
    markdownRenderer.includes('.rendered-table-expand-row-resize-handle {\n  left: 0;\n  right: 0;\n  bottom: -0.5px;\n  height: 1px;') &&
    markdownRenderer.includes('.rendered-table-expand-column-resize-handle {\n  top: 0;\n  right: -0.5px;\n  bottom: 0;\n  width: 1px;') &&
    !renderedTableResizeHandlesBody.includes("classList.add('is-table-edge')") &&
    !markdownRenderer.includes('.rendered-table-expand-row-resize-handle.is-table-edge') &&
    !markdownRenderer.includes('.rendered-table-expand-column-resize-handle.is-table-edge') &&
    !renderedTableResizeHandlesBody.includes('rowIndex < rows.length - 1') &&
    !renderedTableResizeHandlesBody.includes('cellIndex < row.cells.length - 1'),
  'rendered expanded table resizing must include the bottom and right borders with the same border-centered hit geometry'
)

assert(
  markdownRenderer.includes('const RENDERED_TABLE_CELL_HORIZONTAL_PADDING = 18') &&
    markdownRenderer.includes('}, RENDERED_TABLE_CELL_HORIZONTAL_PADDING)') &&
    markdownRenderer.includes('  padding: 7px 8px;\n  border: 1px solid rgba(148, 163, 184, 0.42);') &&
    !markdownRenderer.includes('  padding: 9px 10px;\n  border: 1px solid rgba(148, 163, 184, 0.42);'),
  'published expanded table cells must use the same horizontal padding and width estimate baseline as the editor expanded table'
)

assert(!addForm.includes('preview-card'), 'the composer must not duplicate the note preview while uploading')

assert(
  /toaster:\s*\{\s*slots:\s*\{\s*viewport:\s*'z-\[10080\]'/.test(appConfig),
  'global notifications must render above expanded table overlays'
)

assert(
  addForm.includes('.editor-toolbar') &&
    addForm.includes('position: relative;') &&
    !addForm.includes('position: sticky; bottom: 0;') &&
    backendRouter.includes('filePath := filepath.Join("./public", strings.TrimPrefix(cleanPath, "/"))') &&
    backendRouter.includes('c.File("./public/index.html")') &&
    !backendRouter.includes('static.Serve("/", static.LocalFile("./public", true))'),
  'publish toolbar must stay in normal flow after editor resize, and backend static serving must not intercept SPA refresh fallback'
)

assert(
  addForm.includes("class=\"publish-time-option\"") &&
    addForm.includes("'is-current': hour === publishCurrentHour") &&
    addForm.includes("'is-current': minute === publishCurrentMinute"),
  'publish time picker must keep the shared current-time classes'
)

assert(
  messageEditDialog.includes("class=\"publish-time-option\"") &&
    messageEditDialog.includes("'is-current': hour === editPublishCurrentHour") &&
    messageEditDialog.includes("'is-current': minute === editPublishCurrentMinute"),
  'edit time picker must use the same shared current-time classes as publish'
)

assert(
  floatingCss.includes('.publish-datetime-menu .publish-time-option.is-current:not(.is-selected)') &&
    floatingCss.indexOf('.publish-datetime-menu .publish-time-option.is-current:not(.is-selected)') <
      floatingCss.indexOf('.publish-datetime-menu .publish-time-option.is-current.is-selected'),
  'current time state must be blue unless the option is selected, where selected orange wins'
)

assert(
  homePage.includes('<UCard class="search-card mb-3" :ui="{ body: \'p-5 md:p-6\' }">\n              <UserNotificationCenter') &&
    notificationCenter.includes('notification-feed-panel notification-board-wrap') &&
    notificationCenter.includes('margin:0;') &&
    notificationCenter.includes('padding:0;') &&
    notificationCenter.includes('border:0;') &&
    notificationCenter.includes('border-radius:0;') &&
    notificationCenter.includes('background:transparent;') &&
    notificationCenter.includes('box-shadow:none;') &&
    !notificationCenter.includes('--notice-frame-line') &&
    !notificationCenter.includes('.notification-center::before {') &&
    !notificationCenter.includes('box-shadow:0 14px 28px rgba(2,6,23,.45);') &&
    notificationCenter.includes('.notification-title-row { position:relative; display:block;') &&
    notificationCenter.includes('.notification-title { display:block; margin:0 0 14px;') &&
    notificationCenter.includes('.notification-subtitle { max-width:42rem; margin:2px auto 20px;') &&
    notificationCenter.includes('.notification-board-head { display:flex; align-items:center; justify-content:space-between; gap:8px; min-height:28px; margin:0 0 8px; }') &&
    notificationCenter.includes('.notification-count-title { min-width:0; margin:0;') &&
    notificationCenter.includes('.notification-board-wrap { box-sizing:border-box; max-width:48rem; margin:0 auto 8px; padding:8px;'),
  'notification page must use the same UCard.search-card outer frame as guestbook, with notification content no longer drawing its own frame'
)

assert(
  notificationCenter.includes('--notice-card: #ffffff;') &&
    notificationCenter.includes('--notice-card: rgba(15,23,42,.52);') &&
    notificationCenter.includes('--notice-card-shadow: 0 14px 30px rgba(15,23,42,.12);') &&
    notificationCenter.includes('--notice-card-shadow: 0 16px 32px rgba(2,6,23,.52);') &&
    notificationCenter.includes('通知 ({{ total }})') &&
    notificationCenter.includes('.notification-feed-item { position:relative; display:flex; gap:12px; padding:12px; border:1px solid var(--notice-border); border-radius:12px; background:var(--notice-card); color:var(--notice-text); box-shadow:var(--notice-card-shadow);') &&
    notificationCenter.includes('background:linear-gradient(0deg, rgba(59,130,246,.10), rgba(59,130,246,.10)), var(--notice-card);') &&
    notificationCenter.includes('background:linear-gradient(0deg, rgba(59,130,246,.14), rgba(59,130,246,.14)), var(--notice-card); box-shadow:inset 3px 0 0 rgba(59,130,246,.72), var(--notice-card-shadow);'),
  'notification cards must keep their own visible surface and framed shadow in light and dark modes, including unread and highlighted states'
)

assert(
  notificationCenter.includes('class="notification-refresh-button nw-action-btn nw-tooltip-anchor"') &&
  notificationCenter.includes('<div class="notification-board-head">') &&
  notificationCenter.includes('<div class="notification-actions">') &&
  notificationCenter.includes(':disabled="notificationRefreshing || loading" @click="refreshNotifications"') &&
  notificationCenter.includes('class="w-4 h-4" :class="{ \'animate-spin\': notificationRefreshing }"') &&
  notificationCenter.includes('const notificationRefreshing = ref(false)') &&
  notificationCenter.includes('const refreshNotifications = async () => {') &&
  notificationCenter.includes('setTimeout(() => {\n      notificationRefreshing.value = false\n    }, 300)') &&
  notificationCenter.includes('class="notification-text-button nw-action-btn nw-action-btn--label" :disabled="markingAll || unreadCount === 0"') &&
  notificationCenter.includes('class="reply-toggle nw-action-btn nw-action-btn--label"') &&
  notificationCenter.includes('.notification-refresh-button,\n.notification-text-button,\n.reply-toggle {') &&
  notificationCenter.includes('.notification-actions { display:flex; align-items:center; gap:8px; flex:0 0 auto; flex-wrap:wrap; justify-content:flex-end; max-width:70%; }') &&
  notificationCenter.includes('height:28px;') &&
  notificationCenter.includes('font-size:12px;') &&
  notificationCenter.includes('font-weight:650;') &&
  notificationCenter.includes('.notification-text-button,\n.reply-toggle { min-width:max-content; padding:0 8px; }') &&
  notificationCenter.includes('--nw-action-bg:rgba(51,65,85,.96);') &&
    !notificationCenter.includes('class="icon-action') &&
    !notificationCenter.includes('class="text-action') &&
    !notificationCenter.includes('.icon-action') &&
    !notificationCenter.includes('.text-action'),
  'notification refresh, mark-all-read, and reply buttons must use the shared general action button template'
)

assert(
  builtinComments.includes('class="comment-list-head"') &&
    builtinComments.includes('v-if="showCommentRefreshButton"') &&
    builtinComments.includes('class="comment-refresh-button nw-action-btn nw-tooltip-anchor"') &&
    builtinComments.includes(':disabled="commentsRefreshing"') &&
    builtinComments.includes('@click="refreshComments"') &&
    builtinComments.includes('name="i-mdi-refresh" class="w-4 h-4" :class="{ \'animate-spin\': commentsRefreshing }"') &&
    builtinComments.includes("const showCommentRefreshButton = computed(() => contextLabel.value === '留言' && !props.replyInputOnly)") &&
    builtinComments.includes('const commentsRefreshing = ref(false)') &&
    builtinComments.includes('const refreshComments = async () => {') &&
    builtinComments.includes('setTimeout(() => {\n      commentsRefreshing.value = false\n    }, 300)') &&
    builtinComments.includes('.comment-refresh-button {') &&
    builtinComments.includes('--nw-action-bg:var(--comment-toolbar-control-bg);') &&
    builtinComments.includes('.builtin-comments.comment-theme-dark .comment-refresh-button,') &&
    builtinComments.includes(':global(html.dark .builtin-comments .comment-refresh-button),') &&
    builtinComments.includes(':global(.dark .builtin-comments .comment-refresh-button) {') &&
    builtinComments.includes('--nw-action-bg: rgba(51, 65, 85, .96);'),
  'guestbook comments must expose the same spinning refresh action button as search and notifications'
)

assert(
  searchMode.includes('class="nw-modal-card search-modal-card"') &&
    /content: '[^']*bg-transparent dark:bg-transparent/.test(searchMode) &&
    searchMode.includes('color="primary"') &&
    searchMode.includes('class="search-input w-full"') &&
    searchMode.includes('class="search-modal-button nw-action-btn nw-action-btn--label"') &&
    !searchMode.includes('nw-action-btn--accent') &&
    searchMode.includes('.search-input :deep(input:focus)') &&
    searchMode.includes('rgba(249, 115, 22, .92)') &&
    !searchMode.includes('<UButton variant="ghost" color="neutral" @click="closeModal">取消</UButton>') &&
    !searchMode.includes('<UButton color="primary" @click="handleSearch">搜索</UButton>'),
  'site search modal must use orange input focus and shared general action-button templates for cancel/search'
)

assert(
  floatingCss.includes('.nw-modal-card {') &&
    floatingCss.includes('--nw-modal-bg: #111827;') &&
    floatingCss.includes('.nw-modal-card :where(input:focus, input:focus-visible, textarea:focus, textarea:focus-visible)') &&
    !floatingCss.includes('.nw-action-btn--accent {') &&
    !floatingCss.includes('--nw-modal-bg: var(--home-surface-dark-elevated') &&
    homePage.includes('class="nw-modal-card"') &&
    !homePage.includes('class="search-card nw-modal-card"') &&
    authLogin.includes('class="nw-modal-card is-dark auth-page-card') &&
    authRegister.includes('class="nw-modal-card is-dark auth-page-card') &&
    /content: '[^']*bg-transparent dark:bg-transparent/.test(authLogin),
  'search, login, and register dialog cards must share the single solid modal shell without default modal corner artifacts'
)

assert(
  homePage.includes('color="primary" placeholder="用户名"') &&
    homePage.includes(':color="remaining>0 ? \'primary\' : \'error\'"') &&
    homePage.includes('color="primary" @click="showForgot = false"') &&
    authLogin.includes('color="primary" placeholder="请输入用户名或已绑定邮箱"') &&
    authRegister.includes('color="primary" placeholder="请输入验证码"') &&
    !homePage.includes("color: 'success'") &&
    !authLogin.includes("color: 'success'") &&
    !authRegister.includes("color: 'success'"),
  'auth and forgot-password dialogs must use the amber brand controls'
)

assert(
  homePage.includes('class="profile-badge profile-badge-user">{{ isLoggedIn ? \'用户\' : \'访客\' }}</span>') &&
    homePage.includes('.profile-badge-user {\n  background: rgb(59, 130, 246);') &&
    homePage.includes('<UButton variant="ghost" color="info" class="auth-btn" aria-label="登录"') &&
    homePage.includes('.stats-login-prompt:hover { color: #2563eb; }') &&
    homePage.includes('html.dark .stats-login-prompt { color: #60a5fa; }') &&
    !homePage.includes('.profile-badge-user {\n  background: rgb(99, 102, 241);') &&
    !homePage.includes('<UButton variant="ghost" color="indigo" class="auth-btn" aria-label="登录"') &&
    !homePage.includes('color: rgba(79, 70, 229, 0.92);') &&
    !homePage.includes('.stats-login-prompt:hover { color: #4338ca; }'),
  'sidebar guest/user badge, login button, and login-required stats prompt must use the same blue family as the comment submit button'
)

assert(
  messageList.includes('class="search-results-title nw-content-panel-title">搜索</div>') &&
    messageList.includes('搜索内容：{{ activeFilterContent }}') &&
    messageList.includes('class="search-results-board-head nw-content-panel-toolbar"') &&
    messageList.includes('class="search-results-actions nw-content-panel-actions"') &&
    messageList.includes('class="search-results-refresh nw-content-panel-action nw-content-panel-action--icon nw-action-btn nw-tooltip-anchor"') &&
    messageList.includes('data-tooltip="刷新"') &&
    messageList.includes(':disabled="searchResultsRefreshing || isPageLoading || isDisplayQueryPending"') &&
    messageList.includes('name="i-mdi-refresh" class="w-4 h-4" :class="{ \'animate-spin\': searchResultsRefreshing }"') &&
    messageList.includes('@click="refreshSearchResults"') &&
    messageList.includes('const searchResultsRefreshing = ref(false)') &&
    messageList.includes('const refreshSearchResults = async () => {') &&
    messageList.includes('if (!disposed) searchRefreshTimer = setTimeout(() => {\n      searchRefreshTimer = null\n      searchResultsRefreshing.value = false\n    }, 300)') &&
    messageList.includes('if (searchRefreshTimer !== null) clearTimeout(searchRefreshTimer)') &&
    messageList.includes('class="search-results-back nw-content-panel-action nw-action-btn nw-action-btn--label"') &&
    messageList.includes('笔记 ({{ filteredResultCount }})') &&
    messageList.includes('v-if="!isPageLoading && !isDisplayQueryPending && displayMessages.length"') &&
    messageList.includes('class="search-results-count nw-content-panel-count nw-content-panel-count-placeholder search-results-count-placeholder" aria-hidden="true"') &&
    messageList.includes('v-if="props.pageReady && hasActiveFilters && (isPageLoading || isDisplayQueryPending || !displayMessages.length)" class="search-results-empty"') &&
    messageList.includes('v-if="isPageLoading || isDisplayQueryPending"') &&
    messageList.includes('v-if="!props.pageReady || !hasActiveFilters || (!isDisplayQueryPending && displayMessages.length)"') &&
    messageList.includes("(e: 'loading-change', loading: boolean): void") &&
    messageList.includes('const setPageLoading = (loading: boolean) => {') &&
    messageList.includes("emit('loading-change', loading)") &&
    messageList.includes('setPageLoading(true)') &&
    messageList.includes('setPageLoading(false)') &&
    !messageList.includes('listStabilityStyle') &&
    !messageList.includes('lockListHeight()') &&
    !messageList.includes('releaseListHeight()') &&
    messageList.includes('const stableDisplayMessages = ref<any[]>([])') &&
    messageList.includes("const currentDisplayQueryKey = computed(() => message.listQueryKey(pageQueryFor(1)))") &&
    messageList.includes('const isDisplayQueryPending = computed(() => Boolean(message.currentListQueryKey && message.currentListQueryKey !== currentDisplayQueryKey.value))') &&
    messageList.includes('if (isDisplayQueryPending.value) return []') &&
    messageList.includes('if (isPageLoading.value && stableDisplayQueryKey.value === currentDisplayQueryKey.value && stableDisplayMessages.value.length) return stableDisplayMessages.value') &&
    messageList.includes('v-if="showPager" class="pager-shell"') &&
    !messageList.includes('ref="prefetchSentinel"') &&
    messageList.includes('const showPager = computed(() => {') &&
    messageList.includes('class="search-results-empty-icon"') &&
    messageList.includes(":is=\"props.pageReady && hasActiveFilters ? resolveComponent('UCard') : 'div'\"") &&
    messageList.includes("import { resolveComponent } from 'vue'") &&
    messageList.includes("['search-card', 'search-results-panel', 'nw-content-panel-surface', 'mb-3', { 'is-dark': isContentDark }]") &&
    messageList.includes("ui: { body: 'p-5 md:p-6' }") &&
    messageList.includes("props.pageReady && hasActiveFilters ? 'search-results-list' : 'my-4'") &&
    messageList.includes('.search-results-list {') &&
    messageList.includes('width: calc(100% + 2rem + 2px);') &&
    messageList.includes('max-width: calc(56rem + 2px);') &&
    messageList.includes('margin: 0 calc(-1rem - 1px);') &&
    messageList.includes("'message-list-item w-full h-auto overflow-hidden flex flex-col justify-between'") &&
    messageList.includes("['content-container', innerContainerClass, listThemeClass, { 'is-dark': isContentDark") &&
    !messageList.includes('search-result-note-card') &&
    !messageList.includes('search-result-note-frame') &&
    !messageList.includes('search-result-note-frame--bounded') &&
    !messageList.includes("props.pageReady && hasActiveFilters ? innerContainerClass : ''") &&
    messageList.includes("return filtering ? 'flex-grow w-full' : 'flex-grow w-full px-1 sm:px-2'") &&
    !messageList.includes("['search-results-list', innerContainerClass]") &&
    messageList.includes('.search-card {') &&
    messageList.includes('border: 1px solid #e5e7eb;') &&
    messageList.includes('border-radius: var(--home-radius-panel);') &&
    messageList.includes('background: var(--home-surface-light);') &&
    messageList.includes('margin-top: 20px;') &&
    homePage.includes('.moments-header {\n  margin-bottom: 20px;\n}') &&
    messageList.includes('.search-card.is-dark {') &&
    messageList.includes('background: linear-gradient(180deg, rgba(30, 41, 59, 0.48) 0%, rgba(15, 23, 42, 0.82) 100%);') &&
    messageList.includes('box-shadow: 0 14px 28px rgba(2, 6, 23, 0.45);') &&
    messageList.includes('backdrop-filter: blur(8px) saturate(118%);') &&
    !messageList.includes('margin: 20px 0 16px;') &&
    !messageList.includes('padding: 24px;') &&
    !messageList.includes('padding: 20px;') &&
    !messageList.includes('--search-panel-frame-line') &&
    !messageList.includes('.search-results-panel::before {') &&
    messageList.includes('.search-results-board-head {') &&
    messageList.includes('min-height: 28px;') &&
    messageList.includes('margin: 0 calc(-1rem - 1px) 8px;') &&
    messageList.includes('padding: 8px 8px 0;') &&
    messageList.includes('.search-results-actions {') &&
    !messageList.includes('.search-results-actions {\n  position: absolute;') &&
    messageList.includes('gap: 8px;') &&
    messageList.includes('.search-results-refresh,\n.search-results-back {') &&
    messageList.includes('height: 28px;') &&
    messageList.includes('padding: 0 8px;') &&
    messageList.includes('font-size: 12px;') &&
    messageList.includes('font-weight: 650;') &&
    messageList.includes('.search-results-refresh {') &&
    messageList.includes('width: 28px;') &&
    messageList.includes('.search-results-panel.is-dark .search-results-refresh,\n.search-results-panel.is-dark .search-results-back {') &&
    messageList.includes('--nw-action-bg: rgba(51, 65, 85, .96);') &&
    messageList.includes('.search-results-list > .w-full,') &&
    messageList.includes('.search-results-panel .search-results-list > :first-child > .p-0 > .content-container.content-container {\n  margin-top: 0 !important;\n}') &&
    !messageList.includes('max-width: none !important;') &&
    messageList.includes('overflow: visible !important;') &&
    messageList.includes('.search-results-list > .w-full > .p-0 > .content-container {') &&
    messageList.includes('.search-results-panel.is-dark .search-results-list > .w-full > .p-0 > .content-container.content-container {') &&
    messageList.includes('background: rgba(15, 23, 42, .52) !important;') &&
    messageList.includes('background-color: rgba(15, 23, 42, .52) !important;') &&
    messageList.includes('background-image: none !important;') &&
    messageList.includes('border-color: rgba(255, 255, 255, .12);') &&
    messageList.includes('box-shadow: 0 16px 32px rgba(2, 6, 23, .52) !important;') &&
    homePage.includes('background: linear-gradient(180deg, rgba(30, 41, 59, 0.48) 0%, rgba(15, 23, 42, 0.82) 100%);') &&
    builtinComments.includes("const rootCardClass = computed(() => 'comment-card-frame comment-card-root')") &&
    builtinComments.includes("const childCardClass = computed(() => 'comment-card-frame comment-card-child')") &&
    builtinComments.includes('box-shadow: 0 16px 32px rgba(2, 6, 23, .52);') &&
    builtinComments.includes('class="comment-load-btn nw-action-btn nw-action-btn--label"') &&
    builtinComments.includes('<UIcon :name="visibilityTag(c.visibility).icon" class="w-4 h-4" />') &&
    builtinComments.includes('<UIcon :name="visibilityTag(child.visibility).icon" class="w-4 h-4" />') &&
    !builtinComments.includes(':global(html.dark) .comment-item.child { background: rgba(255,255,255,0.06);') &&
    !builtinComments.includes(':global(html:not(.dark)) .comment-item.child { background: rgba(0,0,0,0.04);') &&
    !messageList.includes('.search-results-panel > .content-container {') &&
    !messageList.includes('.search-result-note-card') &&
    !messageList.includes('.search-result-note-frame--bounded {') &&
    !messageList.includes('max-width: calc(56rem + 26px);') &&
    !messageList.includes('.search-result-note-frame .content-container') &&
    !messageList.includes('max-width: 48rem;\n  margin: 20px auto 16px;') &&
    messageList.includes('font-weight: 400;') &&
    messageList.includes('line-height: 20px;') &&
    !messageList.includes('.content-container.search-result-note-card') &&
    !messageList.includes('.search-results-panel.is-dark .content-container.search-result-note-card') &&
    messageList.includes('background: rgba(255, 255, 255, .72) !important;') &&
    !messageList.includes('class="date-filter-bar"') &&
    !messageList.includes('筛选结果：'),
  'filtered search results must keep guestbook/notification-aligned panel width, spacing, count typography, original note width, direct note-card framing, and empty state without a 0-count heading'
)

assert(
  addForm.includes('class="tb-btn nw-action-btn state-toggle-btn full-image-btn') &&
    addForm.indexOf('<AudioRecorder') < addForm.indexOf('data-tooltip="上传附件"') &&
    addForm.includes('class="tb-btn nw-action-btn state-toggle-btn notify-btn') &&
    addForm.includes('@change="addAttachment"') &&
    addForm.includes("kind: 'auto'") &&
    addForm.includes("return 'attachment'") &&
    addForm.includes('.upload-progress-fill.attachment') &&
    addForm.includes('data-tooltip="上传附件"') &&
    !addForm.includes('data-tooltip="上传图片"') &&
    !addForm.includes('data-tooltip="上传视频"') &&
    !addForm.includes('<VideoUpload') &&
    addForm.indexOf('data-tooltip="上传附件"') < addForm.indexOf('data-tooltip="上传音乐"') &&
    addForm.indexOf('data-tooltip="上传音乐"') < addForm.indexOf('data-tooltip="上传图床"') &&
    addForm.includes(':data-tooltip="`全图显示：${fullImageAttachments ? \'已开启\' : \'已关闭\'}`"') &&
    addForm.includes(':data-tooltip="`推送：${enableNotify ? \'已开启\' : \'已关闭\'}`"') &&
    addForm.includes(":aria-pressed=\"fullImageAttachments\"") &&
    addForm.includes(":aria-pressed=\"enableNotify\"") &&
    addForm.includes("const FULL_IMAGE_ATTACHMENTS_MARKER = '<!-- full-image-attachments -->'") &&
    addForm.includes('fullImageAttachments: !!fullImageAttachments.value') &&
    addForm.includes('content: buildPublishContent(MessageContent.value)') &&
    markdownRenderer.includes('const FULL_IMAGE_ATTACHMENTS_MARKER_RE = /<!--\\s*full-image-attachments\\s*-->\\s*/gi') &&
    markdownRenderer.includes('const keepImagesFullSize = hasFullImageAttachmentsMarker(markdown ?? \'\')') &&
    renderedMediaLayout.includes("wrapper.className = 'full-image-attachment'") &&
    renderedMediaLayout.includes('wrapper.appendChild(ensureImageAnchor(node, group))') &&
    markdownRenderer.includes('applyRenderedMediaLayout(previewElement.value, keepImagesFullSize)') &&
    markdownRenderer.includes('.markdown-preview :deep(.full-image-attachment img)') &&
    markdownRenderer.includes('height: auto !important;') &&
    markdownRenderer.includes('object-fit: contain !important;'),
  'publish composer must expose one attachment upload button before image hosting, use automatic attachment classification, keep icon-only full-image and push toggles with current-state tooltips, persist the hidden marker, and render marked image attachments as responsive full images with Fancybox links'
)

assert(
  audioRecorder.includes('<div class="audio-recorder-control">') &&
  audioRecorder.includes('ref="triggerRef"\n      type="button"') &&
  !audioRecorder.includes('<div ref="triggerRef" class="audio-recorder-control">') &&
  audioRecorder.includes("positionFloatingMenu(triggerRef.value, menuRef.value, menuStyle, 292, 'above-align-left')") &&
  audioRecorder.includes("const canPause = computed(() => (isRecording.value || isPaused.value) && !!recorder && !isProcessing.value)") &&
  audioRecorder.includes("const canStop = computed(() => (isRecording.value || isPaused.value) && !!recorder && !isProcessing.value)") &&
  audioRecorder.includes('class="audio-recorder-action nw-action-btn nw-action-btn--label nw-action-btn--danger"') &&
  audioRecorder.includes('analyser.getByteTimeDomainData(raw)') &&
  audioRecorder.includes('spectrumLevels[i] = spectrumLevels[i] * 0.68 + target * 0.32') &&
  audioRecorder.includes('drawRoundRect(x, y, barWidth, barHeight, 999)') &&
  !audioRecorder.includes('analyser.getByteFrequencyData(raw)') &&
  markdownRenderer.includes("audio.style.border = 'none';") &&
  messageList.includes(':global(html.dark) .content-container :deep(audio) {\n  background-color: var(--home-surface-dark) !important;\n  border: none !important;'),
  'audio recorder must left-align its floating menu to the real button, keep pause/stop reactive, keep stop as a persistent danger button, draw smoothed time-domain bars, and render published audio without an extra frame'
)

assert(
  mediaUpload.includes("return `\\n[${label}：${sanitizeAttachmentName(name, url)}](${url})\\n`") &&
    mediaUpload.includes("createAttachmentMarkdown('image', url, name)") &&
    mediaUpload.includes("createAttachmentMarkdown('video', url, name)") &&
    mediaUpload.includes("createAttachmentMarkdown('audio', url, name)") &&
    mediaUpload.includes("createAttachmentMarkdown('file', url, name)") &&
    mediaUpload.includes("type UploadRequestKind = UploadKind | 'auto'") &&
    mediaUpload.includes('export const detectUploadKind = (file: File): UploadKind =>') &&
    mediaUpload.includes("if (kind === 'file') return '/attachments/upload'") &&
    backendRouter.includes('registerLocalAttachmentRoute(r, "/api/files", "file", attachmentDir)') &&
    backendRouter.includes('authRoutes.POST("/attachments/upload", controllers.UploadAttachment)') &&
    markdownRenderer.includes("const fileMatch = label.match(/^文件附件：(.+)$/)") &&
    markdownRenderer.includes('site-attachment-file') &&
    markdownRenderer.includes("label.match(/^文件附件：(.+)$/)") &&
    markdownRenderer.includes('buildAttachmentHtml(kindLabel, name, url, baseApi)') &&
    markdownRenderer.includes('site-attachment-audio') &&
    !markdownRenderer.includes('site-attachment-render--audio') &&
    markdownRenderer.includes('site-attachment-render--video') &&
    markdownRenderer.includes('site-attachment-paragraph') &&
    markdownRenderer.includes('site-attachment-image') &&
    mediaFancybox.includes("left: ['infobar']") &&
    mediaFancybox.includes("right: ['iterateZoom', 'slideshow', 'fullscreen', 'thumbs', 'close']") &&
    mediaFancybox.includes("TOGGLE_THUMBS: '切换缩略图'") &&
    mediaFancybox.includes("ITERATEZOOM: '切换缩放'") &&
    mediaFancybox.includes("'切换缩放级别': '切换缩放'") &&
    mediaFancybox.includes("button.classList.add('nw-tooltip-anchor', 'nw-tooltip-below')") &&
    mediaFancybox.includes('button.removeAttribute(\'title\')') &&
    mediaFancybox.includes("button.dataset.tooltip = label") &&
    appVue.includes("const FANCYBOX_TOOLTIP_CLASS = 'nw-tooltip--fancybox'") &&
    appVue.includes("el.classList.toggle(FANCYBOX_TOOLTIP_CLASS, !!anchor.closest('.fancybox__container'))") &&
    appVue.includes('tooltipEl.classList.remove(FANCYBOX_TOOLTIP_CLASS)') &&
    floatingCss.includes('.fancybox__container {\n  --fancybox-bg: rgba(0, 0, 0, 0.9);') &&
    floatingCss.includes('z-index: 10080 !important;') &&
    floatingCss.includes('.nw-tooltip--fancybox {\n  z-index: 10100;\n}') &&
    floatingCss.includes('.nw-tooltip--table-overlay {\n  z-index: 10090;\n}') &&
    appVue.includes("const TABLE_OVERLAY_TOOLTIP_CLASS = 'nw-tooltip--table-overlay'") &&
    mediaFancybox.includes("mainClass: MEDIA_FANCYBOX_MAIN_CLASS") &&
    mediaFancybox.includes('Html = { videoAutoplay: false }') &&
    mediaFancybox.includes("Thumbs: {\n      autoStart: true,\n    }") &&
    mediaFancybox.includes('shouldClose: composeHandlers(animateFancyboxHtml5VideoClose, on.shouldClose)') &&
    mediaFancybox.includes('close: composeHandlers(animateFancyboxHtml5VideoClose, on.close)') &&
    attachmentAudioCss.includes('.site-attachment-audio {') &&
    !attachmentAudioCss.includes('.site-attachment-audio--table') &&
    markdownRenderer.includes('renderedTables.update()') &&
    markdownRenderer.includes('site-table-scroll') &&
    markdownRenderer.includes('site-scrollable-table') &&
    renderedTableEnhancer.includes('const replaceBreakTextNodes') &&
    renderedTableEnhancer.includes('const normalizeStructure') &&
    renderedTableEnhancer.includes("table.querySelectorAll('td,th')") &&
    renderedTableEnhancer.includes('head.remove()') &&
    markdownRenderer.includes('height: min(88dvh, 900px);') &&
    !markdownRenderer.includes('height: min(96vh, 1040px);') &&
    markdownRenderer.includes('showRenderedTableExpandDialog') &&
    markdownRenderer.includes('site-rendered-table-expand-button') &&
    !markdownRenderer.includes("anchor.closest('table')") &&
    !markdownRenderer.includes('buildAttachmentTagHtml') &&
    markdownRenderer.includes('buildAttachmentHtml(kindLabel, name, url, baseApi)') &&
    !markdownRenderer.includes('const compact = false') &&
    !markdownRenderer.includes('buildAttachmentHtml(kindLabel, name, url, true)') &&
    !markdownRenderer.includes("const compact = !!anchor.closest('td, th')") &&
    markdownRenderer.includes('a.site-attachment-tag[data-attachment-kind]') &&
    markdownRenderer.includes('openRenderedTableExpand(table)') &&
    markdownRenderer.includes('options.enhance(renderedTableExpandBody.value)') && markdownRenderer.includes('initializeMediaViewer(root)') &&
    markdownRenderer.includes('applyAdaptiveRenderedTableColumns(clone, availableWidth, renderedTableManualColumnWidths)') &&
    markdownRenderer.includes('adaptiveRenderedTableColumnWidths') &&
    markdownRenderer.includes('RENDERED_TABLE_MIN_COLUMN_WIDTH = 48') &&
    markdownRenderer.includes('RENDERED_TABLE_MIN_ROW_HEIGHT = 38') &&
    markdownRenderer.includes('renderedTableManualRowHeights') &&
    markdownRenderer.includes('renderedTableManualColumnWidths') &&
    markdownRenderer.includes('measureRenderedTableAutoRowHeights') &&
    markdownRenderer.includes('applyRenderedTableRowHeights') &&
    markdownRenderer.includes('ensureRenderedTableResizeHandles') &&
    markdownRenderer.includes('startRenderedTableResize') &&
    !markdownRenderer.includes('rowIndex < rows.length - 1') &&
    !markdownRenderer.includes('cellIndex < row.cells.length - 1') &&
    markdownRenderer.includes('cursor: var(--table-row-resize-cursor);') &&
    markdownRenderer.includes('cursor: var(--table-column-resize-cursor);') &&
    markdownRenderer.includes('.rendered-table-expanded-table {\n  width: max-content;\n  min-width: 0;') &&
    markdownRenderer.includes('.rendered-table-expanded-table .inline-image-thumb') &&
    markdownRenderer.includes('.rendered-table-expanded-table .inline-image-thumb img') &&
    markdownRenderer.includes('rendered-table-expand-dialog') &&
    markdownRenderer.includes('table-expand-close-icon') &&
    markdownRenderer.includes('.markdown-preview .site-table-scroll') &&
    markdownRenderer.includes('padding-top: 10px;') &&
    !markdownRenderer.includes('padding-inline-end: 2px;') &&
    !markdownRenderer.includes('scroll-padding-inline-end: 2px;') &&
    !markdownRenderer.includes('box-shadow: inset 1px 0 0 rgba(148, 163, 184, 0.42), inset -1px 0 0 rgba(148, 163, 184, 0.42);') &&
    markdownRenderer.includes('.markdown-preview .site-table-scroll > .site-rendered-table-expand-button') &&
    markdownRenderer.includes('display: inline-flex !important;') &&
    markdownRenderer.includes('align-items: center !important;') &&
    markdownRenderer.includes('overflow-x: auto;') &&
    markdownRenderer.includes('scrollbar-color: rgba(100, 116, 139, 0.62) rgba(148, 163, 184, 0.18);') &&
    markdownRenderer.includes('class="site-attachment-render site-attachment-render--video"') &&
    markdownRenderer.includes('style="width:100%;height:auto"') &&
    markdownRenderer.includes('.markdown-preview :deep(.site-attachment-render--video video)') &&
    markdownRenderer.includes('border: 1px solid rgba(148, 163, 184, 0.42);') &&
    messageList.includes('createMediaFancyboxOptions({ carouselInfinite: false, video: true })') &&
    messageList.includes("import { bindMediaFancybox, createMediaFancyboxOptions, unbindMediaFancybox } from './media-fancybox'") &&
    /\bImage:\s*\{/.test(mediaFancybox) &&
    !messageList.includes('window.Fancybox.destroy()') &&
    mediaFancybox.includes("document.addEventListener('click', onClick)") &&
    !addForm.includes('Fancybox.bind("[data-fancybox]", {})') &&
    !addForm.includes('Fancybox.destroy()') &&
    mediaFancybox.includes("document.removeEventListener('click', onClick)") &&
    appVue.includes('installMediaFancybox') && !addForm.includes('Fancybox.bind') &&
    !messageList.includes(':deep(.site-media-fancybox .fancybox__toolbar)') &&
    !homePage.includes('.site-media-fancybox .fancybox__toolbar') &&
    !floatingCss.includes('Fancybox thumbnail state shared by the built-in image viewer and attachment previews') &&
    !floatingCss.includes('.fancybox__thumbs .f-thumbs__slide,') &&
    !floatingCss.includes('transform: scale(0.92);') &&
    homePage.includes('.site-media-fancybox .f-thumbs__slide {\n  overflow: visible;\n}') &&
    homePage.includes('.site-media-fancybox .f-thumbs__slide__button {\n  transition: transform 180ms ease, opacity 180ms ease;\n  transform-origin: center;\n}') &&
    homePage.includes('.site-media-fancybox .f-thumbs__slide.is-nav-selected .f-thumbs__slide__button {\n  transform: scale(1.12);\n}') &&
    homePage.includes('.site-media-fancybox .f-thumbs__slide__button::after {\n  display: none;\n}') &&
    !messageList.includes(':deep(.site-media-fancybox .f-thumbs__slide') &&
    !messageList.includes(':deep(.site-media-fancybox .f-thumbs__slide .f-thumbs__slide__button::after)') &&
    !messageList.includes(':deep(.site-media-fancybox .fancybox__infobar)') &&
    markdownRenderer.includes('initializeMediaViewer') &&
    markdownRenderer.includes("bindMediaFancybox(root, createMediaFancyboxOptions({ video: true }))") &&
    markdownRenderer.includes("import { bindMediaFancybox, unbindMediaFancybox, createMediaFancyboxOptions } from '~/utils/media-fancybox'") &&
    markdownRenderer.includes("trigger.dataset.type = 'html5video'") &&
    markdownRenderer.includes('normalizeMediaPreviewUrl(getVideoElementSource(video))') &&
    markdownRenderer.includes('if (trigger instanceof HTMLAnchorElement) trigger.href = src') &&
    markdownRenderer.includes('ensureFancyboxVideoThumbnail(video, trigger)') &&
    !markdownRenderer.includes('shouldClose: animateFancyboxHtml5VideoClose') &&
    !markdownRenderer.includes('close: animateFancyboxHtml5VideoClose') &&
    !messageList.includes('shouldClose: animateFancyboxHtml5VideoClose') &&
    !messageList.includes('close: animateFancyboxHtml5VideoClose') &&
    !homePage.includes('shouldClose: animateFancyboxHtml5VideoClose') &&
    !homePage.includes('close: animateFancyboxHtml5VideoClose') &&
    fancyboxVideoClose.includes('export const animateFancyboxHtml5VideoClose') &&
    fancyboxVideoClose.includes('export const normalizeMediaPreviewUrl') &&
    fancyboxVideoClose.includes('export const captureVideoFirstFrameFromSource') &&
    fancyboxVideoClose.includes('const firstFrameCache = new Map<string, Promise<string>>()') &&
    fancyboxVideoClose.includes('VIDEO_PLAYBACK_MEMORY_KEY') &&
    fancyboxVideoClose.includes('const videoSurfaceRegistry = new Map<string, { videos: Set<HTMLVideoElement>; targets: Set<HTMLElement> }>()') &&
    fancyboxVideoClose.includes('const getVideoMemoryKey = (source: string) => {') &&
    fancyboxVideoClose.includes("return `${url.pathname}${url.search}`") &&
    fancyboxVideoClose.includes('const getVideoMemoryKeyAliases = (source: string) => {') &&
    fancyboxVideoClose.includes('export const getCanonicalVideoPlaybackKey = (source: string) => getVideoMemoryKey(source)') &&
    fancyboxVideoClose.includes('if (isApiMediaUrlPath(rawUrl.pathname)) add(`${rawUrl.pathname}${rawUrl.search}`)') &&
    fancyboxVideoClose.includes('aliases.forEach((alias) => {') &&
    fancyboxVideoClose.includes('if (alias !== key) delete memory[alias]') &&
    fancyboxVideoClose.includes('syncRegisteredVideoSurfaces(key, nextState, options)') &&
    fancyboxVideoClose.includes('allowStartReset?: boolean') &&
    fancyboxVideoClose.includes('const shouldPreserveRememberedProgress = !options.allowStartReset') &&
    !fancyboxVideoClose.includes('!isImageSource(patch.currentFrame)') &&
    fancyboxVideoClose.includes('const hasPlayback = currentTime > PLAYBACK_PROGRESS_THRESHOLD || !video.paused') &&
    fancyboxVideoClose.includes('const frame = captureFrame && hasPlayback ? captureVideoFrame(video) : \'\'') &&
    fancyboxVideoClose.includes('export const clearVideoPlaybackMemory') &&
    fancyboxVideoClose.includes('videoSurfaceRegistry.clear()') &&
    fancyboxVideoClose.includes('const persistRegisteredVideoPlayback = () => {') &&
    fancyboxVideoClose.includes("window.addEventListener('pagehide', persistRegisteredVideoPlayback)") &&
    fancyboxVideoClose.includes("document.visibilityState === 'hidden'") &&
    fancyboxVideoClose.includes('updateVideoState(src, { firstFrame: thumb }, { syncTime: false })') &&
    !ensureFancyboxVideoThumbnailBody.includes('try { video.load?.() } catch {}') &&
    !prepareFancyboxVideoSlideBody.includes('try { video.pause() } catch {}') &&
    fancyboxVideoClose.includes('const getStateFrame = (state: VideoPlaybackState) => {') &&
    fancyboxVideoClose.includes('type VideoStateSyncOptions = {') &&
    fancyboxVideoClose.includes('originVideo?: HTMLVideoElement | null') &&
    fancyboxVideoClose.includes('type VideoSurfaceRegisterOptions = {') &&
    fancyboxVideoClose.includes('pauseOtherVideos?: boolean') &&
    fancyboxVideoClose.includes('const pauseOtherRegisteredVideos = (source: string, currentVideo: HTMLVideoElement | null) => {') &&
    fancyboxVideoClose.includes('recordVideoProgress(video, src, true)') &&
    fancyboxVideoClose.includes('try { video.pause() } catch {}') &&
    fancyboxVideoClose.includes('const registerVideoSurface = (source: string, video: HTMLVideoElement | null, targets: Array<HTMLElement | null | undefined>, options: VideoSurfaceRegisterOptions = {}) => {') &&
    fancyboxVideoClose.includes('const bindVideoPlaybackState = (video: HTMLVideoElement, target: HTMLElement, source: string, extraTargets: HTMLElement[] = [], options: VideoSurfaceRegisterOptions = {}) => {') &&
    fancyboxVideoClose.includes('registerVideoSurface(source, video, [target, ...extraTargets], options)') &&
    fancyboxVideoClose.includes('video.dataset.siteVideoPlaybackSource = getVideoMemoryKey(source) || source') &&
    fancyboxVideoClose.includes('const getBoundSource = () => video.dataset.siteVideoPlaybackSource || source') &&
    fancyboxVideoClose.includes('const recordResettableFrame = () => recordVideoProgress(video, getBoundSource(), true, true)') &&
    fancyboxVideoClose.includes('syncVideoTimeWhenReady(video, state, getBoundSource())') &&
    fancyboxVideoClose.includes('applyFrameToTarget(target, frame)') &&
    fancyboxVideoClose.includes('video !== options.originVideo && video.paused') &&
    fancyboxVideoClose.includes('syncVideoTimeWhenReady(video, state, src)') &&
    !fancyboxVideoClose.includes('if (isImageSource(frame)) video.setAttribute(\'poster\', frame)\n    syncVideoTimeWhenReady(video, state)') &&
    fancyboxVideoClose.includes('const getVideoCloseFrame = (slide: any, video: HTMLVideoElement | null, source: string)') &&
    fancyboxVideoClose.includes('if (!hasLivePlayback(video) && !hasRememberedPlayback(getVideoState(source))) return') &&
    fancyboxVideoClose.includes('return state.firstFrame || getSlideImageFallback(slide, video)') &&
    fancyboxVideoClose.includes('const persistSlideVideoProgress = (slide: any, video: HTMLVideoElement | null') &&
    fancyboxVideoClose.includes('persistSlideVideoProgress(slide, video, source, true)') &&
    fancyboxVideoClose.includes('bindVideoPlaybackState(video, target, src, extraTargets, options)') &&
    fancyboxVideoClose.includes('const extraTargets = [slide.thumbEl, slide.el?.querySelector?.(\'.f-thumbs__slide__img\')].filter(Boolean) as HTMLElement[]') &&
    fancyboxVideoClose.includes('const source = normalizeMediaPreviewUrl(slide.src || slide.triggerEl?.dataset?.src || getVideoElementSource(video))') &&
    fancyboxVideoClose.includes('ensureFancyboxVideoThumbnail(video, target, extraTargets, { source, pauseOtherVideos: true })') &&
    fancyboxVideoClose.includes('syncVideoTimeWhenReady(video, getVideoState(source), source)') &&
    fancyboxVideoClose.includes('syncVideoTimeWhenReady(video, getVideoState(src), src)') &&
    fancyboxVideoClose.includes('captureVideoFirstFrameFromSource(src).then((thumb) => {') &&
    fancyboxVideoClose.includes('if (hasRememberedPlayback(latest)) {') &&
    fancyboxVideoClose.includes('const rememberedFrame = getStateFrame(latest)') &&
    fancyboxVideoClose.includes('}, source ? 5600 : 1800)') &&
    fancyboxVideoClose.includes('if (source) recordVideoProgress(video, source, true)') &&
    fancyboxVideoClose.includes('finishWithBestFrame()') &&
    fancyboxVideoClose.includes('if (!hasLivePlayback(video) && !hasRememberedPlayback(getVideoState(source))) finish(thumb)') &&
    fancyboxVideoClose.includes('if (video.readyState < 1 && !hasRememberedPlayback(getVideoState(source)))') &&
    fancyboxVideoClose.includes('closeWithoutFrame') &&
    fancyboxVideoClose.includes("const isApiMediaUrlPath = (pathname: string) => pathname.startsWith('/api/images/') || pathname.startsWith('/api/video/')") &&
    fancyboxVideoClose.includes('slide.type !== \'html5video\'') &&
    fancyboxVideoClose.includes('if (root instanceof HTMLVideoElement) return root') &&
    fancyboxVideoClose.includes('captureVideoFrame(video)') &&
    fancyboxVideoClose.includes('getSlideImageFallback(slide, video)') &&
    fancyboxVideoClose.includes('waitForVideoFrameThenClose(instance, slide, video, event)') &&
    fancyboxVideoClose.includes("if (event?.type === 'shouldClose') event.preventDefault()") &&
    fancyboxVideoClose.includes('applyVideoFrameFallback(slide, video, thumb, source)') &&
    fancyboxVideoClose.includes('applyVideoFrameFallback(slide, video, frameSrc, source)') &&
    fancyboxVideoClose.includes("video.addEventListener('loadeddata', onReady)") &&
    fancyboxVideoClose.includes("video.addEventListener('canplay', onReady)") &&
    fancyboxVideoClose.includes('requestAnimationFrame(() => {\n      try { instance.close?.() } finally { instance.__siteVideoCloseRetrying = false }\n    })') &&
    fancyboxVideoClose.includes('const containRect = (sourceRect: DOMRect, targetRect: DOMRect) => {') &&
    fancyboxVideoClose.includes('const finalRect = containRect(startRect!, targetRect!)') &&
    fancyboxVideoClose.includes("transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)'") &&
    fancyboxVideoClose.includes("willChange: 'transform, opacity'") &&
    fancyboxVideoClose.includes("overlay.style.opacity = '0'") &&
    fancyboxVideoClose.includes("const overlay = document.createElement('img')") &&
    fancyboxVideoClose.includes('const runAnimation = () => {') &&
    fancyboxVideoClose.includes('const getSlideHideElements = (slide: any, contentEl: HTMLElement | null) => {') &&
    !fancyboxVideoClose.includes('updateOpenSelectedThumb(thumb)') &&
    !fancyboxVideoClose.includes("video.addEventListener('timeupdate', refresh)") &&
    fancyboxVideoClose.includes("hideEls.forEach((item) => {\n    item.style.visibility = 'hidden'") &&
    fancyboxVideoClose.includes("item.style.visibility = 'hidden'") &&
    fancyboxVideoClose.includes("item.style.opacity = '0'") &&
    fancyboxVideoClose.includes("contentEl?.closest?.('.fancybox__content')") &&
    fancyboxVideoClose.includes('slide?.el as HTMLElement | null') &&
    fancyboxVideoClose.includes('overlay.decode()') &&
    fancyboxVideoClose.includes('decode.then(runAnimation).catch(cleanup)') &&
    fancyboxVideoClose.includes("overlay.addEventListener('transitionend', cleanup, { once: true })") &&
    fancyboxVideoClose.includes("return candidates.find(isImageSource) || ''") &&
    !fancyboxVideoClose.includes("document.createElement(frameSrc ? 'img' : 'div')") &&
    !fancyboxVideoClose.includes("overlay.style.background = '#000'") &&
    !fancyboxVideoClose.includes("overlay.style.opacity = '0.12'") &&
    fancyboxVideoClose.includes('export const getVideoElementSource') &&
    fancyboxVideoClose.includes('export const ensureFancyboxVideoThumbnail') &&
    mediaFancybox.includes("import { animateFancyboxHtml5VideoClose, prepareFancyboxHtml5VideoSlide } from './fancybox-video-close'") &&
    mediaFancybox.includes('const videoSlideHandler = (instance: any) => prepareFancyboxHtml5VideoSlide(instance)') &&
    mediaFancybox.includes('reveal: composeHandlers(tooltipHandler, videoSlideHandler, on.reveal)') &&
    mediaFancybox.includes('done: composeHandlers(tooltipHandler, videoSlideHandler, on.done)') &&
    mediaFancybox.includes("'Carousel.change': composeHandlers(tooltipHandler, videoSlideHandler, on['Carousel.change'])") &&
    messageList.includes('createMediaFancyboxOptions({ carouselInfinite: false, video: true })') &&
    userStore.includes('import { clearVideoPlaybackMemory } from "~/utils/fancybox-video-close"') &&
    userStore.includes('const clearUserStatus = (options: { clearVideoPlayback?: boolean } = {}) => {') &&
    userStore.includes('if (options.clearVideoPlayback) clearVideoPlaybackMemory();') &&
    userStore.includes('clearUserStatus({ clearVideoPlayback: true });') &&
    /const handleLogout = async \(\) => \{\n\s+await logout\(\)\n\}/.test(statusPanel) &&
    !markdownRenderer.includes("video.dataset.type = 'video'") &&
    homePage.includes("bindMediaFancybox(contentWrapper.value, createMediaFancyboxOptions())") &&
    homePage.includes("import { bindMediaFancybox, unbindMediaFancybox, createMediaFancyboxOptions } from '~/utils/media-fancybox'") &&
    !homePage.includes("Fancybox?.bind?.('[data-fancybox]', {})") &&
    !markdownRenderer.includes('mediumZoom('),
  'attachment markers and published media controls must preserve file, audio, video and image behavior'
)

assert(
  audioRecorder.includes('let recordingStartedAt = 0') &&
    audioRecorder.includes('const recordingFileStem = () => {') &&
    audioRecorder.includes('const userPart = safeNameSegment(user?.userid ?? user?.id ?? user?.username ?? \'user\')') &&
    !audioRecorder.includes('Math.random().toString(36).slice(2, 8)') &&
    audioRecorder.includes('recordingName.value = recordingFileStem()') &&
    audioRecorder.includes('const file = new File([blob], fileName, { type })'),
  'recorded audio filenames must default to date and user identity, then upload only after naming confirmation'
)

assert(
  messageList.includes("const measureEl = content.querySelector<HTMLElement>('.markdown-preview') || content") &&
    messageList.includes("measureEl.querySelectorAll('img, video, audio')") &&
    messageList.includes("['load', 'loadedmetadata', 'loadeddata', 'canplay', 'error'].forEach((name) => element.addEventListener(name, listener))") &&
    messageList.includes('const listener = () => update()') &&
    messageList.includes('new ResizeObserver(update)') &&
    messageList.includes('measuredHeights') &&
    messageList.includes('const needsExpand = fullHeight > 708') &&
    !messageList.includes('setTimeout(() => deferMeasure(), 420)'),
  'message expand measurement must observe rendered markdown content and re-check media metadata without threshold-edge layout churn'
)

assert(
  messageList.includes('class="pager-shell"') &&
    homePage.includes('class="pager-shell feed-page-pager"') &&
    homePage.includes('class="pager-btn nw-action-btn nw-action-btn--label"') &&
    homePage.includes('class="pager-nav-group"') &&
    homePage.includes('class="pager-jump-group"') &&
    homePage.includes('class="pager-page-text"') &&
    homePage.includes(":class=\"{ 'is-dark': isDark }\"") &&
    floatingCss.includes('border-radius: 999px;') &&
    floatingCss.includes('margin: 16px 0 72px;') &&
    floatingCss.includes('box-shadow: 0 8px 22px rgba(15, 23, 42, 0.10);') &&
    !infoFeedList.includes('class="pager-main"') &&
    !infoFeedList.includes('class="pager-meta"') &&
    !infoFeedList.includes('<UButton\n          v-if="currentPage') &&
    homePage.includes('padding-bottom: calc(0.5rem + 32px + env(safe-area-inset-bottom, 0px));') &&
    homePage.includes('scroll-padding-bottom: calc(160px + env(safe-area-inset-bottom, 0px));'),
  'pagination must keep explicit bottom clearance from the browser viewport and the info feed pager must use the same shared shell/action-button template as notes'
)

assert(
  infoFeedList.includes('const measureFrame = ref<number | null>(null)') &&
    infoFeedList.includes('window.requestAnimationFrame(() => {') &&
    infoFeedList.includes('setFeedExpansionState(feedId, fullHeight > collapsedContentHeight + 8)') &&
    infoFeedList.includes('window.cancelAnimationFrame(measureFrame.value)') &&
    !infoFeedList.includes('fullHeight > collapsedContentHeight) {'),
  'info feed expand measurement must batch ResizeObserver work by animation frame and avoid threshold-edge layout churn while full-size media loads'
)

assert(
  homePage.includes('class="content-wrapper gpu-accelerated"') &&
    !homePage.includes('center-navigation-resetting') &&
    !homePage.includes('visibility: hidden;') &&
    !homePage.includes('centerStabilityStyle') &&
    !homePage.includes('centerHeightHoldCount') &&
    !homePage.includes('holdCenterHeight') &&
    !homePage.includes('releaseCenterHeightHold') &&
    !homePage.includes('@loading-change="handleMessageListLoadingChange"') &&
    !homePage.includes('usesCenterColumnScroll') &&
    !homePage.includes('.content-wrapper {\n    overflow-y: hidden;') &&
    !homePage.includes('overflow-y: auto !important;') &&
    homePage.includes('const getMainScrollElement = () => {') &&
    homePage.includes("return contentWrapper.value || document.querySelector('.content-wrapper') as HTMLElement | null") &&
    homePage.includes('const resetContentScrollInstant = () => {') &&
    homePage.includes('const el = getMainScrollElement()') &&
    homePage.includes('el.scrollTop = 0') &&
    homePage.includes('const runCenterNavigationReset = async (mutate: () => void) => {') &&
    homePage.includes('mutate()\n  await nextTick()\n  resetContentScrollInstant()') &&
    !homePage.includes('waitForNextFrame') &&
    !homePage.includes('requestAnimationFrame(() => resolve())') &&
    messageList.includes('const getMessageListScrollContainer = (target?: HTMLElement | null) => {') &&
    messageList.includes('const candidates = [') &&
    messageList.includes("target?.closest('.content-wrapper') as HTMLElement | null") &&
    messageList.includes('return candidates.find(isMessageListScrollable) || candidates.find(Boolean) || null') &&
    builtinComments.includes("document.querySelector('.center-col') as HTMLElement | null") &&
    homePage.includes('const switchActiveTab = async (tab: string, options: { resetScroll?: boolean } = {}) => {') &&
    homePage.includes('await runCenterNavigationReset(() => { activeTab.value = tab })') &&
    homePage.includes('@click="switchActiveTab(t.key, { resetScroll: true })"') &&
    homePage.includes("switchActiveTab('comment', { resetScroll: true })") &&
    homePage.includes("switchActiveTab('notifications', { resetScroll: true })") &&
    homePage.includes('await runCenterNavigationReset(() => {\n    ensureMessageTab()\n    searchKeyword.value = String(keyword || \'\').trim()') &&
    homePage.includes('await runCenterNavigationReset(() => {\n    ensureMessageTab()\n    selectedTag.value = selectedTag.value === normalizedTag ? \'\' : normalizedTag'),
  'center navigation must keep the shared content-wrapper as the desktop/tablet scroll container, reset it after DOM patch, and avoid hiding or height-locking the center column'
)

assert(
  homePage.indexOf('const frontendConfig = ref<any>({})') > -1 &&
    homePage.indexOf('const frontendConfig = ref<any>({})') < homePage.indexOf('const isFeedEnabled = computed(() =>') &&
    homePage.includes('Object.assign(frontendConfig.value, {') &&
    !homePage.includes('const frontendConfig = ref<any>({\n'),
  'homepage frontendConfig must be initialized before computed values read it, avoiding production TDZ startup errors'
)

assert(
  renderedTaskList.includes('const updateContent = (content: string, taskIndex: number, checked: boolean) => {') &&
    renderedTaskList.includes('const persist = async (input: HTMLInputElement, index: number, checked: boolean) => {') &&
    renderedTaskList.includes('const response = await options.persist(options.messageId(), nextContent)') &&
    renderedTaskList.includes("input.style.pointerEvents = editable ? 'auto' : 'none'") &&
    renderedTaskList.includes("const inputs = () => Array.from(options.root()?.querySelectorAll<HTMLInputElement>('input[type=\"checkbox\"]') || [])") &&
    renderedTaskList.includes("root.addEventListener('click', onClick, true)") &&
    renderedTaskList.includes("root.addEventListener('change', onChange, true)") &&
    renderedTaskList.includes('observer = new MutationObserver(update)') &&
    markdownRenderer.includes('.markdown-preview[data-task-list-editable="false"] input[type="checkbox"]') &&
    messageList.includes(':task-list-editable="canEditMessageTasks(msg)"') &&
    messageList.includes(':message-id="Number(msg.id)"') &&
    messageList.includes('const canEditMessageTasks = (msg: any) =>') &&
    messageList.includes("isCurrentUserMessage(msg) || canManageOtherMessage(msg, 'notes.edit')"),
  'published markdown task lists must persist checkbox changes through the message update API and only allow authors or delegated administrators with notes.edit to interact'
)

assert(
  messageList.includes('const result = await fetchListPage(pageQueryFor(page))') &&
    !messageList.includes('listRefreshController') &&
    !messageList.includes('message.getMessages(pageQueryFor('),
  'message pagination must reuse the unified page loader and must not keep stale local AbortController references'
)

assert(
  homePage.includes('transition: background-color .15s ease, border-color .15s ease, color .15s ease;') &&
    homePage.includes('.layout-container.grid-3 {\n  display: grid;\n  grid-template-columns: var(--sidebar-width, 320px) minmax(0, 1fr) var(--sidebar-width, 320px);') &&
    homePage.includes('.layout-container.grid-2 {\n  display: grid;\n  grid-template-columns: var(--sidebar-width, 320px) minmax(0, 1fr);') &&
    homePage.includes('.sidebar-slot { position: sticky; top: 0; align-self: start; width: 100%; min-width: 0; height: 0; }') &&
    homePage.includes('.left-col, .right-col { position: absolute !important; top: 0; left: 0; height: fit-content; width: 100%; min-width: 0; box-sizing: border-box; }') &&
    !homePage.includes('is-viewport-pinned') &&
    homePage.includes('scrollbar-gutter: stable;') &&
    homePage.includes('.right-col > * {\n  width: 100%;\n  min-width: 0;\n  box-sizing: border-box;\n}') &&
    calendarWidget.includes('.calendar-widget {\n  width: 100%;\n  min-width: 0;\n  box-sizing: border-box;') &&
    homePage.includes('.auth-btn:hover { background: transparent !important; transform: none !important; }') &&
    homePage.includes('.avatar-lg:hover { transform: none; }') &&
    homePage.includes('.social-item:hover { transform: none; transition: none; }') &&
    homePage.includes('.right-col :where(.avatar-lg, .auth-btn, .social-item, .calendar-card button, .recommend-image-box, .promo-image)') &&
    homePage.includes('.right-col :deep(*:hover),') &&
    homePage.includes('transition-property: background-color, border-color, color, opacity, box-shadow, filter !important;') &&
    infoFeedList.includes('.expand-toggle-btn:hover {\n  transform: none;\n}') &&
    !homePage.includes('grid-template-columns: minmax(260px, var(--sidebar-width, 320px))') &&
    !homePage.includes('transform: scale(1.02);') &&
    !homePage.includes('transform: translateY(-1px);'),
  'right sidebar width and hover states must stay stable after calendar filtering or feed measurement'
)

assert(
  messageStore.includes('const currentListQueryKey = ref("")') &&
    messageStore.includes('const listQueryKey = (query: PageQuery) => JSON.stringify({') &&
    messageStore.includes('const requestListKey = listQueryKey(query);') &&
    messageStore.includes('currentListQueryKey.value = requestListKey;') &&
    messageStore.includes('messages.value = response.data.items;') &&
    messageStore.includes('listQueryKey,'),
  'message store must expose the active list query key so filtered views can hide stale results while a new query is loading'
)

assert(
  homePage.includes('<div class="header-subtitle" :style="activeHeaderTextStyle.subtitle">{{ frontendConfig.subtitleText || \'\' }}</div>') &&
    !homePage.includes('subtitleEl') &&
    !homePage.includes('startTypeEffect') &&
    !homePage.includes('textContent = frontendConfig.value.subtitleText') &&
    !homePage.includes('setInterval(() => {\n    if (!subtitleEl.value)'),
  'home subtitle must render as stable text instead of a looping typewriter effect that mutates the shared center header during navigation'
)

console.log('frontend layout edge cases checks passed')
