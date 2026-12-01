import type { renderMarkdown } from './markdown-renderer-engine'
import { createRetryableModule } from './retryable-module'

type Renderer = typeof renderMarkdown

const load = createRetryableModule(() => import('./markdown-renderer-engine').then(engine => ({
  default: engine.renderMarkdown,
})))

export async function loadMarkdownRenderer(): Promise<Renderer> {
  // Recovery imports the emitted engine directly, bypassing the adapter above.
  const engine: { default?: Renderer, renderMarkdown?: Renderer } = await load()
  const render = engine.renderMarkdown ?? engine.default
  if (typeof render !== 'function') throw new TypeError('Markdown renderer module has no render function')
  return render
}
