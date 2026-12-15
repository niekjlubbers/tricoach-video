import { useRef, type PointerEvent } from 'react'
import { joint, names, visible, type Joint } from '../domain/geometry'
import type { Point, Pose, Side, Size } from '../domain/types'

const edges: [Joint, Joint][] = [
  ['ear', 'shoulder'], ['shoulder', 'elbow'], ['elbow', 'wrist'],
  ['shoulder', 'hip'], ['hip', 'knee'], ['knee', 'ankle'], ['ankle', 'heel'],
  ['heel', 'toe'], ['ankle', 'toe'],
]

export const labels: Record<Joint, string> = {
  ear: 'Oor', shoulder: 'Schouder', elbow: 'Elleboog', wrist: 'Pols',
  hip: 'Heup', knee: 'Knie', ankle: 'Enkel', heel: 'Hiel', toe: 'Teen',
}

type Props = {
  size: Size
  points: Pose
  side: Side
  horizon?: number
  active?: Joint
  edit?: (name: Joint, point: Point, done: boolean) => void
}

export function Skeleton({ size, points, side, horizon, active, edit }: Props) {
  const drag = useRef<Joint | undefined>(undefined)
  const { width, height } = size
  const radius = Math.max(width, height) * (edit ? 0.011 : 0.007)
  const get = (name: Joint) => points[joint(name, side)]

  function move(e: PointerEvent<SVGSVGElement>, done = false) {
    if (!drag.current || !edit) return
    const box = e.currentTarget.getBoundingClientRect()
    const clamp = (n: number) => Math.min(1, Math.max(0, n))
    edit(drag.current, {
      x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height),
      visibility: 1, manual: true,
    }, done)
    if (done) drag.current = undefined
  }

  return <svg className="absolute inset-0 size-full" viewBox={`0 0 ${width} ${height}`}
    aria-label="Lichaamspunten" style={{ touchAction: edit ? 'none' : 'auto', pointerEvents: edit ? 'auto' : 'none' }}
    onPointerDown={e => {
      if (!edit || !e.isPrimary) return
      const target = (e.target as SVGElement).dataset.joint as Joint | undefined
      drag.current = target ?? active
      if (!drag.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      move(e)
    }}
    onPointerMove={e => { if (e.isPrimary) move(e) }}
    onPointerUp={e => { if (e.isPrimary) move(e, true) }}
    onPointerCancel={() => { drag.current = undefined }}>
    {horizon !== undefined && <path d={`M0 ${height / 2} H${width}`}
      transform={`rotate(${horizon} ${width / 2} ${height / 2})`} stroke="#fff"
      strokeDasharray={radius} strokeWidth={radius / 3} />}
    {edges.map(([a,b]) => {
      const p = get(a), q = get(b)
      return visible(p) && visible(q) && <line key={a + b} x1={p.x * width} y1={p.y * height}
        x2={q.x * width} y2={q.y * height} stroke="white" strokeWidth={radius * 0.55} />
    })}
    {names.map(name => {
      const p = get(name)
      if (!visible(p)) return null
      return <g key={name} transform={`translate(${p.x * width} ${p.y * height})`}>
        <circle r={radius} fill={active === name ? 'var(--warning)' : 'var(--sport)'} stroke="#fff" strokeWidth={radius / 3} />
        {edit && <circle r={radius * 2.1} fill="transparent" data-joint={name} className="cursor-grab"><title>{labels[name]}</title></circle>}
      </g>
    })}
  </svg>
}
