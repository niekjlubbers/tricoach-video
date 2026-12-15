import { bestSide, visible } from '../domain/geometry'
import { suggestPhases } from '../domain/swim'
import type { AnalysisInput, Settings } from '../domain/types'
import { createEstimator, type AssetPaths } from '../pose/estimator'
import { sampleTimes, createSeeker } from './frames'

export type Clip = { start: number; end: number; speed: number }
type Rotation = 0 | 90 | 270

export function emptyInput(video: HTMLVideoElement, settings: Settings, clip: Clip): AnalysisInput {
  return {
    settings, width: video.videoWidth, height: video.videoHeight,
    frames: sampleTimes(clip.start, clip.end).map(time => ({ time, points: [] })),
    speed: clip.speed, side: 'left', horizon: 0, phases: {},
  }
}

export async function scan(video: HTMLVideoElement, settings: Settings, clip: Clip, paths: AssetPaths,
  signal: AbortSignal, progress: (fraction: number) => void): Promise<AnalysisInput> {
  video.pause()
  const seek = createSeeker()
  const input = emptyInput(video, settings, clip)
  const { frames } = input
  if (!frames.length) throw new Error('Kies een langer fragment.')
  const probes = settings.sport === 'swim' ? Math.min(5, frames.length) : 0
  let done = 0
  const total = frames.length + probes * 3

  signal.throwIfAborted()
  const estimator = await createEstimator(paths, signal)
  try {
    let rotation: Rotation = 0
    if (probes) {
      // Independent stills prevent tracking state from favouring a prior orientation.
      let best = -1
      for (const candidate of [0, 90, 270] as const) {
        let score = 0
        for (let i = 0; i < probes; i++) {
          const frame = frames[Math.floor((i + 0.5) * frames.length / probes)]
          await seek(video, frame.time, signal)
          signal.throwIfAborted()
          const pose = await estimator.probe(video, candidate)
          score += pose.filter(visible).reduce((sum, p) => sum + p.visibility, 0)
          progress(++done / total)
        }
        if (score > best) {
          best = score
          rotation = candidate
        }
      }
    }
    for (const frame of frames) {
      await seek(video, frame.time, signal)
      signal.throwIfAborted()
      frame.points = await estimator.detect(video, rotation)
      progress(++done / total)
    }
  } finally {
    estimator.close()
  }
  input.side = bestSide(frames)
  if (settings.sport === 'swim') input.phases = suggestPhases(input)
  return input
}
