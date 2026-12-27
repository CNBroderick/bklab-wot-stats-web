import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const root = execFileSync(process.execPath, ['scripts/create-fixtures.mjs'], { encoding: 'utf8' }).trim()
for (const width of [1440, 390]) {
  test('本地战绩 ' + width, async ({ page, context }, meta) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text())
    })
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.locator('.armor')).toBeVisible()
    await page.screenshot({ path: meta.outputPath('import.png'), fullPage: true })
    await context.setOffline(true)
    const input = page.locator('input[webkitdirectory]')
    await input.setInputFiles(join(root, 'small', '900001'))
    await expect(page.locator('.career')).toContainText('55.00%')
    await expect(page.locator('.summary').first()).toContainText('33.33%')
    await expect(page.locator('canvas')).toBeVisible()
    const rates = page.locator('.split button strong')
    await expect(rates.first()).toBeVisible()
    expect(await rates.evaluateAll(nodes => nodes.every(node =>
      node.clientHeight <= Math.ceil(parseFloat(getComputedStyle(node).lineHeight)) &&
      node.scrollWidth <= node.clientWidth
    ))).toBeTruthy()
    await expect(page.getByText(/当前范围暂无 PR/)).toBeVisible()
    await page.screenshot({ path: meta.outputPath('overview.png'), fullPage: true })
    if (width === 390) await page.getByRole('button', { name: '打开菜单' }).click()
    await page.getByText('车辆库', { exact: true }).click()
    await page.locator('.vehicle').filter({ hasText: '测试一号' }).click()
    await expect(page.locator('.list-row')).toHaveCount(2)
    await page.locator('.list-row').filter({ hasText: '胜利' }).click()
    await expect(page.locator('tbody tr')).toHaveCount(30)
    await page.locator('tbody tr').first().locator('td').nth(2).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByLabel('搜索结算字段').fill('伤害')
    await expect(dialog.locator('dt').first()).toContainText('damageDealt')
    await dialog.getByText('原始 JSON', { exact: true }).click()
    const data = JSON.parse(await dialog.locator('pre').innerText())
    expect(Object.keys(data.players)).toHaveLength(1)
    expect(Object.keys(data.vehicles)).toHaveLength(1)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.getByText('返回', { exact: true }).click()
    await expect(page.locator('.list-row')).toHaveCount(2)
    await page.locator('.list-row').filter({ hasText: '平局' }).click()
    await expect(page.getByText(/未导入对应/)).toBeVisible()
    await input.setInputFiles(join(root, 'large', '900001'))
    await expect(page.locator('.coverage')).toContainText('2,289')
    if (width === 390) await page.getByRole('button', { name: '打开菜单' }).click()
    await page.getByText('战斗记录', { exact: true }).click()
    await page.getByText('下一页').click()
    await expect(page.locator('.pager')).toContainText('2 / 115')
    await page
      .locator('input[type=file]:not([webkitdirectory])')
      .setInputFiles(join(root, 'gzip', '2026-12.jsonl.gz'))
    await expect(page.locator('.coverage')).toContainText('采集 2 场')
    if (width === 390) await page.getByRole('button', { name: '打开菜单' }).click()
    await page.getByText('本地导入', { exact: true }).click()
    await page.getByText('体验示例战绩').click()
    await expect(page.locator('.coverage')).toContainText('120')
    expect(errors).toEqual([])
  })
}

