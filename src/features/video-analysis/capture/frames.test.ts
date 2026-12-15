import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleTimes, createSeeker } from './frames'

describe('sampleTimes', () => {
  it('uses an exact 30 Hz grid from the cut, with an exclusive end', () => {
    expect(sampleTimes(0.7, 0.8)).toEqual([0.7, 0.7 + 1 / 30, 0.7 + 2 / 30])
    expect(sampleTimes(1, 1.101)).toHaveLength(4)
    expect(sampleTimes(1, 1)).toEqual([])
    expect(sampleTimes(2, 1)).toEqual([])
    expect(sampleTimes(0, NaN)).toEqual([])
  })

  it('limits long clips to 30 seconds without accumulating drift', () => {
    const times = sampleTimes(12.5, 65)
    expect(times).toHaveLength(900)
    times.forEach((time, index) => expect(time).toBe(12.5 + index / 30))
  })
})

function fixture() {
  const controller = new AbortController()
  const seek = createSeeker()
  let present: () => void
  const request = vi.fn((callback: () => void) => {
    present = callback
    return 42
  })
  const cancel = vi.fn()
  const media = Object.assign(new EventTarget(), {
    paused: true, seeking: false, readyState: 2, HAVE_CURRENT_DATA: 2,
    currentTime: 0, duration: 12,
    requestVideoFrameCallback: request,
    cancelVideoFrameCallback: cancel,
  })
  return {
    media, request, cancel, controller, present: () => present(),
    jump: (time: number) => seek(media as unknown as HTMLVideoElement, time, controller.signal),
    emit: (event: string) => media.dispatchEvent(new Event(event)),
  }
}

describe('paused video seeking', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => {
    const timers = vi.getTimerCount()
    vi.useRealTimers()
    expect(timers).toBe(0)
  })

  it('reuses the initial decoded frame without waiting for a seek event', async () => {
    const { request, jump } = fixture()
    await jump(0)
    expect(request).not.toHaveBeenCalled()
  })

  it.each(['seeked', 'presented'])('waits for both events when %s arrives first', async first => {
    const { jump, emit, present, media } = fixture()
    const done = vi.fn()
    const result = jump(1 / 30).then(done)
    expect(media.currentTime).toBe(1 / 30)
    if (first === 'seeked') emit('seeked')
    else present()
    await vi.advanceTimersByTimeAsync(1)
    expect(done).not.toHaveBeenCalled()
    if (first === 'seeked') present()
    else emit('seeked')
    await result
    expect(done).toHaveBeenCalledOnce()
  })

  it('bounds the wait for a duplicate frame only once the data is ready', async () => {
    const { media, emit, cancel, jump } = fixture()
    const result = jump(13)
    expect(media.currentTime).toBeLessThan(12)
    expect(media.currentTime).toBeCloseTo(12)
    media.readyState = 1
    emit('seeked')
    await vi.advanceTimersByTimeAsync(100)
    expect(cancel).not.toHaveBeenCalled()
    media.readyState = 2
    emit('loadeddata')
    await vi.advanceTimersByTimeAsync(100)
    await result
    expect(cancel).toHaveBeenCalledWith(42)
  })

  it('allows browsers without a frame callback to finish after seeking', async () => {
    const { media, emit, jump } = fixture()
    Object.assign(media, { requestVideoFrameCallback: undefined })
    const result = jump(2)
    await vi.advanceTimersByTimeAsync(100)
    emit('seeked')
    await vi.advanceTimersByTimeAsync(100)
    await result
  })

  it('cancels outstanding callbacks and rejects subsequent seeks with an aborted signal', async () => {
    const { cancel, controller, jump, emit, request } = fixture()
    const result = jump(2)
    emit('seeked')
    controller.abort()
    await expect(result).rejects.toMatchObject({ name: 'AbortError' })
    await expect(jump(3)).rejects.toMatchObject({ name: 'AbortError' })
    expect(cancel).toHaveBeenCalledWith(42)
    expect(request).toHaveBeenCalledOnce()
  })

  it('supersedes a pending seek and releases its event handlers', async () => {
    const { jump, emit, present, cancel } = fixture()
    const first = jump(1)
    const second = jump(2)
    await expect(first).rejects.toMatchObject({ name: 'AbortError' })
    expect(cancel).toHaveBeenCalledOnce()
    emit('seeked')
    present()
    await second
  })

  it('reports video errors and times out if the seek never completes', async () => {
    const { jump, emit } = fixture()
    const result = jump(1)
    emit('error')
    await expect(result).rejects.toThrow(/niet laden/)
    const stalled = expect(jump(2)).rejects.toThrow(/te lang/)
    await vi.runAllTimersAsync()
    await stalled
  })
})
