import { test, expect } from '@playwright/test'

test('公开单场榜的匿名车辆、主页链接、日期、组合筛选和翻页', async ({ page }, meta) => {
  const headers = { 'access-control-allow-origin': '*' }
  await page.route('https://wot-cdn.ly.run/public/stats.json', (route) =>
    route.fulfill({
      headers,
      json: {
        statsDate: new Date(Date.now() + 28800000).toISOString().slice(0, 10),
        updatedAt: new Date().toISOString(),
        totalUsers: 95,
        totalBattles: 12658,
        todayBattles: 143,
      },
    }),
  )
  await page.route('https://wot-api.ly.run/v1/rankings**', (route) => {
    const query = new URL(route.request().url()).searchParams
    const current = Number(query.get('page') || 1)
    const items = Array.from({ length: 50 }, (_, i) => ({
      rank: (current - 1) * 50 + i + 1,
      score: 9225 - i * 93,
      vehicle: ['49', '1', '2561', '17', '1073'][i % 5],
      player: i % 3 === 1 ? { accountId: '12345', playerName: '测试车长' } : null,
    }))
    return route.fulfill({
      headers,
      json: {
        items,
        total: 1000,
        matched: 1048,
        scanned: 1154,
        pageSize: 50,
        page: current,
        updatedAt: new Date().toISOString(),
      },
    })
  })
  await page.goto('/')
  await page.getByRole('link', { name: '单场榜' }).click()
  const rows = page.locator('.rankings tbody tr')
  await expect(rows).toHaveCount(50)
  await expect(rows.first()).toContainText('59式')
  await expect(rows.first()).toContainText('匿名')
  await expect(rows.first().locator('a')).toHaveCount(0)
  await expect(rows.nth(1).locator('a')).toHaveAttribute('href', '/players/12345')
  await page.screenshot({ path: meta.outputPath('rankings.png') })
  await page.setViewportSize({ width: 375, height: 900 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.screenshot({ path: meta.outputPath('rankings-mobile.png') })
  await page.getByRole('button', { name: '月榜', exact: true }).click()
  await page.getByLabel('战斗月份').fill('2026-09')
  await page.getByRole('button', { name: '标伤', exact: true }).click()
  await page.getByLabel('车辆等级').selectOption('8')
  await page.getByRole('combobox', { name: '车型', exact: true }).selectOption('MT')
  await page.getByLabel('车辆类型').selectOption('premium')
  await page.getByLabel('战场角色').selectOption('role_MT_universal')
  await page.getByLabel('榜单页码').selectOption('20')
  await expect(rows.first().locator('td').first()).toHaveText('951')
  const query = new URL(page.url()).searchParams
  expect(Object.fromEntries(query)).toEqual({
    tier: '8',
    type: 'MT',
    kind: 'premium',
    role: 'role_MT_universal',
    metric: 'points',
    period: '2026-09',
    page: '20',
  })
  await page.reload()
  await expect(rows.last().locator('td').first()).toHaveText('1000')
  await page.getByRole('button', { name: '清除筛选' }).click()
  await expect(rows.first().locator('td').first()).toHaveText('1')
  await page.getByRole('button', { name: '日榜', exact: true }).click()
  await expect(page.getByLabel('战斗日期')).toHaveValue('2026-09-01')
  await page.goto('/offline.html')
  await expect(page.getByRole('link', { name: '单场榜' })).toHaveCount(0)
})

test('环线独立页匿名直达、推测值标注、筛选和空数据', async ({page}) => {
  await page.setViewportSize({width:375,height:812})
  let empty = false
  let incomplete = false
  await page.route('https://wot-api.ly.run/v1/marks', route => route.fulfill({
    headers:{'access-control-allow-origin':'*'},
    json:{asOf:'2026-12-25T02:00:00Z',incomplete,items:empty ? [] : [
      {vehicle:'17',count:7,ranges:[[1800,1850],null,null]},
      {vehicle:'1',count:5,ranges:[null,[2300,2350],[2800,2900]]},
    ]},
  }))
  await page.goto('/')
  await page.getByRole('button', { name: '打开菜单' }).click()
  await page.getByRole('link',{name:'环线推测'}).click()
  await expect(page).toHaveURL(/\/marks$/)
  await expect(page.locator('h1')).toContainText('推测值')
  await expect(page.locator('.mark-board thead small')).toHaveText(['推测值','推测值','推测值'])
  const rows = page.locator('.mark-board tbody tr')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('1800 – 1850')
  await expect(rows.first()).toContainText('暂无推测')
  await page.getByLabel('筛选推测值').selectOption({index:3})
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('2800 – 2900')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await expect(page.locator('.mark-board')).not.toContainText('最近 100 场')
  empty = true
  incomplete = true
  await page.reload()
  await expect(page.locator('.mark-board')).toContainText('部分样本尚未汇总')
  await expect(page.locator('.mark-board')).not.toContainText('近期暂无符合条件')
  incomplete = false
  await page.reload()
  await expect(page.locator('.mark-board')).toContainText('近期暂无符合条件的公开结算')
})
