import MarkdownIt from 'markdown-it'
import type Token from 'markdown-it/lib/token.mjs'
import taskLists from 'markdown-it-task-lists'
import hljs from 'highlight.js'

export interface MarkdownRenderOptions {
  theme: 'dark' | 'light'
  enableLineNumbers: boolean
}

const md = new MarkdownIt({
  html: true, // The preview receives raw media embeds as well as Markdown.
  breaks: true,
  linkify: false,
  typographer: false,
  xhtmlOut: true,
}).use(taskLists, { enabled: false })

md.renderer.rules.link_open = (tokens, index, options, _env, renderer) => {
  tokens[index].attrSet('target', '_blank')
  tokens[index].attrSet('rel', 'noopener noreferrer')
  return renderer.renderToken(tokens, index, options)
}

md.core.ruler.before('github-task-lists', 'preview-task-markers', state => {
  for (const [index, token] of state.tokens.entries()) {
    if (token.type !== 'inline' || state.tokens[index - 2]?.type !== 'list_item_open') continue
    const marker = /^\[[ xX]\](?=\s)/.exec(token.content)?.[0]
    if (!marker || !token.children) continue
    // The plugin expects a literal marker followed by an ASCII space, even
    // when a note defines [x] as a reference or uses a tab after the marker.
    const body = token.content.slice(marker.length)
    if (body[0] !== ' ') token.content = `${marker} ${body}`
    const first = token.children[0]
    if (first?.type === 'text' && first.content.startsWith(marker)) continue
    const prefix = new state.Token('text', '', 0)
    prefix.content = marker
    token.children = [prefix]
    state.md.inline.parse(body, state.md, state.env, token.children)
  }
})

function renderCode(source: string, language: string, options: MarkdownRenderOptions) {
  const escape = md.utils.escapeHtml
  const body = language && hljs.getLanguage(language)
    ? hljs.highlight(source, { language, ignoreIllegals: true }).value
    : escape(source)
  const languageClass = language ? `language-${escape(language)} ` : ''
  // The existing stylesheet numbers these empty rows with CSS counters. Keep
  // them outside the highlighted spans so copying code preserves its text.
  const lines = source ? source.replace(/\n$/, '').split('\n').length : 0
  const rows = `<span class="markdown-code-line-numbers" aria-hidden="true">${'<span></span>'.repeat(lines)}</span>`
  const numbering = options.enableLineNumbers ? ' markdown-code-numbered' : ''
  const copy = '<button type="button" class="markdown-copy-code" aria-label="复制代码">复制</button>'
  return `<pre data-code-theme="${options.theme}">${copy}<code class="${languageClass}hljs${numbering}">${body}${options.enableLineNumbers ? rows : ''}</code></pre>\n`
}

md.renderer.rules.fence = (tokens, index, _options, env: MarkdownRenderOptions) => {
  const token = tokens[index]
  const language = md.utils.unescapeAll(token.info).trim().split(/\s+/, 1)[0]
  return renderCode(token.content, language, env)
}
md.renderer.rules.code_block = (tokens, index, _options, env: MarkdownRenderOptions) => renderCode(tokens[index].content, '', env)

md.renderer.rules.s_open = () => '<del>'
md.renderer.rules.s_close = () => '</del>'

function headingText(tokens: Token[]): string {
  return tokens.map(token => {
    if (token.type === 'text') return token.content
    if (token.type === 'image') return headingText(token.children || [])
    return ''
  }).join('')
}

md.core.ruler.after('linkify', 'preview-markup', state => {
  const ids = new Set<string>()
  for (const [index, token] of state.tokens.entries()) {
    if (token.type === 'heading_open') {
      const children = state.tokens[index + 1].children || []
      const last = children[children.length - 1]
      const explicit = last?.type === 'text' && /\s*\{#([^{}]+)\}$/.exec(last.content)
      if (explicit) last.content = last.content.slice(0, explicit.index)
      let id = (explicit ? explicit[1] : headingText(children)).replace(/[^\p{L}\p{Nd}]/gu, '-')
      while (ids.has(id)) id += '-'
      ids.add(id)
      token.attrSet('id', id)
    } else if (token.type === 'list_item_open' && token.attrGet('class') === 'task-list-item') {
      token.attrJoin('class', 'markdown-task-list-item')
      const checkbox = state.tokens[index + 2].children?.[0]
      if (checkbox?.content.includes(' checked=""')) token.attrJoin('class', 'is-task-checked')
    } else if (token.type === 'th_open' || token.type === 'td_open') {
      const style = token.attrIndex('style')
      if (style >= 0 && token.attrs) {
        const alignment = /^text-align:(left|right|center)$/.exec(token.attrs[style][1])
        if (alignment) token.attrs[style] = ['align', alignment[1]]
      }
    }
  }
})

/** Render the preview component's preprocessed Markdown for its DOM enhancers. */
export function renderMarkdown(content: string, options: MarkdownRenderOptions): string {
  const html = md.render(content, options)
  if (!/<a[\s>]/i.test(html)) return html

  // Parse raw HTML in an inert fragment so quoted attributes and markup in code
  // samples are handled by the same parser as the mounted preview.
  const template = document.createElement('template')
  template.innerHTML = html
  for (const link of template.content.querySelectorAll<HTMLAnchorElement>('a')) {
    const href = link.getAttribute('href') || ''
    // The component upgrades native media to its note and table players.
    const mediaTag = /\.(mp4|m4v|ogg|ogv|webm)$/i.test(href) ? 'video'
      : /\.(mp3|wav|flac)$/i.test(href) ? 'audio' : null
    if (mediaTag && !link.closest('pre,code')) {
      const media = document.createElement(mediaTag)
      media.controls = true
      media.setAttribute('src', href)
      link.replaceWith(media)
    } else if (!link.hasAttribute('target')) {
      link.target = '_blank'
      link.relList.add('noopener', 'noreferrer')
    }
  }
  return template.innerHTML
}
