import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { randomBytes } from 'node:crypto'

test('网站下载单文件，离线分析车辆收益并下钻', async ({ page }, meta) => {
  await page.goto('/')
  const event = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载与安装' }).click()
  await page.getByText('下载离线版').click()
  const file = await event
  expect(readFileSync(await file.path()).equals(readFileSync('dist/offline.html'))).toBeTruthy()
  await page.goto('/offline.html')
  await expect(page.getByText('邮箱登录')).toHaveCount(0)
  await page.getByText('体验示例战绩').click()
  await page.getByText('银币分析', { exact: true }).click()
  await expect(page.getByText('每日收支趋势')).toBeVisible()
  await expect(page.locator('.income-row')).toHaveCount(5)
  await page.getByLabel('收益指标').selectOption({ label: '每点标伤净收益' })
  const values = (await page.locator('.income-row strong').allTextContents()).map((s) =>
    Number(s.replaceAll(',', '')),
  )
  expect(values).toEqual([...values].sort((a, b) => b - a))
  await page.getByLabel('最低有效场次').selectOption('50')
  await expect(page.locator('.income-row')).toHaveCount(0)
  await page.getByLabel('最低有效场次').selectOption('5')
  await page.setViewportSize({ width: 390, height: 900 })
  await expect(page.locator('.income-row')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: meta.outputPath('income.png'), fullPage: true })
  await page.locator('.income-row').first().click()
  await expect(page).toHaveURL(/records.*vehicle=/)
})
test('联调内存 API 的一次性票据、签名、归档缓存、刷新和退出', async ({ page }) => {
  test.skip(!existsSync('../bklab-wot-stats-backend/services/api/app.js'), '单独 Web 仓库无私有后端')
  const local = createRequire(new URL('../../bklab-wot-stats-backend/package.json', import.meta.url))
  const { MemoryStorage } = local('./shared/memory-storage')
  const { loadConfig } = local('./shared/config')
  const { keys, writeJson, writeGzJson } = local('./shared/store')
  const { sha256hex } = local('./shared/crypto')
  const storage = new MemoryStorage({})
  const origin = 'https://wot.ly.run'
  const host = 'https://bklab-wot-stats-data.oss-cn-beijing.aliyuncs.com'
  storage.presignGet = (key: string) => host + '/' + key
  const config = loadConfig({ BKWS_WEB_ORIGIN: origin, BKWS_JWT_SECRET: randomBytes(32).toString('hex') })
  const api = local('./services/api/app').createApiApp({ config, storage, logger: { log() {}, error() {} } })
  const ticket = 'wtk_' + randomBytes(24).toString('base64url')
  const accountId = '10001'
  await writeJson(storage, keys.ticket(sha256hex(ticket)), { accountId, expiresAt: Date.now() + 60000 })
  await writeJson(storage, keys.auth(accountId), { accountId, status: 'active' })
  await writeJson(storage, keys.privacy(accountId), {accountId, visibility:'private'})
  await writeJson(storage, keys.index(accountId), {
    accountId,
    months: { '2026-11': {}, '2026-12': {}, '2026-10': {} },
  })
  await writeGzJson(storage, keys.dossier(accountId), {
    accountId,
    playerName: '云端测试车长',
    payload: { totalBattles: 12345, wtr: 6889 },
  })
  for (const m of [10, 11, 12])
    await storage.put(
      keys.bundle(accountId, '2026-' + m),
      gzipSync(
        JSON.stringify({
          accountId,
          arenaUniqueID: String(m),
          result: 'win',
          battleTime: '2026-' + m + '-01T01:00:00Z',
          netCredits: 333,
        }),
      ),
    )
  let bundles = 0
  await writeGzJson(storage, keys.raw(accountId, '12'), {
    arenaUniqueID: '12',
    players: { 10001: { name: '云端车长', team: 1 } },
    vehicles: { 77: [{ accountDBID: 10001, damageDealt: 321 }] },
    personal: { avatar: { accountDBID: 10001, credits: 12345, freeXPReplay: '\u0005\u0000�' } },
  })
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.origin === origin)
      return route.fulfill({
        path: 'dist' + (url.pathname.startsWith('/assets/') ? url.pathname : '/index.html'),
      })
    if (url.origin === host) {
      if (url.pathname.includes('bundle')) bundles++
      return route.fulfill({
        body: await storage.get(url.pathname.slice(1)),
        headers: { 'access-control-allow-origin': origin },
      })
    }
    if (url.origin !== 'https://wot-api.ly.run') return route.abort()
    const result = await api.dispatch({
      method: req.method(),
      url: url.pathname,
      headers: await req.allHeaders(),
      body: req.postDataBuffer(),
    })
    if (result.headers['set-cookie']) result.headers['set-cookie'] = result.headers['set-cookie'][0]
    if (result.status >= 400) console.log(url.pathname, result.status, JSON.parse(result.body).error.code)
    await route.fulfill(result)
  })
  await page.goto(origin + '/#ticket=' + ticket)
  await expect(page.locator('.coverage')).toContainText('采集 2 场')
  expect(page.url()).not.toContain('ticket')
  await expect(page).toHaveURL(origin + '/overview')
  await expect(page.locator('.career')).toContainText('6,889')
  await expect(page.getByLabel('完整车辆档案')).toBeChecked()
  await expect(page.getByText(/完整档案暂不可用/)).toBeVisible()
  await page.locator('.list-row').first().click()
  await page.getByRole('button', { name: '查看玩家详情 云端车长' }).click()
  await page.getByRole('tab', { name: '个人结算' }).click()
  await expect(page.getByRole('dialog')).toContainText('12345')
  await page.getByLabel('关闭玩家详情').click()
  await page.getByText('查看整场 JSON').click()
  await expect(page.getByRole('dialog').locator('pre')).toContainText('云端车长')
  const json_view = page.getByRole('dialog').locator('pre')
  await expect(json_view).toContainText('不可读数据')
  await page.getByLabel('易读模式').uncheck()
  await expect(json_view).toContainText('\\u0005\\u0000')
  await page.getByLabel('关闭整场 JSON').click()
  const event = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载原始 JSON', exact: true }).click()
  const raw_file = await event
  expect(raw_file.suggestedFilename()).toBe('12.json')
  expect(JSON.parse(readFileSync(await raw_file.path(), 'utf8')).personal.avatar).toMatchObject({
    credits: 12345, freeXPReplay: '\u0005\u0000�',
  })
  await page.getByText('返回', { exact: true }).click()
  await writeGzJson(storage, keys.dossierFull(accountId), {
    accountId,
    payload: { vehiclesMeta: { 101: { userName: '测试战车', level: 9 } } },
  })
  await page.getByLabel('归档月份').selectOption('all')
  await expect(page.locator('.coverage')).toContainText('采集 3 场')
  expect(bundles).toBe(3)
  await page.getByText('银币分析', { exact: true }).click()
  await expect(page).toHaveURL(origin + '/economy')
  await page.reload()
  await expect(page.locator('.coverage')).toContainText('采集 2 场')
  await expect(page.getByText('每日收支趋势')).toBeVisible()
  await expect(page.getByLabel('完整车辆档案')).toBeChecked()
  await expect(page.getByText(/完整档案暂不可用/)).toHaveCount(0)
  expect(bundles).toBe(3)
  await page.setViewportSize({ width: 375, height: 812 })
  const account_actions = page.getByRole('button', { name: '账号管理' })
  await expect(page.getByText('退出登录')).toBeHidden()
  await account_actions.click()
  await page.getByRole('link', {name:'我的账号主页'}).click()
  await expect(page).toHaveURL(origin + '/players/10001')
  await expect(page.locator('.directory article')).toContainText('云端测试车长')
  await expect(page.locator('.directory article')).toContainText('仅自己可见')
  await expect(page.getByText('复制主页链接')).toHaveCount(0)
  await page.goBack()
  await expect(page.getByText('每日收支趋势')).toBeVisible()
  await account_actions.click()
  await page.screenshot({ path: test.info().outputPath('account-menu.png') })
  await page.getByRole('button', { name: '绑定邮箱' }).click()
  await expect(page.getByLabel('邮箱验证码')).toBeVisible()
  await page.locator('.binding-title button').click()
  await account_actions.click()
  await page.getByRole('button', { name: '清除缓存' }).click()
  await expect(page.getByText('已清除本机月份缓存')).toBeVisible()
  await account_actions.click()
  await page.getByText('退出登录').click()
  await expect(page.getByText('邮箱登录')).toBeVisible()
  await expect(page.locator('.coverage')).toHaveCount(0)
})
test('兼容旧链接和默认导出路径', async ({ page, baseURL }) => {
  await page.goto('/#/overview')
  await expect(page).toHaveURL(new URL('/overview', baseURL).href)
  await expect(page.locator('.local-path code')).toHaveText(String.raw`%USERPROFILE%\Documents\坦克世界战绩`)
})
test('官网安装器识别旧版并拒绝损坏的文件', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const folder = await root.getDirectoryHandle('mods', { create: true })
    const target = await folder.getDirectoryHandle('2.4.2.2', { create: true })
    await target.getFileHandle('bklab.wot.stats_0.0.1.wotmod', { create: true })
    Object.assign(window, { showDirectoryPicker: async () => folder })
  })
  await page.route('https://wot-cdn.ly.run/**', (r) =>
    r.fulfill({ body: 'bad', headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.getByRole('button', { name: '下载与安装' }).click()
  await page.getByText('安装插件', { exact: true }).click()
  const install = page.getByText('选择目录安装', { exact: true })
  await install.click()
  await expect(page.locator('.guide')).toContainText('发现旧插件')
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const mods = await root.getDirectoryHandle('mods')
    const target = await mods.getDirectoryHandle('2.4.2.2')
    await target.removeEntry('bklab.wot.stats_0.0.1.wotmod')
  })
  await install.click()
  await expect(page.locator('.guide')).toContainText('安装包校验失败')
})

