import { bestSide, visible } from '../domain/geometry'
import type { Pose, Side, Sport } from '../domain/types'
import { createEstimator, type AssetPaths, type Rotation } from './estimator'

export async function preview(video: HTMLVideoElement, paths: AssetPaths, sport: Sport,
  signal: AbortSignal, update: (points: Pose, side: Side) => void) {
  const estimator = await createEstimator(paths, signal)
  try {
    let rotation: Rotation = 0
    let last = -1
    let nextProbe = 0
    let tracking = false
    while (!signal.aborted) {
      await new Promise<void>(resolve => setTimeout(resolve, 65))
      if (signal.aborted || video.readyState < 2 || video.currentTime === last) continue
      last = video.currentTime
      if (sport === 'swim' && !tracking && last >= nextProbe) {
        let best = -1
        for (const candidate of [0, 90, 270] as const) {
          if (signal.aborted) return
          const trial = await estimator.probe(video, candidate)
          const score = trial.filter(visible).reduce((sum, p) => sum + p.visibility, 0)
          if (score > best) {
            best = score
            rotation = candidate
          }
        }
        nextProbe = last + 3
      }
      if (signal.aborted) return
      const points = await estimator.detect(video, rotation)
      tracking = points.filter(visible).length >= 8
      if (!signal.aborted) update(points, bestSide([{ points, time: last }]))
    }
  } finally {
    estimator.close()
  }
}
