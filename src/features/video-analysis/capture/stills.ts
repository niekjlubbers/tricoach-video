import type { AnalysisInput, KeyFrame } from '../domain/types'
import { createSeeker } from './frames'

// Decode in a separate element so collecting thumbnails never moves the playhead.
export async function stills(url: string, input: AnalysisInput, keys: KeyFrame[], signal: AbortSignal) {
  const player = document.createElement('video')
  player.muted = true
  player.playsInline = true
  player.preload = 'auto'
  const seek = createSeeker()
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 400 / Math.max(input.width, input.height))
  canvas.width = Math.round(input.width * scale)
  canvas.height = Math.round(input.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return []
  const images = []
  const chosen = [...new Map(keys.map(key => [key.index, key])).values()]
    .sort((a, b) => Number(input.frames[b.index].points.some(p => p?.manual)) -
      Number(input.frames[a.index].points.some(p => p?.manual)))
  try {
    player.src = url
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(reject, 8000)
      const stop = () => { clearTimeout(timer); reject() }
      player.onerror = stop
      signal.addEventListener('abort', stop, { once: true })
      player.onloadeddata = () => {
        clearTimeout(timer)
        signal.removeEventListener('abort', stop)
        resolve()
      }
    })
    for (const { index, label } of chosen.slice(0, 5)) {
      await seek(player, input.frames[index].time, signal)
      ctx.drawImage(player, 0, 0, canvas.width, canvas.height)
      images.push({ index, label, jpeg: canvas.toDataURL('image/jpeg', 0.72) })
    }
    return images
  } finally {
    player.onerror = player.onloadeddata = null
    player.removeAttribute('src')
    player.load()
  }
}
