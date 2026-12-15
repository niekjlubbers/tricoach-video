import { SaveAnalysis, type SaveEntry } from './History'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react'
import { createSeeker } from '../capture/frames'
import { analyze } from '../domain/analyze'
import { joint, names, visible, type Joint } from '../domain/geometry'
import { suggestPhases } from '../domain/swim'
import type { AnalysisInput, Phase, Phases, Point, Report, Side } from '../domain/types'
import { labels, Skeleton } from './Skeleton'
import { Measurements, Tips } from './ReportView'

const phases: Record<Phase, string> = {
  entry: 'Insteek', catch: 'Catch', pull: 'Halverwege de doorhaal', breath: 'Ademhaling',
}
const required: Record<Phase, Joint[]> = {
  entry: ['shoulder', 'hip'], catch: ['elbow', 'wrist'],
  pull: ['shoulder', 'elbow', 'wrist'], breath: ['ear', 'shoulder', 'hip'],
}

type Props = { url: string; initial: AnalysisInput; previous?: Report; save: SaveEntry }
export function Result({ url, initial, previous, save }: Props) {
  const [input, setInput] = useState(initial)
  const report = useMemo(() => analyze(input), [input])
  const { frames, side, horizon } = input
  const swim = input.settings.sport === 'swim'
  const [index, setIndex] = useState(report.keys[0]?.index ?? 0)
  const [phase, setPhase] = useState<Phase>('entry')
  const [active, setActive] = useState<Joint>()
  const [editing, setEditing] = useState(false)
  const [playing, setPlaying] = useState(false)
  const phaseMemory = useRef<Partial<Record<Side, Phases>>>({})
  const [loaded, setLoaded] = useState(false)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const video = useRef<HTMLVideoElement>(null)
  const frame = frames[index]
  const last = frames.length - 1
  const isKey = report.keys.some(key => key.index === index)
  const canEdit = (isKey || editing || frame.points.some(p => p?.manual)) && !playing && ready
  const seek = useMemo(createSeeker, [])

  useEffect(() => {
    const player = video.current
    if (!player || !loaded) return
    const controller = new AbortController()
    if (!playing) {
      seek(player, frame.time, controller.signal).then(() => setReady(true)).catch(() => {
        if (!controller.signal.aborted) setError('Dit beeld kon niet worden geladen.')
      })
    }
    return () => controller.abort()
  }, [frame.time, playing, seek, loaded])

  useEffect(() => {
    const player = video.current
    if (!player || !playing) return
    let id: number
    function tick() {
      if (!player) return
      const i = Math.max(0, Math.round((player.currentTime - frames[0].time) * 30))
      setIndex(Math.min(i, last))
      if (i >= last || player.ended) {
        player.pause()
        setPlaying(false)
      } else id = requestAnimationFrame(tick)
    }
    player.play().then(() => { if (!player.paused) tick() }).catch(() => setPlaying(false))
    return () => { cancelAnimationFrame(id); player.pause() }
  }, [playing, frames, last])

  function jump(i: number) {
    setError('')
    setActive(undefined)
    setPlaying(false)
    if (index !== i) setReady(false)
    setIndex(i)
  }

  function changeSide(next: Side) {
    if (next === side) return
    const changed = { ...input, side: next, verifiedView: false }
    if (swim) {
      phaseMemory.current[side] = input.phases
      changed.phases = phaseMemory.current[next] ?? suggestPhases(changed)
      jump(changed.phases[phase] ?? index)
    }
    setInput(changed)
    setActive(undefined)
  }

  function edit(name: Joint, p: Point, done: boolean) {
    const points = frame.points.slice()
    points[joint(name, side)] = p
    const next = frames.slice()
    next[index] = { ...frame, points }
    setInput({ ...input, frames: next })
    setEditing(!done)
    if (done && swim) setActive(required[phase].find(n => !visible(points[joint(n, side)])))
  }

  const currentPhase = input.phases[phase] === index ? phase : (Object.keys(phases) as Phase[]).find(p => input.phases[p] === index)
  const angleLabel = swim ? 'Waterlijn' : 'Horizon'
  return <div className="stack">
    <h1>{swim ? 'Borstcrawl' : 'Bikefit'} · Resultaat</h1>
    <Tips report={report} />
    <div className="stack panel">
      <div className="pref">
        <span>Kant in beeld</span>
        <div className="switch">{(['left', 'right'] as const).map(s =>
          <button key={s} disabled={playing} aria-pressed={s === side} onClick={() => changeSide(s)}>
            {s === 'left' ? 'Links' : 'Rechts'}
          </button>)}
        </div>
      </div>
      <div className="stage" style={{ aspectRatio: input.width / input.height, maxWidth: `min(100%, ${52 * input.width / input.height}dvh)` }}>
        <video className="size-full" ref={video} src={url} muted playsInline preload="auto"
          onLoadedMetadata={() => setLoaded(true)} onError={() => setError('Video laden is mislukt.')}
          onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} />
        {ready && <Skeleton size={input} side={side} points={frame.points}
          active={active} edit={canEdit ? edit : undefined} horizon={canEdit ? horizon : undefined} />}
      </div>
      {error && <p role="alert">{error}</p>}
      <div>
        <div className="flex gap-3 items-center">
          <button className="iconBtn" aria-label={playing ? 'Pauzeren' : 'Afspelen'} disabled={!ready}
            onClick={() => {
              if (index === last && video.current) video.current.currentTime = frames[0].time
              setPlaying(!playing)
            }}>{playing ? <Pause /> : <Play />}</button>
          <input className="min-w-0 flex-1" aria-label="Videobeeld" type="range" min={0} max={last}
            value={index} onChange={e => jump(e.target.valueAsNumber)} />
          <button className="iconBtn" aria-label="Vorig beeld" disabled={!index} onClick={() => jump(index - 1)}><ChevronLeft /></button>
          <button className="iconBtn" aria-label="Volgend beeld" disabled={index === last} onClick={() => jump(index + 1)}><ChevronRight /></button>
        </div>
        <div className="flex justify-between text-sm text-ink-2 mt-2 tabular-nums">
          <span>Beeld {index + 1} / {frames.length}</span><span>{frame.time.toFixed(2)} s</span>
        </div>
      </div>
      {swim ? <>
        <h3>Vier sleutelframes</h3>
        <p className="text-ink-2 text-sm">Controleer de voorgestelde momenten of kies ze zelf. Kies een fase, zoek het juiste beeld en leg het vast.</p>
        <div className="chips">
          {(Object.keys(phases) as Phase[]).map(p => {
            const target = input.phases[p]
            return <button key={p} aria-pressed={phase === p} onClick={() => {
              setPhase(p)
              jump(target ?? index)
            }}>{phases[p]} {target !== undefined && '· ' + (target + 1)}</button>
          })}
        </div>
        <button className="btn" disabled={playing || !ready} onClick={() => {
          setInput({ ...input, phases: { ...input.phases, [phase]: index } })
          setActive(required[phase].find(n => !visible(frame.points[joint(n, side)])))
        }}>Gebruik beeld {index + 1} voor {phases[phase].toLowerCase()}</button>
      </> : report.keys.length > 0 && <label className="pref">Sleutelframe
        <select value={isKey ? index : ''} onChange={e => jump(Number(e.target.value))}>
          <option value="" disabled>Kies een moment</option>
          {report.keys.map(key => <option key={key.index} value={key.index}>{key.label} · {frames[key.index].time.toFixed(2)} s</option>)}
        </select>
      </label>}
      {canEdit && <>
        <div className="flex justify-between gap-2 items-center">
          <h3>{currentPhase ? phases[currentPhase] : 'Punten corrigeren'}</h3>
          <button className="iconBtn" aria-label="Herstel punten van dit beeld" onClick={() => {
            const next = frames.slice()
            next[index] = initial.frames[index]
            setInput({ ...input, frames: next })
            setActive(undefined)
          }}><RotateCcw /></button>
        </div>
        <p className="text-sm text-ink-2">Versleep een punt of kies een naam en tik op het beeld.{currentPhase &&
          ' Nodig: ' + required[currentPhase].map(name => labels[name].toLowerCase()).join(', ') + '.'}</p>
        <div className="chips">
          {names.map(name => <button key={name} aria-pressed={active === name} onClick={() => setActive(active === name ? undefined : name)}>
            {visible(frame.points[joint(name, side)]) && <Check size={14} />}{labels[name]}
          </button>)}
        </div>
        <label>{angleLabel} · {horizon.toFixed(1)}°
          <input type="range" aria-label={angleLabel} min="-30" max="30" step="0.1" value={horizon}
            onChange={e => setInput({ ...input, horizon: e.target.valueAsNumber })} />
        </label>
      </>}
      {swim && (input.verifiedView || report.issues.length > 0) &&
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 size-4 shrink-0" checked={!!input.verifiedView}
            onChange={e => setInput({ ...input, verifiedView: e.target.checked })} />
          Ik heb zelf gecontroleerd dat de zwemmer helemaal in beeld is en de camera haaks staat.
        </label>}
    </div>
    <SaveAnalysis save={save} input={input} report={report} url={url} />
    <Measurements report={report} previous={previous} />
  </div>
}
