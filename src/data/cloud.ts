import { lines, type Entry } from './import'
export const online = location.protocol !== 'file:' && !document.querySelector('meta[name="offline"]')
let jump = ''
export function take_ticket() {
  if (!location.hash.startsWith('#ticket=')) return
  if (online) jump = location.hash.slice(8)
  history.replaceState(null, '', location.pathname + location.search)
}
type Device = {
  private_key: CryptoKey
  deviceId: string
  publicKey: JsonWebKey
}
type Session = { accessToken: string; sessionId: string }
export type Profile = {
  accountId: string | null
  ownedAccountIds: string[]
  loginSource: string
  profile?: { maskedEmail: string }
}
let auth: Session | undefined
let database: Promise<IDBDatabase> | undefined
function storage() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('bkws-web-v1', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('device')
      req.result.createObjectStore('months')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(Error('需要允许本网站使用浏览器本地存储'))
  }))
}
async function record<T>(store: string, key: string, value?: unknown) {
  const db = await storage()
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(store, value === undefined ? 'readonly' : 'readwrite')
    const table = tx.objectStore(store)
    const op = value === undefined ? table.get(key) : value === null ? table.clear() : table.put(value, key)
    tx.oncomplete = () => resolve(value === undefined ? op.result : undefined)
    tx.onabort = () => reject(Error('本地存储不可用'))
  })
}
export async function clear_cache() {
  await record('months', '', null)
}
async function exclusive<T>(name: string, fn: () => Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request('bkws-' + name, fn) : fn()
}
function device() {
  return exclusive('device', async () => {
    const saved = await record<Device>('device', 'current')
    if (saved) return saved
    const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
      'sign',
      'verify',
    ])
    const created = {
      deviceId: crypto.randomUUID(),
      publicKey: await crypto.subtle.exportKey('jwk', keys.publicKey),
      private_key: keys.privateKey,
    }
    await record('device', 'current', created)
    return created
  })
}
async function anonymous_device(): Promise<Device> {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, [
    'sign',
    'verify',
  ])
  return {
    deviceId: crypto.randomUUID(),
    publicKey: await crypto.subtle.exportKey('jwk', keys.publicKey),
    private_key: keys.privateKey,
  }
}
export function feedback_write<T>(action: 'submit' | 'like' | 'comment' | 'subscription', payload: object) {
  return request<T>('/v1/feedback/' + action, payload, '', true)
}
class Failure extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}
async function request<T>(
  path: string,
  payload?: object,
  bearer = '',
  proof = false,
  signal?: AbortSignal,
): Promise<T> {
  if (!online || !crypto.subtle) throw Error('请通过 HTTPS 打开在线版')
  const anonymous = path.startsWith('/v1/feedback/')
  const { private_key, ...identity } = anonymous ? await anonymous_device() : await device()
  const method = path === '/v1/auth/me' ? 'GET' : 'POST'
  const body = proof ? JSON.stringify({ ...payload, device: identity }) : JSON.stringify(payload)
  const encode = (s: string) => new TextEncoder().encode(s)
  const digest = await crypto.subtle.digest('SHA-256', encode(body ?? ''))
  const hash = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
  const timestamp = String(Date.now()),
    nonce = crypto.randomUUID()
  const canonical = [method, path, timestamp, nonce, hash].join('\n')
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, private_key, encode(canonical))
  const signature = btoa(String.fromCharCode(...new Uint8Array(sig)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  const res = await fetch('https://wot-api.ly.run' + path, {
    method,
    body,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20000)]) : AbortSignal.timeout(20000),
    credentials: anonymous ? 'omit' : 'include',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      'X-Bkws-Device': identity.deviceId,
      'X-Bkws-Timestamp': timestamp,
      'X-Bkws-Nonce': nonce,
      'X-Bkws-Signature': signature,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
    },
  })
  const result = await res.json()
  if (!res.ok) throw new Failure(res.status, result.error?.code, result.error?.message || '云端服务暂不可用')
  return result
}
let refreshing: Promise<void> | undefined
async function refresh() {
  return (refreshing ??= exclusive('session', async () => {
    const next = await request<Session>('/v1/auth/refresh')
    if (auth && auth.sessionId !== next.sessionId)
      throw new Failure(401, 'CHANGED', '登录账号已切换，请刷新页面')
    auth = next
  }).finally(() => {
    refreshing = undefined
  }))
}
async function call<T>(path: string, body?: object, signal?: AbortSignal) {
  if (!auth) throw Error('请先登录')
  const token = auth.accessToken
  try {
    return await request<T>(path, body, token, false, signal)
  } catch (e) {
    if (!(e instanceof Failure) || e.code !== 'TOKEN_EXPIRED') throw e
    if (auth?.accessToken === token) await refresh()
    if (!auth) throw Error('请重新登录')
    return request<T>(path, body, auth.accessToken, false, signal)
  }
}
export function forget() {
  auth = undefined
}
export function expired(e: unknown) {
  return e instanceof Failure && e.status === 401
}
export function me() {
  return call<Profile>('/v1/auth/me')
}
export async function start() {
  const ticket = jump
  jump = ''
  if (ticket) {
    if (!/^wtk_[\w-]{32}$/.test(ticket)) throw Error('插件票据无效，请从游戏内重新打开')
    auth = await exclusive('session', () => request<Session>('/v1/auth/ticket/redeem', { ticket }, '', true))
  } else {
    if (!(await record<Device>('device', 'current'))) return
    try {
      await refresh()
    } catch (e) {
      if (e instanceof Failure && e.code === 'NO_REFRESH_COOKIE') return
      throw e
    }
  }
  return me()
}
export async function email_code(email: string, bind: boolean) {
  await request('/v1/auth/email/send', { email, purpose: bind ? 'bind' : 'login' }, '', true)
}
export async function email_access(email: string, code: string, totp: string, bind: boolean) {
  if (bind)
    return call<{ maskedEmail: string }>('/v1/auth/bind', {
      email,
      otpCode: code,
    })
  auth = await exclusive('session', () =>
    request<Session>('/v1/auth/login', { email, otpCode: code, totpCode: totp }, '', true),
  )
  return me()
}
export async function logout() {
  await call('/v1/auth/logout')
  forget()
}
type ObjectInfo = { url: string; etag: string; size: number; key: string }
export async function download(
  id: string,
  kind: 'index' | 'bundle' | 'dossier' | 'dossier_full' | 'raw',
  signal: AbortSignal,
  part = '',
): Promise<Entry | undefined> {
  const name =
    kind === 'bundle'
      ? part + '.jsonl.gz'
      : kind === 'raw'
        ? part + '.json.gz'
        : kind === 'index'
          ? 'index.json'
          : kind === 'dossier'
            ? 'dossier_latest.json.gz'
            : 'dossier_full.json.gz'
  const key =
    kind === 'bundle'
      ? 'bundle/' + name
      : kind === 'raw'
        ? 'raw/' + name
        : kind === 'index'
          ? name
          : 'dossier/' + (kind === 'dossier' ? 'latest' : 'full') + '.json.gz'
  let info: ObjectInfo
  try {
    info = await call<ObjectInfo>(
      '/v1/presign',
      {
        accountId: id,
        kind,
        ...(kind === 'bundle' ? { month: part } : kind === 'raw' ? { arenaUniqueID: part } : {}),
      },
      signal,
    )
  } catch (e) {
    if (e instanceof Failure && e.status === 404 && e.code === 'NOT_FOUND') return
    throw e
  }
  const url = new URL(info.url)
  if (
    info.key !== 'accounts/' + id + '/' + key ||
    url.pathname !== '/' + info.key ||
    !/^https:\/\/bklab-wot-stats-data\.oss-[a-z0-9-]+\.aliyuncs\.com$/.test(url.origin)
  )
    throw Error('云端文件地址异常')
  if (info.size > 64 * 1024 * 1024) throw Error('云端文件超过大小限制')
  const cache_key = 'CN/' + id + '/' + part
  const cache = kind === 'bundle' && !!info.etag
  if (cache) {
    const saved = await record<{ etag: string; file: File }>('months', cache_key).catch(() => undefined)
    if (saved?.etag === info.etag) return { path: name, file: saved.file }
  }
  const res = await fetch(url, {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
  })
  if (!res.ok) throw Error('战绩文件读取失败，请刷新云端数据')
  const file = new File([await res.blob()], name)
  signal.throwIfAborted()
  if (cache && file.size === info.size)
    await record('months', cache_key, { etag: info.etag, file }).catch(() => {})
  return { path: name, file }
}
export async function list_months(id: string, signal: AbortSignal) {
  const index = await download(id, 'index', signal)
  if (!index) return []
  const chunks = []
  for await (const line of lines(index.file, 2 * 1024 * 1024)) chunks.push(line)
  const doc = JSON.parse(chunks.join('\n'))
  if (String(doc.accountId) !== id) throw Error('云端索引账号不一致')
  return Object.keys(doc.months ?? {})
    .filter((v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v))
    .sort()
    .reverse()
}

export async function lookup_players<T>(
  params: Record<string, string>,
  signed_in: boolean,
  signal: AbortSignal,
) {
  if (signed_in) return call<T>('/v1/players', params, signal)
  const response = await fetch('https://wot-api.ly.run/v1/players?' + new URLSearchParams(params), {
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) {
    const result = await response.json()
    throw new Failure(response.status, result.error?.code, result.error?.message || '查询暂不可用')
  }
  return response.json() as Promise<T>
}
