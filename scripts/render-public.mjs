import { readFileSync, writeFileSync } from 'node:fs'
import { software_schema } from '../src/data/software-schema.ts'
const read = (file) => readFileSync(file, 'utf8')
const filter_entries = JSON.parse(read('src/data/vehicle-filter-history.json'))
const analysis = JSON.parse(read('src/data/vehicle-filter-analysis.json'))
const vehicle_filter = JSON.parse(read('src/data/vehicle-filter-release.json'))
const release = JSON.parse(read('src/data/plugin-release.json'))
const web_entries = JSON.parse(read('src/data/web-history.json'))
const entries = JSON.parse(read('src/data/plugin-history.json'))
const guide = JSON.parse(read('src/data/local-files.json'))
const pages = JSON.parse(read('src/data/public-pages.json'))
const origin = 'https://wot.ly.run'
const shell = read('dist/index.html')
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const link = (url, label) => '<a href="' + escape(url) + '">' + escape(label) + '</a>'
const nav = Object.entries(pages)
  .map(([path, page]) => link(path, page.label))
  .join(' ')
const downloads = link(release.downloadUrl, '下载 WOTMOD') + link(release.wbp.downloadUrl, '下载 WBP 增强包')
if (filter_entries[0].version !== vehicle_filter.version || filter_entries[0].client !== vehicle_filter.wotVersion)
  throw Error('收益筛选更新日志与安装包不一致')
const consumables = JSON.parse(read('src/data/consumables-release.json'))
const supply_entries = JSON.parse(read('src/data/consumables-history.json'))
if (supply_entries[0].version !== consumables.version || supply_entries[0].client !== consumables.wotVersion)
  throw Error('给养管理器更新日志与安装包不一致')
