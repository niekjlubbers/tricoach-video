import { describe, expect, it } from 'vitest'
import { angle, bestSide, joint, names, tilt, visible } from './geometry'
import { quality } from './quality'
import type { AnalysisInput, Pose } from './types'

const point = (x: number, y: number, visibility = 1) => ({ x, y, visibility })

describe.each([[1920, 1080], [1080, 1920]])('pixel geometry at %i × %i', (width, height) => {
  it('uses pixel lengths for both internal angles and horizontal inclination', () => {
    const size = { width, height }
    const a = point(0.5, 0.5), b = point(0.5 + 220 / width, 0.5 + 220 / height)
    expect(angle(point(0, 0.5), a, b, size)).toBeCloseTo(135)
    expect(tilt(a, b, size, 10)).toBeCloseTo(35)
    expect(tilt(b, a, size, 10)).toBeCloseTo(35)
    expect(angle(a, a, b, size)).toBeNaN()
  })
})

function view(farX = 0.42): AnalysisInput {
  const points: Pose = []
  names.forEach((name, i) => {
    points[joint(name, 'left')] = point(0.4, 0.1 + i / 10, 0.8)
    points[joint(name, 'right')] = point(farX, 0.1 + i / 10)
  })
  return {
    width: 800, height: 800, side: 'left', speed: 1, horizon: 0,
    settings: { sport: 'bike', intense: false, comfort: false },
    frames: [{ time: 0, points }], phases: {},
  }
}

it('chooses the more visible side and respects the confidence cutoff', () => {
  expect(bestSide(view().frames)).toBe('right')
  expect(visible(point(0.5, 0.5, 0.5))).toBe(true)
  expect(visible(point(0.5, 0.5, 0.49))).toBe(false)
})

it('flags oblique, cropped and poorly detected footage', () => {
  expect(quality(view())).toEqual([])
  expect(quality(view(0.65))[0]).toMatch(/haaks/)
  const input = view()
  input.frames[0].points[7] = point(-0.1, 0.1)
  expect(quality(input)[0]).toMatch(/buiten/)
  input.frames[0].points = []
  expect(quality(input)[0]).toMatch(/weinig/)
})

it('requires both a manual annotation and a framing check to use the sparse swim fallback', () => {
  const input = view()
  input.settings.sport = 'swim'
  const points: Pose = []
  points[joint('shoulder', 'left')] = point(0.25, 0.35)
  points[joint('hip', 'left')] = point(0.65, 0.4)
  input.frames[0].points = points
  expect(quality(input)).toHaveLength(1)
  input.verifiedView = true
  expect(quality(input)).toHaveLength(1)
  points[joint('shoulder', 'left')]!.manual = true
  expect(quality(input)).toEqual([])
  points[joint('shoulder', 'left')]!.x = -0.2
  expect(quality(input)[0]).toMatch(/buiten/)
})
