import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const file = new URL('../src/data/plugin-history.json', import.meta.url)
const rows = JSON.parse(readFileSync(file, 'utf8'))
const release = JSON.parse(readFileSync(new URL('../src/data/plugin-release.json', import.meta.url), 'utf8'))
const { version, wotVersion: client, wbp } = release
const base = 'https://wot-cdn.ly.run/plugin/releases/bklab.wot.stats_' + version
if (
  !/^\d+\.\d+\.\d+$/.test(version) ||
  !/^\d+(\.\d+){3}$/.test(client) ||
  release.downloadUrl !== base + '.wotmod' ||
  wbp?.downloadUrl !== base + '_' + client + '.wbp'
)
  throw Error('插件下载清单与版本不一致')
if (rows[0].version === version) {
  if (rows[0].client !== client || !rows[0].wbp) throw Error('更新日志与插件清单不一致')
} else {
  if (
    rows.some((row) => row.version === version) ||
    version.localeCompare(rows[0].version, 'en', { numeric: true }) <= 0
  )
    throw Error('插件版本回退，请检查发布清单')
  const areas = {
    config: '账号配置',
    exporter: '战绩导出与上报',
    history: '历史补传',
    markdown_gen: '战绩简报',
    ratings: '评级统计',
    replay_parser: '录像读取',
    sanitize: '数据脱敏',
    settings_server: '插件设置',
    settlements: '战斗结算',
    signer: '请求签名',
    updates: '新版检测',
    cn_time: '时间显示',
    mod_bklab_wot_stats: '游戏内交互',
    build_wotmod: '安装包构建',
  }
  // release.ps1 在提交插件版本之前同步清单。只使用预定义模块名称，避免公开本地路径和未审核的提交信息。
  let touched = []
  try {
    const paths = execFileSync(
      'git',
      [
        '-C',
        '../bklab-wot-stats-plugin',
        'diff',
        '--name-only',
        'v' + rows[0].version,
        '--',
        'src',
        'scripts',
      ],
      { encoding: 'utf8' },
    )
    touched = Object.entries(areas)
      .filter(([name]) => paths.split('\n').some((path) => path.endsWith('/' + name + '.py')))
      .map(([, label]) => label)
  } catch {
    console.warn('未找到相邻插件仓库，使用发布清单')
  }
  const notes = (process.env.BKWS_PLUGIN_NOTES || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const date = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  rows.unshift({
    version,
    date,
    client,
    wbp: true,
    title: notes[0] || (touched[0] || '国服适配') + '更新',
    changes:
      notes.length > 1
        ? notes.slice(1)
        : [
            touched.length
              ? '本次更新涉及' + touched.join('、') + '。'
              : '提供适配国服 ' + client + ' 的手动安装包和偶游盒子增强包。',
          ],
  })
  writeFileSync(file, JSON.stringify(rows, null, 2) + '\n')
}
