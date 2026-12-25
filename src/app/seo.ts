import pages from '../data/public-pages.json'
import release from '../data/plugin-release.json'
import { software_schema } from '../data/software-schema'

export function update_metadata(path: string) {
  document.head.querySelectorAll('[data-seo]').forEach((tag) => tag.remove())
  const page = Object.hasOwn(pages, path) ? pages[path as keyof typeof pages] : undefined
  function insert(name: string, attributes: Record<string, string>, text = '') {
    const el = document.createElement(name)
    el.dataset.seo = ''
    for (const [k, v] of Object.entries(attributes)) el.setAttribute(k, v)
    el.textContent = text
    document.head.append(el)
  }
  document.title =
    page?.title ??
    (path.startsWith('/players')
      ? '账号查询 · 履迹'
      : path === '/login'
        ? '云端登录 · 履迹'
        : '履迹 · 战绩工作区')
  if (!page) {
    insert('meta', { name: 'robots', content: 'noindex, nofollow, noarchive' })
    return
  }
  const url = 'https://wot.ly.run' + path
  insert('link', { rel: 'canonical', href: url })
  insert('meta', { name: 'description', content: page.description })
  for (const [name, content] of Object.entries({
    title: page.title,
    description: page.description,
    url,
    type: 'website',
    site_name: '履迹',
    locale: 'zh_CN',
  })) {
    insert('meta', { property: 'og:' + name, content })
  }
  if (path === '/plugin')
    insert(
      'script',
      { type: 'application/ld+json' },
      JSON.stringify(software_schema(release, page.description)),
    )
}