test('未登录从页脚进入平台状态查看全站汇总，支持失败重试、窄屏与跨日', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  let success = false
  await page.clock.install({ time: new Date('2026-12-24T15:58:00Z') })
  await page.route('https://wot-cdn.ly.run/public/stats.json', (route) =>
    success
      ? route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          json: {
            totalUsers: 12,
            totalBattles: 3456,
            todayBattles: 7,
            todayActiveUsers: 6,
            todayBattleUsers: 4,
            statsDate: '2026-12-24',
            updatedAt: '2026-12-24T15:45:00.000Z',
          },
        })
      : route.abort(),
  )
  await page.goto('/')
  await expect(page.locator('footer')).not.toContainText('累计同步账号')
  await page.locator('footer a[href="/status"]').click()
  const stats = page.getByRole('region', { name: '履迹全站统计' })
  await expect(stats).toContainText('统计刷新失败')
  const builds = stats.getByRole('region', { name: '软件版本' })
  const assistant = JSON.parse(readFileSync('src/data/plugin-release.json', 'utf8'))
  const filter = JSON.parse(readFileSync('src/data/vehicle-filter-release.json', 'utf8'))
  const web = JSON.parse(readFileSync('package.json', 'utf8'))
  await expect(builds.locator('strong')).toHaveText(['战绩助手', '坦克收益筛选', 'Web', '离线版'])
  await expect(builds.locator('a')).toHaveText([assistant, filter, web, web].map(item => 'v' + item.version))
  const times = builds.locator('time')
  await expect(times.nth(0)).toHaveAttribute('datetime', assistant.builtAt)
  await expect(times.nth(1)).toHaveAttribute('datetime', filter.builtAt)
  const built_at = await times.nth(2).getAttribute('datetime')
  expect(Date.parse(built_at!)).toBeGreaterThan(0)
  await expect(times.nth(3)).toHaveAttribute('datetime', built_at!)
  success = true
  await stats.getByText('重试').click()
  await expect(stats.locator('b')).toHaveText(['12', '6', '4', '3,456', '7', '1.8'])
  await expect(stats).toContainText('23:45')
  expect(await stats.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy()
  await page.clock.fastForward(180000)
  await expect(stats.locator('b')).toHaveText(['12', '—', '—', '3,456', '—', '—'])
  await expect(stats).toContainText('今日数据待归档')
})

