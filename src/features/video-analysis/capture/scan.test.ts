import { beforeEach, expect, it, vi } from 'vitest'
import { scan } from './scan'
import type { PoseEstimator } from '../pose/estimator'

const estimator = vi.hoisted(() => ({
  probe: vi.fn<PoseEstimator['probe']>(),
  detect: vi.fn<PoseEstimator['detect']>(),
  close: vi.fn(),
}))
vi.mock('../pose/estimator', () => ({ createEstimator: async () => estimator }))
vi.mock('./frames', async importOriginal => ({
  ...await importOriginal<typeof import('./frames')>(),
  createSeeker: () => async (video: HTMLVideoElement, time: number, signal: AbortSignal) => {
    signal.throwIfAborted()
    video.currentTime = time
  },
}))

const video = { videoWidth: 480, videoHeight: 640, pause: vi.fn() } as unknown as HTMLVideoElement
const settings = { sport: 'swim', intense: false, comfort: false } as const
const clip = { start: 5, end: 6, speed: 4 }
const paths = { modelPath: 'model', wasmPath: 'wasm' }
beforeEach(() => {
  vi.clearAllMocks()
  estimator.probe.mockImplementation(async (_, rotation) =>
    [{ x: 0.1, y: 0.2, visibility: rotation === 270 ? 0.91 : 0.57 }])
  estimator.detect.mockResolvedValue([])
})

it('tests identical stills in all orientations before a full fixed-step pass', async () => {
  const progress = vi.fn()
  const result = await scan(video, settings, clip, paths, new AbortController().signal, progress)
  expect(estimator.probe.mock.calls.map(call => call[1])).toEqual([0, 90, 270].flatMap(r => Array(5).fill(r)))
  expect(estimator.detect).toHaveBeenCalledTimes(30)
  expect(estimator.detect.mock.calls.every(call => call[1] === 270)).toBe(true)
  expect(result.frames.at(-1)?.time).toBeCloseTo(5 + 29 / 30)
  expect(result.width).toBe(480)
  expect(progress).toHaveBeenLastCalledWith(1)
  expect(estimator.close).toHaveBeenCalledOnce()
})

it('cancels a bike pass without any rotation probes and closes the estimator', async () => {
  const controller = new AbortController()
  await expect(scan(video, { ...settings, sport: 'bike' }, clip, paths, controller.signal,
    () => controller.abort())).rejects.toMatchObject({ name: 'AbortError' })
  expect(estimator.detect).toHaveBeenCalledOnce()
  expect(estimator.probe).not.toHaveBeenCalled()
  expect(estimator.close).toHaveBeenCalledOnce()
})
