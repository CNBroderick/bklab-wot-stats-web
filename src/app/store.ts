import StatsWorker from '../workers/stats?worker&inline'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { Account } from '../workers/stats'
import type { Entry, Detail, Marks } from '../data/import'
import type { Report } from '../domain/battle'
import { dropped, selected } from '../data/drop'
import { example } from '../data/demo'

export const use_stats = defineStore('stats', () => {
  const route = useRoute(),
    router = useRouter()
  const accounts = ref<Account[]>([]),
    cloud_id = ref(''),
    key = ref(''),
    report = shallowRef<Report>(),
    detail = shallowRef<Detail>()
  const account = computed(() => accounts.value.find((a) => a.key === key.value))
  const info = ref<{ errors: string[]; duplicates: number; bad: number }>()
  const busy = ref(false),
    error = ref(''),
    progress = ref(''),
    demo = ref(false)
  let worker: Worker | undefined,
    pending: Worker | undefined,
    session = 0,
    seq = 0
  const marks = shallowRef<Marks>()
  const scanning = ref(false)
  watch(
    account,
    () => {
      marks.value = undefined
      scanning.value = false
    },
    { flush: 'sync' },
  )
  function scan_marks() {
    if (!worker || cloud_id.value || scanning.value) return
    scanning.value = true
    worker.postMessage({ key: key.value, marks: true })
  }
  function cancel() {
    session++
    pending?.terminate()
    pending = undefined
    busy.value = false
  }
  function clear() {
    cancel()
    cloud_id.value = ''
    worker?.terminate()
    worker = undefined
    accounts.value = []
    key.value = ''
    report.value = undefined
    detail.value = undefined
    info.value = undefined
    demo.value = false
    error.value = ''
    router.replace('/import')
  }
  function refresh() {
    if (!worker || !account.value) return
    detail.value = undefined
    worker.postMessage({
      key: key.value,
      filters: { ...route.query },
      id: route.params.id,
      seq: ++seq,
    })
  }
  watch(() => route.fullPath, refresh)
  function switch_to(id: string) {
    key.value = id
    report.value = undefined
    detail.value = undefined
    if (route.fullPath === '/overview') refresh()
    else router.replace('/overview')
  }
  async function load(source: 'demo' | FileList | DataTransfer | Entry[], owner = '') {
    cancel()
    const token = session
    busy.value = true
    error.value = ''
    progress.value = '正在整理文件…'
    function fail(message: string) {
      if (token === session) {
        cancel()
        error.value = message
      }
    }
    try {
      const entries: Entry[] = Array.isArray(source)
        ? source
        : source === 'demo'
          ? example()
          : source instanceof FileList
            ? selected(source)
            : await dropped(source, () => session === token)
      if (token !== session) return
      if (!entries.length) return fail('未找到可识别的战绩文件，请选择账号目录。')
      progress.value = '正在读取 ' + entries.length + ' 个文件…'
      const next = new StatsWorker()
      pending = next
      next.onerror = () => fail('解析线程启动失败，请重试')
      next.onmessage = ({ data }) => {
        if (next !== worker && next !== pending) return
        if (data.marks) {
          if (data.key === key.value) {
            marks.value = data.marks
            scanning.value = false
          }
          return
        }
        if (data.progress) {
          progress.value = '已扫描 ' + data.progress + ' / ' + entries.length
          return
        }
        if (data.accounts) {
          if (owner && (data.accounts.length !== 1 || data.accounts[0].key !== 'CN/' + owner))
            return fail('云端文件与所选账号不符')
          cloud_id.value = owner
          worker?.terminate()
          worker = next
          pending = undefined
          busy.value = false
          accounts.value = data.accounts
          info.value = data.info
          demo.value = source === 'demo'
          if (owner && !['/import', '/', '/login'].includes(route.path)) {
            key.value = accounts.value[0].key
            report.value = undefined
            detail.value = undefined
            refresh()
          } else switch_to(accounts.value[0].key)
        } else if (data.seq === seq) {
          if (data.error) {
            error.value = data.error
            return
          }
          report.value = data.report
          detail.value = data.detail
        } else if (data.error && data.seq === undefined) fail(data.error)
      }
      next.postMessage({ entries })
    } catch {
      fail('目录读取失败，请重新选择文件。')
    }
  }
  return {
    cloud_id,
    marks,
    scanning,
    scan_marks,
    attach_raw(file: File, id: string) {
      if (!cloud_id.value || route.params.id !== id) return
      worker?.postMessage({
        key: key.value,
        id,
        raw: file,
        filters: { ...route.query },
        seq: ++seq,
      })
    },
    accounts,
    account,
    report,
    detail,
    info,
    busy,
    error,
    progress,
    demo,
    load,
    cancel,
    clear,
    switch_to,
  }
})