test('偶游 WBP 顶栏与图文安装页指向同一版本，离线版不展示', async ({ page }) => {
  const release = JSON.parse(readFileSync('src/data/plugin-release.json', 'utf8'))
  const url =
    'https://wot-cdn.ly.run/plugin/releases/bklab.wot.stats_' +
    release.version +
    '_' +
    release.wotVersion +
    '.wbp'
  await page.goto('/')
  await expect(page.locator('.plugin-links').getByText('下载 WBP')).toHaveAttribute('href', url)
  await page.getByRole('button', { name: '下载与安装' }).click()
  await page.getByText('安装插件', { exact: true }).click()
  const box = 'https://wot.ouj.com/hezi/index.html'
  await expect(page.locator('.guide').getByText('下载盒子')).toHaveAttribute('href', box)
  await expect(page.locator('footer').getByText('偶游坦克世界盒子')).toHaveAttribute('href', box)
  await expect(page.locator('.guide').getByText(/下载 WBP/)).toHaveAttribute('href', url)
  await page.goto('/offline.html')
  await expect(page.getByText('本地战绩导入')).toBeVisible()
  await expect(page.getByText(/下载 WBP/)).toHaveCount(0)
})

test('匿名建议广场：直达、签名、提交、分享、互动、隐私、窄屏和离线隔离', async ({ page }) => {
  test.skip(!existsSync('../bklab-wot-stats-backend/services/api/app.js'), '需要本机 API')
  const local = createRequire(new URL('../../bklab-wot-stats-backend/package.json', import.meta.url))
  const storage = new (local('./shared/memory-storage').MemoryStorage)()
  const mailer = local('./shared/mailer').createMemoryMailer({ log: false })
  const config = local('./shared/config').loadConfig({
    BKWS_FEEDBACK_ENABLED: 'true',
    BKWS_FEEDBACK_ADMIN: 'team@example.invalid',
    BKWS_FEEDBACK_KEY: randomBytes(32).toString('base64'),
  })
  const api = local('./services/api/app').createApiApp({ config, storage, mailer })
  const origin = 'https://wot.ly.run'
  const devices = new Set<string>()
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.origin === origin)
      return route.fulfill({
        path: 'dist' + (url.pathname.startsWith('/assets/') ? url.pathname : '/index.html'),
      })
    if (url.origin !== 'https://wot-api.ly.run' || !url.pathname.startsWith('/v1/feedback'))
      return route.abort()
    const headers = await req.allHeaders()
    expect(headers.authorization).toBeUndefined()
    expect(headers.cookie).toBeUndefined()
    if (req.method() === 'POST') devices.add(req.postDataJSON().device.deviceId)
    const result = await api.dispatch({
      method: req.method(),
      url: url.pathname + url.search,
      headers,
      body: req.postDataBuffer(),
    })
    await route.fulfill(result)
  })
  await page.goto(origin + '/feedback')
  await expect(page.getByText('还没有公开建议')).toBeVisible()
  await page.getByRole('button', { name: '提建议', exact: true }).click()
  await page.getByLabel('建议标题').fill('希望增加趋势对比')
  await page.getByLabel('建议内容').fill('支持选择两台战车对比最近一个月的均伤')
  await page.getByLabel('回复邮箱（选填）').fill('anonymous@example.invalid')
  await page.getByLabel(/我同意/).check()
  await page.getByRole('button', { name: '提交建议' }).click()
  await expect(page).toHaveURL(/feedback\/[a-f0-9]{32}$/)
  await expect(page.getByText(/已收到你的建议/)).toBeVisible()
  await expect(page.locator('.square')).not.toContainText('anonymous@example.invalid')
  expect(mailer.outbox).toHaveLength(2)
  await page.getByRole('button', { name: '点赞 0' }).click()
  await page.getByRole('button', { name: '点赞 1' }).click()
  await expect(page.getByRole('button', { name: '点赞 2' })).toBeVisible()
  await page.getByLabel('匿名评论').fill('<b>我也想要</b>')
  await page.getByRole('button', { name: '发布评论' }).click()
  await expect(page.getByText('<b>我也想要</b>')).toBeVisible()
  expect(devices.size).toBe(4)
  const link = mailer.outbox
    .find((x: { to: string }) => x.to === 'anonymous@example.invalid')
    .text.match(/https:[^\s]+#confirm=\w+/)[0]
  await page.goto('about:blank')
  await page.goto(link)
  await page.getByRole('button', { name: '确认订阅' }).click()
  await expect(page.getByText(/已确认订阅/)).toBeVisible()
  expect(page.url()).not.toContain('#')
  await page.getByRole('link', { name: '全部建议' }).click()
  await page.getByRole('button', { name: '最多点赞' }).click()
  await expect(page.getByText('希望增加趋势对比')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByPlaceholder('搜索建议').fill('不匹配')
  await expect(page.getByText('没有符合条件的建议')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: '清除筛选' }).click()
  await expect(page.getByText('希望增加趋势对比')).toBeVisible()
})

