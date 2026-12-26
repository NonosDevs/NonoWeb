import { defineConfig } from 'vite'

// Dominio público: SITE_URL si se define; en Vercel, el dominio de producción del proyecto
const host = process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'http://localhost:4173'
const siteUrl = (host.startsWith('http') ? host : `https://${host}`).replace(/\/$/, '')

const siteFiles = {
  name: 'site-files',
  transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', siteUrl),
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${siteUrl}/</loc></url>\n</urlset>\n`,
    })
    this.emitFile({
      type: 'asset',
      fileName: 'robots.txt',
      source: `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`,
    })
  },
}

export default defineConfig({
  plugins: [siteFiles],
  build: {
    assetsInlineLimit: 0,
    rolldownOptions: { input: ['index.html', '404.html'] },
  },
})
