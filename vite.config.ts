import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import projectApiPlugin from './server/projects.mjs'
import { canonicalUrl, escapeHtml, searchAliases, searchContent, searchHead, searchPages, searchPath, searchPaths } from './src/seo'

function searchHtml(html: string, path: string | undefined) {
  if (!path) return html
  return html
    .replace('<title>Blokvale</title>', () => `<title>${escapeHtml(searchPages[path].title)}</title>`)
    .replace('<!-- search-head -->', () => searchHead(path))
    .replace('<!-- search-content -->', () => searchContent(path))
}

function searchPagesPlugin(): Plugin {
  return {
    name: 'blokvale-search-pages',
    transformIndexHtml(html, context) {
      if (!context.server) return html
      const path = context.originalUrl?.split('?')[0] ?? '/'
      return searchHtml(html, searchPath(path))
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset' || typeof index.source !== 'string') {
          this.error('The Blokvale HTML entry point is missing.')
        }
        const template = index.source
        index.source = searchHtml(template, '/')
        for (const path of searchPaths.filter(path => path !== '/')) {
          this.emitFile({ type: 'asset', fileName: path.slice(1) + '.html', source: searchHtml(template, path) })
        }
        for (const [alias, path] of Object.entries(searchAliases)) {
          this.emitFile({ type: 'asset', fileName: alias.slice(1) + '.html', source: searchHtml(template, path) })
        }
        this.emitFile({
          type: 'asset', fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${searchPaths.map(path => `<url><loc>${canonicalUrl(path)}</loc></url>`).join('\n  ')}
</urlset>
`,
        })
        this.emitFile({
          type: 'asset', fileName: 'robots.txt',
          source: `User-agent: *\nAllow: /\nSitemap: ${canonicalUrl('/')}sitemap.xml\n`,
        })
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), projectApiPlugin(), searchPagesPlugin()],
  server: { watch: { ignored: ['**/.sprout-data/**'] } },
  build: {
    rollupOptions: {
      output: {
        // Keep shared helpers out of the deferred Blockly chunk.
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes('/three/build/three.core.js')) return 'three-core'
          if (id.includes('/three/build/three.module.js')) return 'three-webgl'
          if (id.includes('/node_modules/blockly/')) return 'blockly'
        },
      },
    },
  },
})
