import { classify, type Entry } from './import'
export async function dropped(transfer: DataTransfer, active: () => boolean) {
  const result: Entry[] = []
  async function visit(entry: FileSystemEntry) {
    if (!active()) return
    if (entry.isFile) {
      if (classify(entry.name)) {
        const file = await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject),
        )
        result.push({ file, path: entry.fullPath.slice(1) })
      }
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader()
      while (active()) {
        const items = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject),
        )
        if (!items.length) break
        for (const child of items) await visit(child)
      }
    }
  }
  const roots = Array.from(transfer.items, (i) => i.webkitGetAsEntry?.()).filter(Boolean)
  if (!roots.length) return selected(transfer.files)
  for (const root of roots) await visit(root!)
  return result
}
export function selected(files: FileList) {
  return Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name })).filter((entry) =>
    classify(entry.path),
  )
}
