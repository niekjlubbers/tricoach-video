import { useEffect, useRef, useState } from 'react'
import { ScanLine, X } from 'lucide-react'
import { emptyInput, scan } from '../capture/scan'
import type { AnalysisInput, Settings } from '../domain/types'
import type { AssetPaths } from '../pose/estimator'

type Props = {
  url: string
  paths: AssetPaths
  settings: Settings
  finish: (input: AnalysisInput) => void
  recordedDuration?: number
}

const unsupported = 'Deze browser kan de video niet lezen. Probeer Safari voor HEVC of kies een H.264-video.'
export function Upload({ url, paths, settings, finish, recordedDuration }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const job = useRef<AbortController | null>(null)
  const [duration, setDuration] = useState(0)
  const [clip, setClip] = useState({ start: 0, end: 0, speed: 1 })
  const [progress, setProgress] = useState<number>()
  const [error, setError] = useState('')
  const busy = progress !== undefined
  useEffect(() => () => job.current?.abort(), [])

  async function start(selection = clip) {
    if (!video.current || job.current) return
    const controller = new AbortController()
    job.current = controller
    setError('')
    setProgress(0)
    try {
      const input = await scan(video.current, settings, selection, paths, controller.signal,
        fraction => { if (!controller.signal.aborted) setProgress(fraction) })
      if (!controller.signal.aborted) finish(input)
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error && !(e instanceof TypeError) ? e.message : 'De analyse is mislukt. Controleer de lokale modelbestanden.')
    } finally {
      if (job.current === controller) {
        job.current = null
        setProgress(undefined)
      }
    }
  }

  function cut(start: number, end: number, preview: number) {
    setClip({ ...clip, start, end })
    if (video.current) {
      video.current.pause()
      video.current.currentTime = preview
    }
  }

  return <>
    <h1>{busy ? 'Video analyseren' : 'Fragment kiezen'}</h1>
    <p className="intro">{settings.sport === 'bike'
      ? 'Film van opzij, met je handen op de hoods. Kies minstens 10 omwentelingen.'
      : 'Kies een fragment met insteek, catch, doorhaal en ademhaling.'}</p>
    <div className="panel stack">
      <video className="player" ref={video} src={url} muted playsInline controls={!busy} preload="auto"
        onError={() => setError(unsupported)}
        onLoadedMetadata={e => {
          const raw = e.currentTarget.duration
          const length = Number.isFinite(raw) && raw > 0 ? raw : recordedDuration
          if (!length) return setError(unsupported)
          setDuration(length)
          const selection = { start: 0, end: Math.min(30, length), speed: 1 }
          setClip(selection)
          if (recordedDuration) void start(selection)
        }} />
      {error && <p role="alert">{error}</p>}
      {busy ? <>
        <div role="status" className="flex justify-between">
          <b>{progress === 0 ? 'Model laden…' : 'Beweging meten…'}</b>
          <span>{Math.round(progress * 100)}%</span>
        </div>
        <progress value={progress} max={1} />
        <button className="btn" onClick={() => {
          job.current?.abort()
          job.current = null
          setProgress(undefined)
        }}><X />Annuleren</button>
      </> : duration > 0 && <>
        <div className="flex flex-wrap justify-between gap-2">
          <h2>Fragment · {(clip.end - clip.start).toFixed(1)} s</h2><span>Maximaal 30 s</span>
        </div>
        <label>Begin · {clip.start.toFixed(2)} s
          <input type="range" min={0} max={Math.max(0, duration - 0.1)} step="0.01" value={clip.start}
            onChange={e => {
              const t = e.target.valueAsNumber
              cut(t, Math.min(duration, t + Math.min(30, clip.end - clip.start)), t)
            }} />
        </label>
        <label>Einde · {clip.end.toFixed(2)} s
          <input type="range" min={Math.min(duration, clip.start + 0.1)} max={Math.min(duration, clip.start + 30)}
            step="0.01" value={clip.end} onChange={e => cut(clip.start, e.target.valueAsNumber, e.target.valueAsNumber)} />
        </label>
        <div className="pref">
          <span>Vertraging van de video</span>
          <div className="switch">{[1, 4, 8].map(speed =>
            <button key={speed} aria-pressed={speed === clip.speed} onClick={() => setClip({ ...clip, speed })}>{speed}×</button>)}</div>
        </div>
        <button className="btn primary" onClick={() => start()}><ScanLine />Analyse starten</button>
        {settings.sport === 'swim' && <button className="btn" onClick={() => {
          if (video.current) finish(emptyInput(video.current, settings, clip))
        }}>Zelf vier momenten markeren</button>}
      </>}
    </div>
  </>
}
