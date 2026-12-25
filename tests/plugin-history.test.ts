import { test, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import release from '../src/data/plugin-release.json'
import entries from '../src/data/plugin-history.json'

test('更新日志与清单保持一致，模拟升级和重复构建不覆盖历史记录', () => {
  expect(entries[0]).toMatchObject({ version: release.version, client: release.wotVersion })
  expect(new Set(entries.map((row) => row.version)).size).toBe(entries.length)
  const dir = mkdtempSync(join(tmpdir(), 'wot-history-'))
  try {
    mkdirSync(join(dir, 'scripts'))
    mkdirSync(join(dir, 'src/data'), { recursive: true })
    const script = 'scripts/sync-plugin-history.mjs'
    copyFileSync(script, join(dir, script))
    const file = join(dir, 'src/data/plugin-history.json')
    writeFileSync(file, JSON.stringify(entries))
    const next = JSON.stringify(release).replaceAll(release.version, '999.0.0')
    writeFileSync(join(dir, 'src/data/plugin-release.json'), next)
    const run = () =>
      execFileSync(process.execPath, [script], {
        cwd: dir,
        env: { ...process.env, BKWS_PLUGIN_NOTES: '更新标题\n修复一\n改进二' },
        stdio: 'pipe',
      })
    run()
    const first = readFileSync(file, 'utf8')
    const [row, ...previous] = JSON.parse(first)
    expect(previous).toEqual(entries)
    expect(row).toMatchObject({
      version: '999.0.0',
      title: '更新标题',
      changes: ['修复一', '改进二'],
      wbp: true,
    })
    run()
    expect(readFileSync(file, 'utf8')).toBe(first)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
