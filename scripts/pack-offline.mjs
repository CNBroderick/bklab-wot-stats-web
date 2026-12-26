import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { build } from 'vite'

// 复用静态构建的入口，合并图表分块，供 file:// 直接打开。
const html = await readFile('dist/index.html', 'utf8')
const favicon = await readFile('dist/favicon.ico', 'base64')
const script = html.match(/<script type="module"[^>]*src="\/([^"]+)"><\/script>/)
const style = html.match(/<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/)
if (!script || !style) throw Error('未找到静态入口，请先运行 npm run build')
const css = await readFile('dist/' + style[1], 'utf8')
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    minify: false,
    rollupOptions: {
      input: 'dist/' + script[1],
      output: { inlineDynamicImports: true, format: 'es' },
    },
  },
})
const js = result.output[0].code.replace(/<\/script/gi, '<\\/script')
const page = html
  .replace('href="/favicon.ico"', 'href="data:image/x-icon;base64,' + favicon + '"')
  .replace('<head>', '<head><meta name="robots" content="noindex,nofollow"><meta name="offline" content="1"><meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; worker-src blob:">')
  .replace(/<link rel="modulepreload"[^>]*>/g, '')
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(script[0], () => '<script type="module">' + js + '</script>')
await mkdir('offline', { recursive: true })
await writeFile('offline/wot-stats.html', page)
await writeFile('dist/offline.html', page)
