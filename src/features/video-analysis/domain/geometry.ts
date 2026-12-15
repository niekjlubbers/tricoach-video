import type { Frame, Point, Side, Size } from './types'

export const joints = {
  ear: 7, shoulder: 11, elbow: 13, wrist: 15,
  hip: 23, knee: 25, ankle: 27, heel: 29, toe: 31,
} as const
export type Joint = keyof typeof joints
export const names = Object.keys(joints) as Joint[]

export const joint = (name: Joint, side: Side) => joints[name] + Number(side === 'right')
export const visible = (p?: Point): p is Point =>
  !!p && p.visibility >= 0.5 && Number.isFinite(p.x) && Number.isFinite(p.y)

export function vector(a: Point, b: Point, size: Size) {
  return { x: (b.x - a.x) * size.width, y: (b.y - a.y) * size.height }
}

export function angle(a: Point, b: Point, c: Point, size: Size) {
  const u = vector(b, a, size)
  const v = vector(b, c, size)
  if (!(u.x || u.y) || !(v.x || v.y)) return NaN
  return Math.atan2(Math.abs(u.x * v.y - u.y * v.x), u.x * v.x + u.y * v.y) * 180 / Math.PI
}

export function tilt(a: Point, b: Point, size: Size, horizon: number) {
  const { x, y } = vector(a, b, size)
  if (!(x || y)) return NaN
  const delta = Math.atan2(y, x) - horizon * Math.PI / 180
  return Math.asin(Math.abs(Math.sin(delta))) * 180 / Math.PI
}

export function bestSide(frames: Frame[]): Side {
  function score(side: Side) {
    return frames.reduce((sum, { points }) => sum + names.reduce((total, name) => {
      const p = points[joint(name, side)]
      return total + (visible(p) ? p.visibility : 0)
    }, 0), 0)
  }
  return score('left') >= score('right') ? 'left' : 'right'
}
