const fps = 30
const maxSeconds = 30

export function sampleTimes(start: number, end: number): number[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) return []
  const times: number[] = []
  for (let i = 0; i < fps * maxSeconds; i++) {
    const time = start + i / fps
    // Decimal clip boundaries can differ from an exact frame boundary by one ULP.
    if (end - time <= Number.EPSILON * end) break
    times.push(time)
  }
  return times
}

export function createSeeker() {
  let pending: (() => void) | undefined

  return async function seek(video: HTMLVideoElement, time: number, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted()
    if (video.error || !Number.isFinite(time)) throw new Error('Kan dit videobeeld niet laden.')
    pending?.()
    if (!video.paused) video.pause()
    const last = Number.isFinite(video.duration) ? video.duration - 0.000001 : Infinity
    const target = Math.max(0, Math.min(time, last))
    const unchanged = !video.seeking && video.currentTime === target
    if (unchanged && video.readyState >= video.HAVE_CURRENT_DATA) {
      // The first frame may already be decoded before the listener is attached.
      if (typeof requestAnimationFrame === 'function') {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        signal.throwIfAborted()
      }
      return
    }

    return new Promise<void>((resolve, reject) => {
      let positioned = unchanged
      let presented = false
      let callback: number | undefined
      let paint: number | undefined
      let fallback: ReturnType<typeof setTimeout> | undefined
      const timeout = setTimeout(() => finish(new Error('Het videobeeld laden duurt te lang.')), 8000)

      function finish(error?: unknown) {
        if (pending !== cancel) return
        pending = undefined
        signal.removeEventListener('abort', cancel)
        video.removeEventListener('seeked', onSeeked)
        video.removeEventListener('loadeddata', checkFrame)
        video.removeEventListener('canplay', checkFrame)
        video.removeEventListener('error', onError)
        clearTimeout(timeout)
        clearTimeout(fallback)
        if (paint !== undefined) cancelAnimationFrame(paint)
        if (callback !== undefined) video.cancelVideoFrameCallback?.(callback)
        if (error !== undefined) reject(error)
        else resolve()
      }

      function cancel() {
        finish(signal.reason ?? new DOMException('Geannuleerd', 'AbortError'))
      }
      function onError() {
        finish(new Error('Kan dit videobeeld niet laden.'))
      }
      function onSeeked() {
        positioned = true
        checkFrame()
      }
      function checkFrame() {
        if (!positioned || video.seeking || video.readyState < video.HAVE_CURRENT_DATA) return
        if (presented) return finish()
        // A paused seek within the same source frame need not present a new frame.
        // Only start the grace period once the target has decoded.
        fallback ??= setTimeout(() => {
          if (typeof requestAnimationFrame !== 'function') return finish()
          paint = requestAnimationFrame(() => {
            paint = requestAnimationFrame(() => {
              if (positioned && !video.seeking && video.readyState >= video.HAVE_CURRENT_DATA) finish()
            })
          })
        }, callback === undefined ? 0 : 50)
      }

      pending = cancel
      signal.addEventListener('abort', cancel)
      video.addEventListener('error', onError)
      video.addEventListener('seeked', onSeeked)
      video.addEventListener('loadeddata', checkFrame)
      video.addEventListener('canplay', checkFrame)
      try {
        // Register first: the compositor can report the frame before 'seeked'.
        callback = video.requestVideoFrameCallback?.(() => {
          callback = undefined
          presented = true
          checkFrame()
        })
        if (!unchanged) video.currentTime = target
      } catch (error) {
        finish(error)
      }
    })
  }
}
