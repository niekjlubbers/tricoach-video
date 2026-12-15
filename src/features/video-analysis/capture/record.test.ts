import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { record } from './record'

class Stream {
  constructor(readonly tracks: MediaStreamTrack[]) {}
  getTracks() { return this.tracks }
  getVideoTracks() { return this.tracks.filter(track => track.kind === 'video') }
}

class Recorder {
  static isTypeSupported = vi.fn(() => true)
  static latest: Recorder
  state = 'inactive'
  mimeType: string
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  onerror: (() => void) | null = null
  constructor(readonly stream: Stream, options: MediaRecorderOptions) {
    this.mimeType = options.mimeType!
    Recorder.latest = this
  }
  start = vi.fn(() => { this.state = 'recording' })
  stop = vi.fn(() => { this.state = 'inactive' })
  data(text: string) { this.ondataavailable?.({ data: new Blob([text]) }) }
}

function fixture() {
  const camera = Object.assign(new EventTarget(), { kind: 'video', readyState: 'live', stop: vi.fn() })
  const mic = { kind: 'audio', stop: vi.fn() }
  const stream = new Stream([camera, mic] as unknown as MediaStreamTrack[])
  const ticks = vi.fn()
  const controller = new AbortController()
  const start = () => record(stream as unknown as MediaStream, controller.signal, ticks)
  function released() {
    expect(camera.stop).toHaveBeenCalledOnce()
    expect(mic.stop).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  }
  return { camera, ticks, controller, start, released }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('MediaStream', Stream)
  vi.stubGlobal('MediaRecorder', Recorder)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Recorder.isTypeSupported.mockReset()
})

it('counts down for 10s, records only video for 30s and waits for the final chunk', async () => {
  const { camera, ticks, start, released } = fixture()
  const result = start()
  const recorder = Recorder.latest
  expect(recorder.stream.getTracks()).toEqual([camera])
  expect(ticks).toHaveBeenCalledWith('countdown', 10)
  vi.advanceTimersByTime(9999)
  expect(ticks).toHaveBeenLastCalledWith('countdown', 1)
  expect(recorder.start).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1)
  expect(recorder.start).toHaveBeenCalledOnce()
  expect(ticks).toHaveBeenLastCalledWith('recording', 30)
  recorder.data('first')
  vi.advanceTimersByTime(29999)
  expect(recorder.stop).not.toHaveBeenCalled()
  expect(ticks).toHaveBeenLastCalledWith('recording', 1)
  vi.advanceTimersByTime(1)
  expect(recorder.stop).toHaveBeenCalledOnce()
  expect(ticks).toHaveBeenCalledTimes(40)
  recorder.data('')
  recorder.data('last')
  recorder.onstop?.()
  released()
  const { blob, duration } = await result
  expect(duration).toBe(30)
  expect(blob.type).toBe('video/mp4')
  expect(await blob.text()).toBe('firstlast')
})

it('selects WebM on browsers without MP4 recording', async () => {
  Recorder.isTypeSupported.mockReturnValueOnce(false)
  const { start, released } = fixture()
  const result = start()
  vi.advanceTimersByTime(40_000)
  Recorder.latest.data('video')
  Recorder.latest.onstop?.()
  expect((await result).blob.type).toMatch(/^video\/webm/)
  released()
})

it.each([0, 5000, 15000, 40000])('releases every track on abort at %i ms', async time => {
  const { start, controller, released } = fixture()
  if (!time) controller.abort()
  const result = start()
  vi.advanceTimersByTime(time)
  controller.abort()
  await expect(result).rejects.toMatchObject({ name: 'AbortError' })
  if (time >= 15000) expect(Recorder.latest.stop).toHaveBeenCalledOnce()
  released()
})

it.each(['ended', 'mute', 'stop'])('rejects incomplete video after camera %s', async event => {
  const { start, camera, released } = fixture()
  const result = start()
  vi.advanceTimersByTime(15000)
  Recorder.latest.data('partial')
  if (event === 'stop') Recorder.latest.onstop?.()
  else camera.dispatchEvent(new Event(event))
  await expect(result).rejects.toThrow(/onderbroken/)
  released()
})

it.each(['error', 'timeout', 'empty'])('releases the camera on recorder failure (%s)', async reason => {
  const { start, released } = fixture()
  const result = start()
  vi.advanceTimersByTime(40000)
  if (reason === 'error') Recorder.latest.onerror?.()
  if (reason === 'empty') Recorder.latest.onstop?.()
  if (reason === 'timeout') vi.advanceTimersByTime(5000)
  await expect(result).rejects.toThrow(/opname/)
  released()
})

it('releases the camera if recording is unsupported', async () => {
  Recorder.isTypeSupported.mockReturnValue(false)
  const { start, released } = fixture()
  await expect(start()).rejects.toThrow(/browser/)
  released()
})

it.each(['start', 'stop'] as const)('releases the camera if the encoder throws on %s', async method => {
  const { start, released } = fixture()
  const result = start()
  Recorder.latest[method].mockImplementation(() => { throw new Error('encoder failed') })
  vi.advanceTimersByTime(40_000)
  await expect(result).rejects.toThrow(/mislukt/)
  released()
})
