type Phase = 'countdown' | 'recording'
const duration = 30

function videoRecorder(camera: MediaStreamTrack) {
  const unsupported = new Error('Deze browser kan geen video opnemen. Upload een video.')
  if (typeof MediaRecorder === 'undefined') throw unsupported
  const video = new MediaStream([camera])
  for (const mimeType of ['video/mp4', 'video/webm;codecs=vp8', 'video/webm']) {
    if (!MediaRecorder.isTypeSupported(mimeType)) continue
    try {
      return new MediaRecorder(video, { mimeType })
    } catch {
      // A browser may advertise a codec the current device cannot initialize.
    }
  }
  throw unsupported
}

export function record(stream: MediaStream, signal: AbortSignal,
  onTick: (phase: Phase, secondsLeft: number) => void): Promise<{ blob: Blob; duration: number }> {
  return new Promise((resolve, reject) => {
    const [camera] = stream.getVideoTracks()
    const chunks: Blob[] = []
    let recorder: MediaRecorder | undefined
    let timer: ReturnType<typeof setTimeout>
    let stopping = false
    let finished = false

    function finish(error?: unknown) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      camera?.removeEventListener('ended', interrupted)
      camera?.removeEventListener('mute', interrupted)
      if (recorder) {
        recorder.ondataavailable = recorder.onstop = recorder.onerror = null
        // Always release the camera even if the encoder has already failed.
        if (!stopping && recorder.state !== 'inactive') {
          try { recorder.stop() } catch { /* The tracks are stopped below. */ }
        }
      }
      stream.getTracks().forEach(track => track.stop())
      if (error !== undefined) reject(error)
      else if (!chunks.length) reject(new Error('De opname is leeg. Probeer het opnieuw.'))
      else resolve({ blob: new Blob(chunks, { type: recorder?.mimeType || chunks[0].type }), duration })
    }

    function cancel() {
      finish(signal.reason ?? new DOMException('Geannuleerd', 'AbortError'))
    }
    function interrupted() {
      finish(new Error('De camera is onderbroken. Start de opname opnieuw.'))
    }
    function failed() {
      finish(new Error('De opname is mislukt. Probeer het opnieuw of upload een video.'))
    }

    // Anchor ticks to each phase's deadline so delayed callbacks do not add up.
    function clock(phase: Phase, seconds: number, done: () => void) {
      const deadline = performance.now() + seconds * 1000
      function tick() {
        if (camera.readyState === 'ended' || camera.muted) return interrupted()
        const remaining = deadline - performance.now()
        if (remaining <= 0) {
          try { done() } catch { failed() }
          return
        }
        const left = Math.ceil(remaining / 1000)
        timer = setTimeout(tick, Math.ceil(remaining - (left - 1) * 1000))
        onTick(phase, left)
      }
      tick()
    }

    if (signal.aborted) return cancel()
    if (!camera || camera.readyState === 'ended') return interrupted()
    signal.addEventListener('abort', cancel)
    camera.addEventListener('ended', interrupted)
    camera.addEventListener('mute', interrupted)
    try {
      const active = videoRecorder(camera)
      recorder = active
      active.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      active.onerror = failed
      active.onstop = () => stopping ? finish() : interrupted()
      clock('countdown', 10, () => {
        active.start()
        clock('recording', duration, () => {
          if (active.state !== 'recording') return interrupted()
          stopping = true
          // The last dataavailable arrives asynchronously before stop.
          timer = setTimeout(failed, 5000)
          active.stop()
        })
      })
    } catch (error) {
      finish(error)
    }
  })
}
