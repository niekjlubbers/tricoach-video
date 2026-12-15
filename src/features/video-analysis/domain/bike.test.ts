import { analyze } from './analyze'
import { describe, expect, it } from 'vitest'
import { bike, bikeVerdict, saddleAdvice } from './bike'
import { joint } from './geometry'
import type { AnalysisInput, Pose } from './types'

// A two-link leg, each segment 248 px. The hip is behind the crank axle,
// so the knee is still moving through bottom dead centre.
function simulate(rpm: number, speed = 1, duration = 14): AnalysisInput {
  const width = 1280, height = 800
  const point = (x: number, y: number) => ({ x: x / width, y: y / height, visibility: 0.9 })
  const frames = Array.from({ length: duration * 30 }, (_, i) => {
    const time = i / 30
    const phase = 0.34 + time / speed * rpm * Math.PI / 30
    const dx = 140 + 110 * Math.sin(phase), dy = 340 + 110 * Math.cos(phase)
    const scale = Math.sqrt(248 ** 2 / (dx ** 2 + dy ** 2) - 0.25)
    const points: Pose = []
    points[joint('hip', 'left')] = point(500, 250)
    points[joint('knee', 'left')] = point(500 + dx / 2 + scale * dy, 250 + dy / 2 - scale * dx)
    points[joint('ankle', 'left')] = point(500 + dx, 250 + dy)
    points[joint('toe', 'left')] = point(560 + dx, 270 + dy)
    points[joint('shoulder', 'left')] = point(700, 100)
    points[joint('elbow', 'left')] = point(750, 170)
    points[joint('wrist', 'left')] = point(765, 250)
    return { time, points }
  })
  return { width, height, frames, side: 'left', speed, horizon: 0, phases: {},
    settings: { sport: 'bike', comfort: false, intense: false } }
}

describe('bike fit', () => {
  it.each([60, 75, 90, 105])('interpolates bottom dead centre at %i rpm', rpm => {
    const report = bike(simulate(rpm))
    const knee = report.metrics.find(m => m.id === 'knee')!
    const expected = 2 * Math.acos(Math.hypot(140, 450) / (2 * 248)) * 180 / Math.PI
    expect(report.cycles).toBeGreaterThanOrEqual(10)
    expect(knee.value).not.toBeNull()
    expect(Math.abs(knee.value! - expected)).toBeLessThanOrEqual(1)
    expect(knee.spread).toBeLessThan(1)
    expect(report.metrics.find(m => m.id === 'cadence')?.value).toBeCloseTo(rpm, 1)
    expect(report.metrics.filter(m => m.verdict).map(m => m.id)).toEqual(['knee', 'trunk', 'elbow'])
  })

  it('uses real rather than recorded time for slow motion', () => {
    const input = simulate(105, 4, 30)
    input.settings.comfort = true
    input.settings.intense = true
    const { metrics } = bike(input)
    expect(metrics.find(m => m.id === 'cadence')?.value).toBeCloseTo(105, 1)
    expect(metrics.find(m => m.id === 'trunk')?.target).toBe('45–55°')
    expect(metrics.find(m => m.id === 'knee')?.target).toBe('30–40°')
  })

  it('withholds assessments for too few complete turns', () => {
    const report = bike(simulate(60, 1, 9))
    expect(report.issues.length).toBeGreaterThan(0)
    expect(report.metrics).toHaveLength(0)
  })

  it('does not fill in low visibility knees', () => {
    const input = simulate(90)
    for (const frame of input.frames) frame.points[joint('knee', input.side)]!.visibility = 0.49
    const knee = bike(input).metrics.find(m => m.id === 'knee')
    expect(knee?.value).toBeNull()
    expect(knee?.verdict).toBeUndefined()
  })

  it('raises the saddle for excess flexion and lowers it for too little', () => {
    expect(saddleAdvice(50, [33, 43])).toContain('5 mm omhoog')
    expect(saddleAdvice(22, [33, 43])).toContain('5 mm omlaag')
    expect(saddleAdvice(38, [33, 43])).toBeUndefined()
  })

  it.each([30, 33, 36, 40, 43, 46])('flags %i° within three degrees of either limit', value => {
    expect(bikeVerdict(value, [33, 43])).toBe('borderline')
    expect(saddleAdvice(value, [33, 43])).toBeUndefined()
  })
})

it('withholds all verdicts and tips even if a cropped video yields enough cycles', () => {
  const input = simulate(90)
  for (const frame of input.frames) frame.points[7] = { x: -0.1, y: 0, visibility: 1 }
  const report = analyze(input)
  expect(report.cycles).toBeGreaterThan(10)
  expect(report.issues[0]).toMatch(/buiten/)
  expect(report.metrics.every(m => !m.verdict)).toBe(true)
  expect(report.tips).toEqual([])
})
