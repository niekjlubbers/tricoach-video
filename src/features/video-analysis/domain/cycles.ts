import { joint, visible } from './geometry'
import type { AnalysisInput, Point } from './types'

type Extremum = { index: number; offset: number; time: number; bottom: boolean; height: number }
export type Cycle = { bottom: Extremum; top: Extremum; period: number }

export function quantile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (sorted.length - 1) * fraction
  const lo = Math.floor(at)
  return sorted[lo] + (at - lo) * (sorted[Math.ceil(at)] - sorted[lo])
}

// Sample the same local parabola at the sub-frame instant of dead centre.
export function interpolate(input: AnalysisInput, turn: Extremum, id: number): Point | undefined {
  const { index, offset } = turn
  const a = input.frames[index - 1].points[id]
  const b = input.frames[index].points[id]
  const c = input.frames[index + 1].points[id]
  if (!visible(b)) return
  if (offset === 0) return b
  if (!visible(a) || !visible(c)) return
  function sample(x: number, y: number, z: number) {
    return y + offset * (z - x + offset * (z + x - 2 * y)) / 2
  }
  return {
    x: sample(a.x, b.x, c.x),
    y: sample(a.y, b.y, c.y),
    visibility: Math.min(a.visibility, b.visibility, c.visibility),
  }
}

export function cycles({ frames, width, height, horizon, speed, side }: AnalysisInput): Cycle[] {
  const ankle = joint('ankle', side)
  const radians = horizon * Math.PI / 180
  const heights = frames.map(({ points }) => {
    const p = points[ankle]
    return visible(p) ? p.y * height * Math.cos(radians) - p.x * width * Math.sin(radians) : NaN
  })
  const valid = heights.filter(Number.isFinite)
  if (valid.length < 3) return []
  const upper = quantile(valid, 0.1)
  const travel = quantile(valid, 0.9) - upper
  if (travel < Math.min(width, height) * 0.02) return []

  // Use separated bands and keep only the strongest extremum per half-turn.
  const turns: Extremum[] = []
  for (let i = 1; i < heights.length - 1; i++) {
    const a = heights[i - 1], b = heights[i], c = heights[i + 1]
    const bottom = b > upper + travel * 0.75 && b >= a && b > c
    const top = b < upper + travel * 0.25 && b <= a && b < c
    if (!bottom && !top) continue

    // Vertex of the quadratic through samples at -1, 0, 1. Equal time steps.
    const offset = (a - c) / (2 * (a - 2 * b + c))
    const time = frames[i].time + offset * (frames[i + 1].time - frames[i].time)
    const previous = turns.at(-1)
    if (previous?.bottom === bottom) {
      if (bottom ? previous.height >= b : previous.height <= b) continue
      turns.pop()
    }
    turns.push({ index: i, time, offset, bottom, height: b })
  }

  const result: Cycle[] = []
  for (let i = 0; i + 2 < turns.length; i++) {
    const bottom = turns[i], top = turns[i + 1], end = turns[i + 2]
    if (!bottom.bottom) continue
    const period = (end.time - bottom.time) / speed
    const fraction = (top.time - bottom.time) / (end.time - bottom.time)
    // Reject jitter and gaps where a half-turn went missing.
    if (period >= 0.3 && period <= 3 && fraction > 0.25 && fraction < 0.75) {
      result.push({ bottom, top, period })
    }
  }
  return result
}
