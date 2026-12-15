import type { AnalysisInput, Frame, Phases, Report, Settings, Side } from '../domain/types'

export type HistoryEntry = {
  id: string
  date: number
  settings: Settings
  report: Report
  horizon: number
  side: Side
  phases: Phases
  speed: number
  corrections: Frame[]
  images: { index: number; label: string; jpeg: string }[]
}

export interface HistoryStore {
  list(): Promise<HistoryEntry[]>
  put(entry: HistoryEntry): Promise<void>
  remove(id: string): Promise<void>
}

export function historyEntry(id: string, date: number, input: AnalysisInput, report: Report,
  images: HistoryEntry['images']): HistoryEntry {
  const { settings, horizon, side, phases, speed } = input
  const corrections: Frame[] = []
  for (const { time, points } of input.frames) {
    if (!points.some(point => point?.manual)) continue
    // Keep the MediaPipe index of each edited joint and its absolute video time.
    corrections.push({ time, points: points.map(point => point?.manual ? point : undefined) })
  }
  return {
    id, date, settings, report, horizon, side, phases, speed, corrections,
    images: images.filter(image => image.jpeg.startsWith('data:image/jpeg;base64,')).slice(0, 5),
  }
}

const storeName = 'analyses'

function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('tricoach-video', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(storeName, { keyPath: 'id' })
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction(storeName, mode)
        const request = operation(tx.objectStore(storeName))
        // Quota failures can abort the transaction even after a successful request.
        tx.oncomplete = () => resolve(request.result)
        tx.onabort = () => reject(tx.error ?? request.error)
      } catch (error) {
        reject(error)
      } finally {
        db.close() // Existing transactions can finish before the connection closes.
      }
    }
  })
}

export class IndexedHistoryStore implements HistoryStore {
  async list(): Promise<HistoryEntry[]> {
    const entries = await transact<HistoryEntry[]>('readonly', store => store.getAll())
    return entries.sort((a, b) => b.date - a.date)
  }

  async put(entry: HistoryEntry) {
    await transact('readwrite', store => store.put(entry))
  }

  async remove(id: string) {
    await transact('readwrite', store => store.delete(id))
  }
}
