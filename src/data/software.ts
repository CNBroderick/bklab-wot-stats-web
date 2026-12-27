import assistant from './plugin-release.json'
import consumables from './consumables-release.json'
import filter from './vehicle-filter-release.json'
import { version } from '../../package.json'

const web = { version, builtAt: import.meta.env.VITE_BUILD_TIME }

export const software = [
  { name: '战绩助手', path: '/changelog', release: assistant },
  { name: '坦克收益筛选', path: '/vehicle-filter-changelog', release: filter },
  { name: '给养管理器', path: '/consumables-changelog', release: consumables },
  { name: 'Web', path: '/web-changelog', release: web },
]

export const builds = [...software, { name: '离线版', path: '/web-changelog', release: web }]
