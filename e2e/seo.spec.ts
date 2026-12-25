import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
const pages = JSON.parse(readFileSync('src/data/public-pages.json', 'utf8')) as Record<
  string,
  { title: string; description: string }
>
const release = JSON.parse(readFileSync('src/data/plugin-release.json', 'utf8'))

test('公开页的静态正文、规范链接与 SPA 元数据一致', async ({ page }) => {
  const sitemap = readFileSync('dist/sitemap.xml', 'utf8')
  expect(sitemap.match(/<loc>/g)).toHaveLength(Object.keys(pages).length)
  expect(readFileSync('dist/robots.txt', 'utf8')).toContain('Sitemap: https://wot.ly.run/sitemap.xml')
  for (const path of ['app', 'offline'])
    expect(readFileSync('dist/' + path + '.html', 'utf8')).toMatch(/name="robots" content="noindex/)
  for (const [route, info] of Object.entries(pages)) {
    const url = 'https://wot.ly.run' + route
    expect(sitemap).toContain('<loc>' + url + '</loc>')
    const html = readFileSync('dist/' + (route === '/' ? 'index' : route.slice(1)) + '.html', 'utf8')
    expect(html).toContain('<h1>')
    expect(html).toContain('rel="canonical" href="' + url + '"')
    expect(html).not.toContain('noindex')
    await page.goto(route)
    await expect(page.locator('#app[data-v-app]')).toHaveCount(1)
    await expect(page).toHaveTitle(info.title)
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', url)
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', info.description)
  }
  await page.goto('/plugin')
  await expect(page.locator('.guide')).toBeVisible()
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText())
  expect(schema.softwareVersion).toBe(release.version)
  expect(schema.downloadUrl).toBe(release.downloadUrl)
  await page.locator('nav a[href="/import"]').click()
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel=canonical],script[type="application/ld+json"]')).toHaveCount(0)
  await page.goto('/battle/1234567890123456789')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
})

test('安装入口直达图文指南和独立目录说明', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 })
  await page.goto('/')
  await expect(page.locator('footer a[href="/plugin"]')).toHaveText('插件安装指南')
  const downloads = page.getByRole('button', { name: '下载与安装' })
  await downloads.click()
  await expect(page.locator('.plugin-links a[href="/plugin"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(downloads).toBeFocused()
  await expect(downloads).toHaveAttribute('aria-expanded', 'false')
  await downloads.click()
  await page.locator('.drop h2').click()
  await expect(downloads).toHaveAttribute('aria-expanded', 'false')
  await downloads.click()
  await page.locator('.plugin-links a[href="/plugin"]').click()
  await expect(page).toHaveURL(/\/plugin$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const images = page.locator('.guide figure img')
  await expect(images).toHaveCount(4)
  for (const img of await images.all()) {
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(900)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator('.guide a[href="/local-files"]').click()
  await expect(page.locator('.files')).toContainText('pending_results.json')
  await page.reload()
  await expect(page.locator('.files')).toContainText('raw/<arenaUniqueID>.json')
  const sections = page.locator('.files details')
  await expect(sections).toHaveCount(4)
  for (const section of await sections.all()) {
    await section.locator('summary').click()
    expect(JSON.parse(await section.locator('pre').innerText())).toBeTruthy()
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

test('下载菜单分别打开 Web 与插件更新日志，手机可刷新直达', async ({ page }) => {
  const history = JSON.parse(readFileSync('src/data/web-history.json', 'utf8'))
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: '下载与安装' })
  await menu.click()
  const link = page.locator('.plugin-links a[href="/web-changelog"]')
  await expect(link).toHaveText('Web v' + history[0].version + ' · 更新日志')
  await link.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await expect(page).toHaveURL(/\/web-changelog$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Web 更新日志', exact: true })).toBeVisible()
  await expect(page.locator('.history article')).toHaveCount(history.length)
  await expect(page.locator('.history .latest a')).toHaveAttribute(
    'href', 'https://github.com/CNBroderick/bklab-wot-stats-web/releases/tag/v' + history[0].version,
  )
  await expect(page.locator('.history a[download]')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await menu.click()
  await page.locator('.plugin-links a[href="/changelog"]').click()
  await expect(page.getByRole('heading', { name: '插件更新日志' })).toBeVisible()
  await page.goto('/offline.html')
  await expect(page.locator('a[href="/web-changelog"]')).toHaveCount(0)
})

test('坦克收益筛选页在手机和桌面显示实测图与独立下载地址', async ({ page }) => {
  const filter = JSON.parse(readFileSync('src/data/vehicle-filter-release.json', 'utf8'))
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const entry = page.locator('nav a[href="/vehicle-filter"]')
    await expect(entry).toHaveText('收益筛选插件')
    await entry.click()
    await expect(entry).toHaveClass(/active/)
    await expect(page).toHaveURL(/\/vehicle-filter$/)
    const article = page.locator('.vehicle-filter')
    await expect(article.locator('h1')).toHaveText('坦克收益筛选')
    await expect(article.locator('img')).toHaveJSProperty('naturalWidth', 288)
    for (const url of [filter.downloadUrl, filter.wbp.downloadUrl, filter.repoUrl])
      await expect(article.locator('a[href="' + url + '"]')).toBeVisible()
    const details = article.locator('details.technical')
    await expect(details).toHaveJSProperty('open', false)
    await details.locator('summary').click()
    await expect(details.locator('h3')).toHaveCount(5)
    await expect(details.getByText('能否一起安装？')).toBeVisible()
    await expect(details).toContainText('尚未验证')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})
