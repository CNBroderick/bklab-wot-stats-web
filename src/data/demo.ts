import type { Entry } from './import'
export function example() {
  const files: Entry[] = []
  const account_id = '100000'
  function add(path: string, data: unknown) {
    files.push({
      path,
      file: new File([typeof data === 'string' ? data : JSON.stringify(data)], path.split('/').pop()!),
    })
  }
  const names = ['山猫', '猎隼', '磐石', '灰狼', '雨燕']
  add('dossier_full.json', {
    accountId: account_id,
    playerName: '演示车长',
    payload: {
      vehiclesMeta: Object.fromEntries(
        names.map((user_name, i) => [
          i + 1,
          {
            userName: user_name,
            level: [6, 8, 9, 10, 8][i],
            roleLabel: [
              'role_LT_scout',
              'role_MT_sniper',
              'role_HT_assault',
              'role_HT_assault',
              'role_MT_support',
            ][i],
            isPremium: i !== 0,
            isSpecial: i === 3,
          },
        ]),
      ),
    },
  })
  add('dossier_latest.json', {
    accountId: account_id,
    payload: { wins: 732, totalBattles: 1350, globalRating: 6238, damageDealt: 2349000 },
  })
  const rows = []
  const pr = (i: number) => 6238 + Math.round((i - 119) * 0.3 + Math.sin((i - 119) / 5) * 6)
  const wtr = (i: number) => 6900 + Math.round((i - 119) * 0.6 + Math.sin((i - 119) / 3) * 10)
  for (let i = 0; i < 120; i++) {
    const id = String(9007199254741000n + BigInt(i))
    const time = Date.UTC(2026, 10, 1 + Math.floor(i / 5), 10, (i % 5) * 10)
    const damage = Math.floor(1700 + Math.sin(i * 0.19) * 500 + Math.cos(i * 17) * 910)
    rows.push(
      JSON.stringify({
        accountId: account_id,
        arenaUniqueID: id,
        result: i % 23 === 0 ? 'draw' : (i * 7) % 11 < 6 ? 'win' : 'loss',
        battleTime: time,
        ratingScope: 'single',
        ratingCapturedAt: new Date(time + 300000).toISOString(),
        globalRating: pr(i),
        globalRatingDelta: pr(i) - pr(i - 1),
        wtr: wtr(i),
        wtrDelta: wtr(i) - wtr(i - 1),
        typeCompDescr: (i % 5) + 1,
        bonusType: i % 4 ? 1 : 7,
        arenaTypeID: [1, 2, 3, 4, 5, 6, 7, 8, 9][i % 9],
        damageDealt: damage,
        damageAssisted: (i * 31) % 900,
        damageBlockedByArmor: (i * 176) % 2000,
        kills: i % 4,
        xp: Math.floor(damage * 0.41),
        credits: damage * 14 + 25000,
        creditsExpense: 43200,
        netCredits: damage * 14 - 18200,
        survived: i % 3 === 0,
      }),
    )
    const players: Record<string, unknown> = {},
      vehicles: Record<string, unknown> = {}
    for (let j = 0; j < 30; j++) {
      const key = String(100000 + j)
      players[key] = { name: j ? '模拟玩家 ' + j : '演示车长', team: j < 15 ? 1 : 2 }
      vehicles[j] = [
        {
          accountDBID: key,
          typeCompDescr: ((i + j) % 5) + 1,
          damageDealt: j ? (i * 731 + j * 569) % 3600 : damage,
          kills: (i + j) % 4,
          xp: j ? (j * 367) % 1200 : Math.floor(damage * 0.41),
        },
      ]
    }
    add('raw/' + id + '.json', { players, vehicles })
  }
  add('battles/2026-11.jsonl', rows.join('\n'))
  return files
}