test('取消和失败后保留上一份数据，拖放可重试', async ({ page }) => {
  await page.goto('/')
  await page.getByText('体验示例战绩').click()
  await expect(page.locator('.coverage')).toContainText('120')
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('input[webkitdirectory]')!
    const transfer = new DataTransfer()
    transfer.items.add(new File(['invalid'], '2025-03.jsonl'))
    input.files = transfer.files
    input.dispatchEvent(new Event('change'))
  })
  await expect(page.getByRole('alert')).toContainText('没有可用战绩')
  await expect(page.locator('.coverage')).toContainText('120')
  await page.evaluate(async () => {
    const input = document.querySelector<HTMLInputElement>('input[webkitdirectory]')!
    const transfer = new DataTransfer()
    const row = JSON.stringify({
      arenaUniqueID: '23',
      accountId: '100',
      battleTime: 1730000000,
      result: 'draw',
    })
    transfer.items.add(new File([(row + '\n').repeat(100000)], '2025-03.jsonl'))
    input.files = transfer.files
    input.dispatchEvent(new Event('change'))
    await Promise.resolve()
    document.querySelector<HTMLButtonElement>('.overlay button')!.click()
  })
  await expect(page.locator('.overlay')).toHaveCount(0)
  await expect(page.locator('.coverage')).toContainText('120')
  await page.evaluate(() => {
    const transfer = new DataTransfer()
    const rows = ['101', '102'].map((account_id) =>
      JSON.stringify({
        arenaUniqueID: '23',
        accountId: account_id,
        battleTime: 1730000000,
        result: account_id === '101' ? 'draw' : 'win',
      }),
    )
    transfer.items.add(new File([rows.join('\n')], '2025-03.jsonl'))
    document.querySelector('.shell')!.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer }))
  })
  await expect(page.locator('.coverage')).toContainText('采集 1 场')
  await page.getByLabel('选择账号').selectOption('CN/102')
  await expect(page.locator('.summary').first()).toContainText('100.00%')
  await page.getByLabel('清空本次数据').click()
  await expect(page.locator('.drop')).toBeVisible()
})
test('独立 HTML 从本地文件冷启动', async ({ page, context }) => {
  await context.setOffline(true)
  const network: string[] = []
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) network.push(request.url())
  })
  await page.goto(new URL('../offline/wot-stats.html', import.meta.url).href)
  await page.locator('input[webkitdirectory]').setInputFiles(join(root, 'small', '900001'))
  await expect(page.locator('.summary').first()).toContainText('33.33%')
  await expect(page.locator('canvas')).toBeVisible()
  await page.locator('.list-row').filter({ hasText: '胜利' }).click()
  await expect(page.locator('tbody tr')).toHaveCount(30)
  expect(network).toEqual([])
})

test('单文件离线查看评级、切换指标及查看单场变化', async ({ page, context }, meta) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await context.setOffline(true)
  await page.goto(new URL('../offline/wot-stats.html', import.meta.url).href)
  await page.getByText('体验示例战绩').click()
  const panel = page.locator('section').filter({ has: page.getByLabel('评级指标') })
  await expect(panel.locator('canvas')).toBeVisible()
  await expect(panel).toContainText('WTR 6900')
  await panel.getByLabel('评级指标').selectOption('pr')
  await expect(panel).toContainText('PR 6238')
  await panel.locator('canvas').hover()
  await panel.screenshot({ path: meta.outputPath('ratings.png') })
  await page.locator('.list-row').first().click()
  await expect(page.locator('.summary').first()).toContainText('6238（+1）')
  await expect(page.locator('.summary').first()).toContainText('6900（+4）')
  expect(errors).toEqual([])
})
test('首场仅有 PR 时直接显示单点，零涨跌区别于缺失', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 850 })
  await page.goto('/')
  const row = {
    accountId: '900001',
    arenaUniqueID: '101',
    battleTime: 1766220000,
    result: 'win',
    globalRating: 6200,
    globalRatingDelta: 0,
    ratingScope: 'single',
    ratingCapturedAt: '2025-12-20T09:00:00.123456Z',
  }
  await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({
    name: '2025-12.jsonl',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(row)),
  })
  await expect(page.locator('.rating-last')).toContainText('PR 6200 · 单场涨跌 0 · 1 份快照')
  await page.getByLabel('评级指标').selectOption('wtr')
  await expect(page.getByText(/当前范围未采集到 WTR/)).toBeVisible()
  await page.getByLabel('评级指标').selectOption('pr')
  await expect(page.locator('canvas').last()).toBeVisible()
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(390)
})
test('亮色、趋势范围、收支排序', async ({ page }, meta) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await page.getByLabel('切换至亮色').click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByText('体验示例战绩').click()
  await page.getByRole('button', { name: '近 7 天', exact: true }).click()
  await expect(page.locator('.chart-range')).toContainText('2026-11-18 至 2026-11-24')
  await page.getByLabel('趋势指标').selectOption('每日净收益')
  await page.locator('.interval button').last().click()
  await expect(page.locator('.chart-range')).toContainText('2026-11-01')
  await page.getByText('战斗记录', { exact: true }).click()
  await page.getByLabel('排序', { exact: true }).selectOption('net')
  await expect(page).toHaveURL(/sort=net/)
  const net = page.locator('.list-row [data-label="净收益"]')
  await expect(net).toHaveCount(20)
  await expect
    .poll(async () => Number((await net.first().innerText()).replaceAll(',', '')))
    .toBeGreaterThan(20000)
  const values = (await net.allInnerTexts()).map((x) => Number(x.replaceAll(',', '')))
  expect(values).toEqual([...values].sort((a, b) => b - a))
  await page.screenshot({ path: meta.outputPath('records.png') })
  await page.getByLabel('切换至暗色').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})