const content = {
  '/consumables':
    '<h1>履迹给养管理器</h1><p>' + escape(pages['/consumables'].description) + '</p><p>v' +
    escape(consumables.version) + ' · 国服 ' + escape(consumables.wotVersion) + '</p>' +
    link(consumables.downloadUrl, '下载 WOTMOD') + link(consumables.wbp.downloadUrl, '下载 WBP 增强包') +
    '<p>退出游戏，移走旧包。WOTMOD 放入 mods/' + escape(consumables.wotVersion) +
    '/，或用偶游盒子安装 WBP，二选一。打开车库给养页，在自动补给右侧进入配置。开启自动购买会消耗银币。</p>' +
    link('/consumables-changelog', '给养管理器更新日志') + link(consumables.repoUrl, 'GitHub 源码'),
  '/consumables-changelog':
    '<h1>履迹给养管理器更新日志</h1>' + link('/consumables','返回给养管理器下载与安装说明') +
    supply_entries.map(({version,title,date,changes,client}) => {
      const base = 'https://wot-cdn.ly.run/plugin/consumables/bklab.wot.consumables.lab_' + version
      return '<h2>v' + escape(version) + ' · ' + escape(title) + '</h2><p>' + escape(date) + ' · 国服 ' +
        escape(client) + '</p><ul>' + changes.map(text => '<li>' + escape(text) + '</li>').join('') +
        '</ul>' + link(base + '.wotmod','WOTMOD') + link(base + '_' + client + '.wbp','WBP')
    }).join(''),
  '/vehicle-filter-changelog':
    '<h1>坦克收益筛选更新日志</h1>' + link('/vehicle-filter', '返回收益筛选与安装说明') +
    filter_entries.map(({ version, title, date, changes, client }) => {
      const base = 'https://wot-cdn.ly.run/plugin/vehicle-filter/bklab.wot.vehicle.filter_' + version
      return '<h2>v' + escape(version) + ' · ' + escape(title) + '</h2><p>' + escape(date) + ' · 国服 ' +
        escape(client) + '</p><ul>' + changes.map(text => '<li>' + escape(text) + '</li>').join('') +
        '</ul>' + link(base + '.wotmod', 'WOTMOD') + link(base + '_' + client + '.wbp', 'WBP')
    }).join(''),
  '/':
    '<h1>履迹 · 坦克世界国服战绩分析</h1><p>' +
    escape(pages['/'].description) +
    '</p><h2>如何导入战绩？</h2><p>安装履迹战绩助手，在车库通知中打开战绩目录。启用 JavaScript 后，把账号文件夹拖入本页进行本地分析，或使用离线版。</p>' +
    link('/plugin', '查看安装指南') +
    link('/offline.html', '下载离线版'),
  '/vehicle-filter':
    '<h1>坦克收益筛选</h1><p>' + escape(pages['/vehicle-filter'].description) +
    '</p><p>v' + escape(vehicle_filter.version) + ' · 国服 ' + escape(vehicle_filter.wotVersion) +
    '。退出游戏并移走旧版筛选插件，任选一种方式安装。将 WOTMOD 放入游戏 mods 对应版本目录，或使用偶游盒子打开 WBP。</p>' +
    link(vehicle_filter.downloadUrl, '下载 WOTMOD') + link(vehicle_filter.wbp.downloadUrl, '下载 WBP 增强包') +
    link(vehicle_filter.repoUrl, 'GitHub 源码') + link('/vehicle-filter-changelog', '坦克收益筛选更新日志') +
    '<p><b>和《坦克筛选管理器》怎么选？</b>' + escape(pages['/vehicle-filter'].comparison) + '</p>' +
    '<table><thead><tr><th>对比项</th><th>履迹收益筛选</th><th>坦克筛选管理器</th></tr></thead><tbody>' +
    analysis.rows.map(row => '<tr>' + row.map(cell => '<td>' + escape(cell) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table>' +
    '<details><summary>' + escape(analysis.title) + '</summary><p>' + escape(analysis.scope) + '</p>' +
    analysis.sections.map(({ title, paragraphs }) =>
      '<h3>' + escape(title) + '</h3>' + paragraphs.map((text) => '<p>' + escape(text) + '</p>').join('')
    ).join('') + '</details>',
  '/plugin':
    '<h1>履迹 · 战绩助手</h1><p>免费 · Windows · v' +
    escape(release.version) +
    ' · 坦克世界 360 国服 ' +
    escape(release.wotVersion) +
    '</p><p>自动保存每场战斗的结算和生涯档案。默认仅保存在本机，云端同步由你在游戏内开启。</p><h2>退出游戏后，任选一种方式安装</h2><p>手动安装时将 WOTMOD 放入游戏目录下的 mods/' +
    escape(release.wotVersion) +
    '/，无需解压，只保留一个版本。使用偶游坦克世界盒子时双击 WBP 安装，在工具的增强包管理中检查。</p>' +
    link('https://wot.ouj.com/hezi/index.html', '下载盒子') +
    downloads +
    '<h2>如何查看第一场战绩？</h2><p>从车库通知打开数据目录，把账号文件夹拖到履迹首页。默认目录为 %USERPROFILE%&#92;Documents&#92;坦克世界战绩。</p>' +
    link('/local-files', '查看本地战绩目录与文件说明') +
    '<h2>让 AI 找出你的高光战斗</h2><p>请先读 AGENTS.md，再扫描 battles 文件夹里所有月份的战绩。哪一场我打出的伤害最高？哪一场我净赚的银币最多？</p><p>还可按车辆和地图比较均伤、胜率和银币净收益。</p>',
  '/local-files':
    '<h1>本地战绩目录说明</h1><p>' +
    escape(guide.intro) +
    '</p><code>' +
    escape(guide.root) +
    '</code>' +
    guide.groups
      .map(
        (group) =>
          '<h2>' +
          escape(group.title) +
          '</h2>' +
          group.items
            .map(
              ([file, description]) => '<p><code>' + escape(file) + '</code> ' + escape(description) + '</p>',
            )
            .join(''),
      )
      .join('') +
    '<p>' +
    escape(guide.fields) +
    '</p><h2>四种战绩文件的数据结构</h2><p>' + escape(guide.reading) +
    '</p>' + guide.formats.map(({ title, file, intro, fields, example }) =>
      '<details><summary>' + escape(title) + ' · ' + escape(file) + '</summary><p>' + escape(intro) +
      '</p><dl>' + fields.map(([name, meaning]) =>
        '<dt>' + escape(name) + '</dt><dd>' + escape(meaning) + '</dd>').join('') +
      '</dl><pre>' + escape(JSON.stringify(example, null, file.endsWith('.jsonl') ? 0 : 2)) + '</pre></details>'
    ).join('') + '<h2>哪些文件不宜分享？</h2>' +
    '<p>' +
    escape(guide.privacy) +
    '</p>',
  '/web-changelog':
    '<h1>Web 更新日志</h1>' +
    web_entries.map(row =>
      '<article><h2>v' + escape(row.version) + ' · ' + escape(row.title) + '</h2><p>' +
      escape(row.date) + '</p>' + row.changes.map(c => '<p>' + escape(c) + '</p>').join('') +
      link('https://github.com/CNBroderick/bklab-wot-stats-web/releases/tag/v' + row.version, 'GitHub 发布记录') +
      '</article>'
    ).join(''),
  '/changelog':
    '<h1>插件更新日志</h1>' +
    entries
      .map((row) => {
        const base = 'https://wot-cdn.ly.run/plugin/releases/bklab.wot.stats_' + row.version
        return (
          '<article><h2>v' +
          escape(row.version) +
          ' · ' +
          escape(row.title) +
          '</h2><p>' +
          escape(row.date) +
          ' · 国服 ' +
          escape(row.client) +
          '</p>' +
          row.changes.map((c) => '<p>' + escape(c) + '</p>').join('') +
          link(base + '.wotmod', 'WOTMOD') +
          (row.wbp ? link(base + '_' + row.client + '.wbp', 'WBP') : '此版本未发布 WBP') +
          '</article>'
        )
      })
      .join(''),
  '/status': '<h1>平台状态</h1><p>' + escape(pages['/status'].description) + '</p>',
  '/marks': '<h1>一环、二环、三环标伤推测值</h1><p>' + escape(pages['/marks'].description) + '</p>',
  '/rankings':
    '<h1>单场战绩排行榜</h1><p>' + escape(pages['/rankings'].description) +
    '</p><p>按北京时间统计已归档战斗，每场单独排名。仅公开账号显示昵称，所有账号的车辆名称均展示。启用 JavaScript 后可选择日期和指标。</p>',
  '/feedback':
    '<h1>履迹建议广场</h1><p>' +
    escape(pages['/feedback'].description) +
    '</p><h2>如何提交建议？</h2><p>启用 JavaScript 后，点击「提建议」，选择分类并描述使用场景与希望改进的功能。标题和内容会公开展示，请勿填写联系方式、游戏账号或凭证。回复邮箱选填。</p>' +
    link('https://github.com/CNBroderick/bklab-wot-stats-feedback/issues', '公开反馈仓库'),
}
writeFileSync(
  'dist/app.html',
  shell.replace('<head>', '<head><meta data-seo name="robots" content="noindex, nofollow, noarchive">'),
)
for (const [path, { title, description }] of Object.entries(pages)) {
  if (!Object.hasOwn(content, path)) throw Error('Unknown public route')
  const url = origin + path
  const og = Object.entries({
    title,
    description,
    url,
    type: 'website',
    site_name: '履迹',
    locale: 'zh_CN',
  })
    .map(([key, value]) => '<meta data-seo property="og:' + key + '" content="' + escape(value) + '">')
    .join('\n')
  const schema =
    path === '/plugin'
      ? '<script data-seo type="application/ld+json">' +
        JSON.stringify(software_schema(release, description)).replaceAll('<', '\\u003c') +
        '</script>'
      : ''
  const head =
    '<title>' +
    escape(title) +
    '</title><meta data-seo name="description" content="' +
    escape(description) +
    '"><link data-seo rel="canonical" href="' +
    url +
    '">' +
    og +
    schema
  const html = shell
    .replace(/<title>.*?<\/title>/, () => head)
    .replace(
      '<div id="app"></div>',
      () => '<div id="app"><div class="prerender">' + nav + content[path] + '</div></div>',
    )
  writeFileSync('dist/' + (path === '/' ? 'index' : path.slice(1)) + '.html', html)
}
writeFileSync(
  'dist/robots.txt',
  'User-agent: *\nAllow: /\nDisallow: /_releases/\nSitemap: ' + origin + '/sitemap.xml\n',
)
// 正文修改日期由页面元数据维护，发布相关页面还需计入最新版本的日期。
const release_dates = {
  '/consumables': supply_entries[0].date,
  '/consumables-changelog': supply_entries[0].date,
  '/plugin': entries[0].date,
  '/changelog': entries[0].date,
  '/vehicle-filter': filter_entries[0].date,
  '/vehicle-filter-changelog': filter_entries[0].date,
  '/web-changelog': web_entries[0].date,
  '/status': [entries[0].date, supply_entries[0].date, filter_entries[0].date, web_entries[0].date].sort().at(-1),
}
function sitemap_entry([path, { lastmod }]) {
  const dates = [lastmod]
  if (Object.hasOwn(release_dates, path)) dates.push(release_dates[path])
  for (const date of dates) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date)
      throw Error('Invalid lastmod for ' + path)
  }
  return '<url><loc>' + origin + path + '</loc><lastmod>' + dates.sort().at(-1) + '</lastmod></url>'
}
writeFileSync(
  'dist/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    Object.entries(pages)
      .map(sitemap_entry)
      .join('\n') +
    '\n</urlset>\n',
)