test('插件更新日志可匿名直达，历史版本仅提供已发布的包', async ({ page }) => {
  const release = JSON.parse(readFileSync('src/data/plugin-release.json', 'utf8'))
  await page.goto('/')
  await page.getByRole('button', { name: '下载与安装' }).click()
  const link = page.locator('.plugin-links a[href="/changelog"]')
  await expect(link).toHaveAccessibleName('战绩助手更新日志 v' + release.version)
  await link.click()
  await expect(page).toHaveURL(/\/changelog$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: '插件更新日志' })).toBeVisible()
  const latest = page.locator('.history article.latest')
  await expect(latest.getByText('WOTMOD', { exact: true })).toHaveAttribute('href', release.downloadUrl)
  await expect(latest.getByText('WBP', { exact: true })).toHaveAttribute('href', release.wbp.downloadUrl)
  await expect(
    page.locator('.history article').filter({ hasText: 'v0.0.1' }).getByText('此版本未发布 WBP'),
  ).toHaveCount(1)
  await expect(page.locator('.history article').last().locator('a')).toHaveCount(1)
  for (const width of [390, 320, 1024]) {
    await page.setViewportSize({ width, height: 850 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.goto('/offline.html')
  await expect(page.locator('.plugin-links a[href="/changelog"]')).toHaveCount(0)
})

test('旧统计兼容与今日无人参战时的平均场次', async ({ page }) => {
  const stats = page.getByRole('region', { name: '履迹全站统计' })
  await page.clock.setFixedTime(new Date('2026-12-25T04:00:00Z'))
  let upgraded = false
  await page.route('https://wot-cdn.ly.run/public/stats.json', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        totalUsers: 3,
        totalBattles: 40,
        todayBattles: 0,
        statsDate: '2026-12-25',
        updatedAt: '2026-12-25T04:00:00.000Z',
        ...(upgraded ? { todayActiveUsers: 1, todayBattleUsers: 0 } : {}),
      },
    }),
  )
  await page.goto('/status')
  await expect(stats.locator('b')).toHaveText(['3', '—', '—', '40', '0', '—'])
  upgraded = true
  await page.reload()
  await expect(stats.locator('b')).toHaveText(['3', '1', '0', '40', '0', '—'])
})

