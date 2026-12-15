import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEstimator } from './estimator'

const open = vi.hoisted(() => vi.fn())
vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: async (path: string) => ({ path }) },
  PoseLandmarker: { createFromOptions: open },
}))

const paths = { modelPath: './model.task', wasmPath: './wasm/' }
const video = (currentTime: number) => ({ currentTime }) as HTMLVideoElement
function landmarker() {
  const result = { landmarks: [[{ x: 0.2, y: 0.3, z: 0.05, visibility: 0.7 }]], close: vi.fn() }
  return {
    detect: vi.fn(() => result),
    detectForVideo: vi.fn(() => result),
    setOptions: vi.fn(),
    close: vi.fn(),
    result,
  }
}

beforeEach(() => {
  vi.stubGlobal('document', { baseURI: 'https://host.test/app/', createElement: vi.fn() })
  vi.stubGlobal('location', { origin: 'https://host.test' })
  vi.stubGlobal('fetch', vi.fn(async () => new Response('model')))
})

afterEach(() => {
  open.mockReset()
  vi.unstubAllGlobals()
})

it('isolates rotation probes, switches back to VIDEO and keeps timestamps increasing across seeks', async () => {
  const task = landmarker()
  open.mockResolvedValue(task)
  const estimator = await createEstimator(paths)
  expect(open).toHaveBeenCalledWith({ path: 'https://host.test/app/wasm' },
    expect.objectContaining({ runningMode: 'VIDEO' }))
  for (const rotation of [0, 90, 270] as const) await estimator.probe(video(5), rotation)
  expect(task.detect).toHaveBeenLastCalledWith(video(5), { rotationDegrees: 270 })
  expect(await estimator.detect(video(2), 90)).toEqual([{ x: 0.2, y: 0.3, visibility: 0.7 }])
  await estimator.detect(video(1), 90)
  expect(task.setOptions.mock.calls).toEqual([[{ runningMode: 'IMAGE' }], [{ runningMode: 'VIDEO' }]])
  expect(task.detectForVideo).toHaveBeenLastCalledWith(video(1), 2001, { rotationDegrees: 90 })
  expect(task.result.close).toHaveBeenCalledTimes(5)
  estimator.close()
  await expect(estimator.detect(video(2), 0)).rejects.toMatchObject({ name: 'AbortError' })
})

it.each(['load', 'inference'])('retries GPU %s failure with the CPU delegate', async stage => {
  const gpu = landmarker(), cpu = landmarker()
  if (stage === 'load') open.mockRejectedValueOnce(new Error('No GPU'))
  else {
    gpu.detectForVideo.mockImplementation(() => { throw new Error('WebGL error') })
    open.mockResolvedValueOnce(gpu)
  }
  open.mockResolvedValueOnce(cpu)
  const estimator = await createEstimator(paths)
  await estimator.detect(video(4), 0)
  expect(open.mock.calls.map(([, options]) => options.baseOptions.delegate)).toEqual(['GPU', 'CPU'])
  expect(gpu.close).toHaveBeenCalledTimes(stage === 'load' ? 0 : 1)
  expect(cpu.detectForVideo).toHaveBeenCalledOnce()
  estimator.close()
  estimator.close()
  expect(cpu.close).toHaveBeenCalledOnce()
})

it('refuses external assets before fetching anything', async () => {
  await expect(createEstimator({ ...paths, wasmPath: '//outside.test/' })).rejects.toThrow()
  await expect(createEstimator({ ...paths, modelPath: 'https://outside.test/m.task' })).rejects.toThrow()
  expect(fetch).not.toHaveBeenCalled()
})
