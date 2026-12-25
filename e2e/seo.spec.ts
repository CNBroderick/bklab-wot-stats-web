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