test('访问统计按小时累计，跨日与暂无数据不展示旧值', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  await page.clock.install({ time: new Date('2026-12-24T15:58:00Z') })
  await page.route('https://wot-cdn.ly.run/public/stats.json', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: {
      totalUsers: 4, totalBattles: 20, todayBattles: 0,
      statsDate: '2026-12-24', updatedAt: '2026-12-24T15:45:00.000Z',
      traffic: { totalPv: 12345, totalUv: 6789, todayPv: 20, todayUv: 8, syncedAt: '2026-12-24T15:17:00.000Z' },
    },
  }))
  await page.goto('/status')
  const visits = page.getByRole('region', { name: '网站访问统计' })
  await expect(visits.locator('b')).toHaveText(['12,345', '6,789', '20', '8'])
  await expect(visits).toContainText('23:17')
  expect(await visits.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy()
  await page.clock.fastForward(180000)
  await expect(visits.locator('b')).toHaveText(['12,345', '6,789', '—', '—'])
})

test('邮箱登录独立展示，页脚保留实验室链接', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await expect(page.getByLabel('邮箱验证码')).toHaveCount(0)
  const labs = page.locator('footer a[href$="-plugin"] + a')
  await expect(labs).toHaveText('Broderick Labs')
  await expect(labs).toHaveAttribute('href', 'https://ly.run')
  await page.getByRole('link', { name: '邮箱登录' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.reload()
  await expect(page.getByRole('heading', { name: '邮箱登录' })).toBeVisible()
  await expect(page.getByLabel('邮箱验证码')).toBeVisible()
  await expect(page.getByLabel('动态口令')).toBeVisible()
  await expect(page.getByText('体验示例战绩')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.getByRole('button', { name: '打开菜单' }).click()
  await page.getByRole('link', { name: '本地导入', exact: true }).click()
  await expect(page.getByText('体验示例战绩')).toBeVisible()
  await expect(page.getByLabel('邮箱验证码')).toHaveCount(0)
})

test('访客查询昵称与 ID、直达主页、返回结果及不可见状态', async ({ page }, meta) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const identity = {accountId: '12345', playerName:'车长Alpha', visibility:'public', owner:false}
  await page.route('https://wot-api.ly.run/v1/players**', async route => {
    const params = new URL(route.request().url()).searchParams
    const id = params.get('accountId')
    const headers = { 'access-control-allow-origin': '*' }
    if (id && id !== identity.accountId) return route.fulfill({status:404,headers,json:{error:{code:'PLAYER_NOT_FOUND',message:'账号不存在或当前不可见'}}})
    const items = ['车长','12345'].includes(params.get('q') || '') ? [identity] : []
    await route.fulfill({headers,json:id ? {player:{...identity,updatedAt:'2026-12-12T12:00:00Z',career:{
      totalBattles:1000,wins:516,losses:470,draws:14,wtr:6789,damageDealt:1728000,damageAssisted:432100,frags:712,xp:654321,survivedBattles:312,
    }}} : {items}})
  })
  await page.goto('/')
  await page.getByRole('link',{name:'搜索账号'}).click()
  const input = page.getByRole('searchbox')
  await input.fill('车长')
  await input.press('Enter')
  await page.getByText('车长Alpha').click()
  await expect(page.locator('.directory article')).toContainText('51.60%')
  await expect(page.locator('.directory article')).toContainText('1,728')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('.directory article')).toContainText('6,789')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await page.screenshot({ path: meta.outputPath('profile.png'), fullPage: true })
  await page.getByText('返回搜索结果').click()
  await expect(input).toHaveValue('车长')
  await input.fill('12345')
  await input.press('Enter')
  await expect(page.locator('.result')).toContainText('车长Alpha')
  await input.fill('不存在')
  await input.press('Enter')
  await expect(page.getByText(/未找到可见账号/)).toBeVisible()
  await page.goto('/players/12345')
  await expect(page.locator('.directory article')).toContainText('车长Alpha')
  await page.goto('/players/54321')
  await expect(page.getByText(/账号不存在或当前不可见/)).toBeVisible()
  await expect(page.locator('.directory article')).toHaveCount(0)
  await page.goto('/offline.html')
  await expect(page.getByRole('link',{name:'搜索账号'})).toHaveCount(0)
})