test('按账号补录 WTR，组合筛选角色与车辆类型并检查车辆均值', async ({ page }, meta) => {
  await page.goto('/')
  await page.getByText('体验示例战绩').click()
  await page.getByLabel('手动填写 WTR').fill('5555')
  await page.getByLabel('手动填写 WTR').blur()
  await page.locator('nav a').nth(1).click()
  await page.getByLabel('车辆角色').selectOption('role_HT_assault')
  await expect(page.locator('.list-row.vehicle')).toHaveCount(2)
  await page.getByLabel('车辆类型').selectOption('premium')
  await expect(page.locator('.list-row.vehicle')).toHaveCount(1)
  await expect(page.locator('.list-row.vehicle')).toContainText('金币车 · 突击型重型坦克')
  await page.getByLabel('车辆排序').selectOption('points')
  for (const label of ['平均伤害', '平均协助', '平均标伤'])
    await expect(page.locator('.list-row [data-label="' + label + '"]')).toBeVisible()
  await page.screenshot({ path: meta.outputPath('vehicles.png') })
  await page.locator('nav a').first().click()
  await expect(page.getByLabel('手动填写 WTR')).toHaveValue('5555')
  await page.locator('input[webkitdirectory]').setInputFiles(join(root, 'small', '900001'))
  await expect(page.getByLabel('手动填写 WTR')).toHaveValue('')
})
test('等级和车辆文字联动，支持键盘选择、清除和跨页面保留', async ({ page }) => {
  await page.goto('/')
  await page.getByText('体验示例战绩').click()
  await page.getByText('车辆库', { exact: true }).click()
  await page.getByLabel('车辆等级').selectOption('8')
  await expect(page.locator('.list-row.vehicle')).toHaveCount(2)
  const box = page.getByRole('combobox', { name: '车辆', exact: true })
  await box.fill('猎')
  await expect(page.locator('.list-row.vehicle')).toHaveCount(1)
  await expect(page.getByRole('option', { name: /猎隼/ })).toBeVisible()
  await box.press('ArrowDown')
  await box.press('Enter')
  await expect(page).toHaveURL(/vehicle=2/)
  await page.getByText('银币分析', { exact: true }).click()
  await expect(page.locator('.income-row')).toHaveCount(1)
  await page.getByLabel('清除车辆筛选').click()
  await expect(page.locator('.income-row')).toHaveCount(2)
  await page.getByText('重置', { exact: true }).click()
  await expect(page.locator('.income-row')).toHaveCount(5)
})
test('地图筛选、排序、流水和详情', async ({ page }, meta) => {
  await page.goto('/')
  await page.getByText('体验示例战绩').click()
  await page.getByText('地图统计', { exact: true }).click()
  await expect(page.locator('.map-row')).toHaveCount(9)
  await page.getByLabel('地图排序').selectOption('rate')
  await expect(page).toHaveURL(/map_order=rate/)
  await page.getByLabel('筛选地图').selectOption('3')
  await expect(page.locator('.map-row')).toHaveCount(1)
  await expect(page.locator('.map-row')).toContainText('锡默尔斯多夫')
  await page.locator('.map-row').click()
  await expect(page.locator('.list-row')).toHaveCount(14)
  await page.locator('.list-row').first().click()
  await expect(page.getByText(/原始 ID 3/)).toBeVisible()
  await page.getByText('返回', { exact: true }).click()
  await expect(page.getByLabel('筛选地图')).toHaveValue('3')
  await page.getByText('重置', { exact: true }).click()
  await page.getByText('地图统计', { exact: true }).click()
  await expect(page.locator('.map-row')).toHaveCount(9)
  await page.screenshot({ path: meta.outputPath('maps.png'), fullPage: true })
})

test('车辆库按需读取本地结算，展示评级与一环估算', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const rows = ['101', '102'].map((id, i) => ({
    arenaUniqueID: id, accountId: '900001', battleTime: 1766220000 + i * 600,
    typeCompDescr: 17, bonusType: 1, result: 'win',
  }))
  await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles([
    { name: '2025-12.jsonl', mimeType: 'application/json',
      buffer: Buffer.from(rows.map(row => JSON.stringify(row)).join('\n')) },
    ...rows.map(({ arenaUniqueID }, i) => ({
      name: arenaUniqueID + '.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ arenaUniqueID, personal: {
        17: { accountDBID: 900001, typeCompDescr: 17, damageRating: 64 + i, movingAvgDamage: 1800 + i * 50 },
      } })),
    })),
  ])
  await expect(page.getByRole('heading', { name: '近期表现对比' })).toBeVisible()
  await page.getByRole('button', { name: '打开菜单' }).click()
  await page.getByText('车辆库', { exact: true }).click()
  await page.getByRole('button', { name: '分析本地结算' }).click()
  await expect(page.locator('.marks tbody')).toContainText('1800 – 1850')
  await expect(page.locator('.marks tbody')).toContainText('65%')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
