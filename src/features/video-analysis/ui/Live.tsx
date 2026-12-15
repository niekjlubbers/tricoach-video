import { useEffect, useRef, useState } from 'react'
import { Circle, X } from 'lucide-react'
import { openCamera, releaseCamera } from '../capture/camera'
import { record } from '../capture/record'
import { previewAngle } from '../domain/previewAngle'
import type { Pose, Side, Sport } from '../domain/types'
import type { AssetPaths } from '../pose/estimator'
import { preview } from '../pose/preview'
import { Skeleton } from './Skeleton'

type Props = { paths: AssetPaths; sport: Sport; finish: (blob: Blob, duration: number) => void }

export function Live({ paths, sport, finish }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const camera = useRef<MediaStream | undefined>(undefined)
  const job = useRef<AbortController | undefined>(undefined)
  const [device, setDevice] = useState('')
  const [retry, setRetry] = useState(0)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const [selected, setSelected] = useState('')
  const [tick, setTick] = useState<{ phase: string; seconds: number }>()
  const [pose, setPose] = useState<{ points: Pose; side: Side }>({ points: [], side: 'left' })
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const { wasmPath, modelPath } = paths

  useEffect(() => {
    const player = video.current!
    const controller = new AbortController()
    const { signal } = controller
    async function list() {
      try {
        const all = await navigator.mediaDevices.enumerateDevices()
        if (!signal.aborted) setDevices(all.filter(d => d.kind === 'videoinput'))
      } catch {
        if (!signal.aborted) setNotice('De cameralijst is niet beschikbaar.')
      }
    }

    async function start() {
      setSize({ width: 0, height: 0 })
      setError('')
      setNotice('')
      setPose({ points: [], side: 'left' })
      const stream = await openCamera(device)
      if (signal.aborted) return releaseCamera(player, stream)
      camera.current = stream
      const track = stream.getVideoTracks()[0]
      setSelected(track.getSettings().deviceId ?? device)
      track.addEventListener('ended', () => {
        setError('De camera is gestopt. Open de live-opname opnieuw.')
      }, { signal })
      player.srcObject = stream
      await player.play()
      if (signal.aborted) return
      void list()
      navigator.mediaDevices.addEventListener?.('devicechange', list, { signal })
      preview(player, { wasmPath, modelPath }, sport, signal, (points, side) => setPose({ points, side }))
        .catch(() => {
          if (!signal.aborted) setNotice('Geen liveherkenning. Controleer of het lokale posemodel is geïnstalleerd.')
        })
    }
    start().catch(e => {
      if (signal.aborted) return
      releaseCamera(player, camera.current)
      setError(e instanceof Error ? e.message : 'De camera is niet beschikbaar.')
    })
    function stop() {
      controller.abort()
      job.current?.abort()
      releaseCamera(player, camera.current)
      camera.current = undefined
    }
    window.addEventListener('pagehide', stop, { signal })
    return stop
  }, [device, sport, wasmPath, modelPath, retry])

  async function begin() {
    if (!camera.current || !video.current || job.current) return
    const controller = new AbortController()
    job.current = controller
    try {
      const stream = camera.current
      const { blob, duration } = await record(stream, controller.signal,
        (phase, seconds) => setTick({ phase, seconds }))
      if (controller.signal.aborted || !video.current) return
      // WebKit 321693: detach the stopped capture stream before mounting a decoder.
      releaseCamera(video.current, stream)
      await new Promise(resolve => requestAnimationFrame(resolve))
      if (!controller.signal.aborted) finish(blob, duration)
    } catch (e) {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : 'Opnemen is niet gelukt.')
    } finally {
      job.current = undefined
      setTick(undefined)
    }
  }

  const value = previewAngle(pose.points, size, pose.side, sport)
  const bike = sport === 'bike'
  return <>
    <h1>Live opnemen</h1>
    <p className="intro">Film haaks van opzij, van hoofd tot voeten. {bike
      ? 'Zet de camera op zadelhoogte, 3 tot 4 meter verderop. Houd je handen op de hoods.'
      : 'Zet de camera op ongeveer 5 meter afstand.'}</p>
    <div className="panel stack">
      <label className="pref">Camera
        <select disabled={!!tick || !devices.length} value={selected}
          onChange={e => { setSelected(e.target.value); setDevice(e.target.value) }}>
          {!devices.length && <option>Standaardcamera</option>}
          {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || 'Camera ' + (i + 1)}</option>)}
        </select>
      </label>
      <div className="stage" style={size.width ? { maxWidth: `${54 * size.width / size.height}dvh` } : { minHeight: 160 }}>
        <video muted playsInline autoPlay className="w-full" ref={video} onResize={e => {
          const player = e.currentTarget
          setSize({ width: player.videoWidth, height: player.videoHeight })
        }} />
        {!!size.width && <Skeleton points={pose.points} size={size} side={pose.side} />}
        <span className="badge">{bike ? 'Kniebuiging' : 'Romphelling'} {Number.isFinite(value) ? Math.round(value) + '°' : '—'}</span>
        {tick && <span role="status" className="badge timer">
          {tick.phase === 'countdown' ? 'Start over ' : '● Opname · '}{tick.seconds} s
        </span>}
      </div>
      {notice && <p className="text-ink-2">{notice}</p>}
      {error && <><p role="alert">{error}</p><button className="btn" onClick={() => setRetry(retry + 1)}>Opnieuw proberen</button></>}
      {tick ? <button className="btn" onClick={() => { job.current?.abort(); setRetry(retry + 1) }}><X />Annuleren</button>
        : <button className="btn primary" disabled={!size.width || !!error} onClick={begin}>
          <Circle fill="var(--critical)" stroke="none" />10 s aftellen · 30 s opnemen
        </button>}
    </div>
  </>
}
