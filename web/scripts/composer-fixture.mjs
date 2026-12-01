import { read, load, setupSource } from './editor-setup-fixture.mjs'
import * as Vue from 'vue'
import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url)
const component = setupSource('AddForm.vue')

// Exercise the real composer setup and useMessage.save up to the HTTP boundary.
// A delayed editor ref and controllable POST response reproduce both races without timers.
export function createComposer() {
  const posts = []
  const store = { messages: [] }
  const storage = new Map()
  const notices = []
  const mounted = []
  const scope = Vue.effectScope()
  const vue = { ...Vue, inject: () => Vue.ref('classic'), onMounted: callback => mounted.push(callback), onBeforeUnmount() {} }
  const globals = {
    useToast: () => ({ add: notice => notices.push(notice) }),
    useRuntimeConfig: () => ({ public: { baseApi: '/api' } }),
    provide() {}, window: { addEventListener() {}, setTimeout() {} }, document: { addEventListener() {} },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    setTimeout() {}, clearTimeout() {},
  }
  const deps = {
    vue, '~/store/message': { useMessageStore: () => store }, '~/store/notify': { useNotifyStore: () => ({}) },
    '~/store/user': { useUserStore: () => ({ isLogin: true, user: { userid: 1 } }) },
    '~/composables/useAdminCapabilities': { useAdminCapabilities: () => ({ can: () => true, refreshCapabilities: async () => {} }) },
    '~/utils/async-feature': { asyncFeature: () => ({}) },
  }
  for (const name of ['media-upload', 'markdown-blank-lines', 'note-music', 'floating-menu']) deps[`~/utils/${name}`] = jiti(`../utils/${name}.ts`)
  deps['~/composables/useMessage'] = load(read('../composables/useMessage.ts'), deps, {
    ...globals, postRequest: (path, body, options) => new Promise(resolve => posts.push({ path, body, options, resolve })),
  })
  const form = scope.run(() => load(component, deps, globals).default.setup({}, { emit() {}, expose() {} }))
  return { form, posts, store, storage, mounted, dispose: () => scope.stop() }
}
