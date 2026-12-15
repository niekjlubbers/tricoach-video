import type { PoseLandmarker as Landmarker } from '@mediapipe/tasks-vision'
import type { Pose } from '../domain/types'

export type AssetPaths = { wasmPath: string; modelPath: string }
export type Rotation = 0 | 90 | 270
type Mode = 'IMAGE' | 'VIDEO'

export interface PoseEstimator {
  /** Independent trials; previous detections must not steer the next orientation. */
  probe(video: HTMLVideoElement, rotationDegrees: Rotation): Promise<Pose>
  detect(video: HTMLVideoElement, rotationDegrees: Rotation): Promise<Pose>
  close(): void
}

function local(path: string) {
  const url = new URL(path, document.baseURI)
  if (url.origin !== location.origin || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Het posemodel en de WASM-bestanden moeten van deze website komen.')
  }
  return url.href
}

export async function createEstimator(paths: AssetPaths, signal?: AbortSignal): Promise<PoseEstimator> {
  const wasm = local(paths.wasmPath).replace(/\/+$/, '')
  const model = await fetch(local(paths.modelPath), { mode: 'same-origin', redirect: 'error', signal })
  // A single-page app server may answer a missing model request with index.html.
  if (!model.ok || model.headers.get('Content-Type')?.includes('text/html')) {
    throw new Error('Het lokale posemodel ontbreekt. Voer npm run assets uit.')
  }
  const modelAssetBuffer = new Uint8Array(await model.arrayBuffer())
  signal?.throwIfAborted()
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision')
  const files = await FilesetResolver.forVisionTasks(wasm)

  let gpu = true
  let mode: Mode = 'VIDEO'
  let closed = false
  let timestamp = -1

  function open() {
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer, delegate: gpu ? 'GPU' : 'CPU' },
      canvas: gpu ? document.createElement('canvas') : undefined,
      runningMode: mode,
      outputSegmentationMasks: false,
      numPoses: 1,
    })
  }

  let task: Landmarker | undefined = await open().catch(() => {
    gpu = false
    return open()
  })

  function release() {
    const current = task
    task = undefined
    current?.close()
  }

  async function run(video: HTMLVideoElement, rotationDegrees: Rotation, nextMode: Mode): Promise<Pose> {
    if (!task || closed) throw new DOMException('Analyse gestopt.', 'AbortError')
    try {
      if (mode !== nextMode) {
        await task.setOptions({ runningMode: nextMode })
        if (closed) throw new DOMException('Analyse gestopt.', 'AbortError')
        mode = nextMode
      }
      // Never use wall time: seek latency must not change the tracking filter.
      if (mode === 'VIDEO') timestamp = Math.max(timestamp + 1, Math.round(video.currentTime * 1000))
      const result = mode === 'IMAGE'
        ? task.detect(video, { rotationDegrees })
        : task.detectForVideo(video, timestamp, { rotationDegrees })
      try {
        return (result.landmarks[0] ?? []).map(({ x, y, visibility }) => ({ x, y, visibility }))
      } finally {
        result.close()
      }
    } catch (error) {
      if (!gpu || closed) throw error
      // Some WebGL implementations fail only when running the first frame.
      gpu = false
      release()
      mode = nextMode
      task = await open()
      if (closed) release()
      return run(video, rotationDegrees, nextMode)
    }
  }

  return {
    probe: (video, rotation) => run(video, rotation, 'IMAGE'),
    detect: (video, rotation) => run(video, rotation, 'VIDEO'),
    close() {
      closed = true
      release()
    },
  }
}
