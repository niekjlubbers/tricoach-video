import { describe, expect, it } from 'vitest'
import { joint, type Joint } from './geometry'
import { suggestPhases, swim } from './swim'
import type { AnalysisInput, Frame, Pose } from './types'

function frame(time: number, landmarks: Partial<Record<Joint, [number, number]>>): Frame {
  const points: Pose = []
  for (const [name, [x, y]] of Object.entries(landmarks)) {
    points[joint(name as Joint, 'left')] = { x: x / 1000, y: y / 500, visibility: 1, manual: true }
  }
  return { time, points }
}

function video(frames: Frame[]): AnalysisInput {
  return {
    width: 1000, height: 500, speed: 1, horizon: 0, frames, side: 'left',
    phases: { entry: 0, catch: 1, pull: 2, breath: 3 },
    settings: { sport: 'swim', intense: false, comfort: false },
  }
}

describe('front crawl', () => {
  it.each([[12, 'good'], [12.1, 'warning'], [16, 'warning'], [16.1, 'critical']] as const)(
    'compares %s° to the corrected waterline', (degrees, verdict) => {
      const rise = 200 * Math.tan((degrees + 5) * Math.PI / 180)
      const input = video([frame(0, { hip: [300, 150], shoulder: [500, 150 + rise] })])
      input.horizon = 5
      const [trunk] = swim(input).metrics
      expect(trunk.value).toBeCloseTo(degrees)
      expect(trunk.verdict).toBe(verdict)
    })

  it('measures sparse manual landmarks and mirrored breathing posture', () => {
    const input = video([
      frame(0, { hip: [600, 250], shoulder: [400, 250] }),
      frame(1, { elbow: [350, 290], wrist: [250, 320] }),
      frame(2, { shoulder: [400, 250], elbow: [400, 350], wrist: [300, 350] }),
      frame(3, { hip: [600, 250], shoulder: [400, 250], ear: [330, 210] }),
    ])
    const result = swim(input)
    expect(result.metrics.map(m => m.value)).toEqual([expect.closeTo(0), 1, 0, 90, null, null])
    expect(result.tips).toHaveLength(1)
    expect(result.keys.map(key => key.index)).toEqual([0, 1, 2, 3])
    input.frames[3] = frame(3, { hip: [600, 250], shoulder: [400, 250], ear: [330, 250] })
    expect(swim(input).tips).toEqual([])
  })

  it('excludes unreliable landmarks and missing phases', () => {
    const input = video([frame(0, { hip: [300, 250], shoulder: [500, 250] })])
    input.frames[0].points[joint('hip', 'left')]!.visibility = 0.49
    expect(swim(input).metrics.every(m => m.value === null && !m.verdict)).toBe(true)
    input.frames[0].points[joint('hip', 'left')]!.visibility = 0.5
    expect(swim(input).metrics[0].confidence).toBe(0.5)
    expect(suggestPhases(input)).toEqual({})
  })

  it('suggests phases and counts both arms from repeated near-side reaches at slow speed', () => {
    const input = video(Array.from({ length: 600 }, (_, i) => {
      const phase = i / 240 * 2 * Math.PI
      return frame(i / 30, {
        hip: [300, 200], shoulder: [500, 200], wrist: [500 + 160 * Math.cos(phase), 200 + 150 * Math.sin(phase)],
        elbow: [540, 280], ear: [560, 200 + 40 * Math.cos(phase)],
        knee: [200, 200], ankle: [200, 300],
      })
    }))
    input.speed = 4
    input.phases = suggestPhases(input)
    const { entry, catch: catchIndex, pull, breath } = input.phases
    expect(entry).toBe(0)
    expect(catchIndex).toBeGreaterThan(entry!)
    expect(pull).toBeGreaterThan(catchIndex!)
    expect(breath).toBeGreaterThan(pull!)
    const metrics = swim(input).metrics
    expect(metrics[4]).toMatchObject({ id: 'kick', value: 90 })
    expect(metrics[5]).toMatchObject({ id: 'rate', value: 60 })
    expect(metrics.slice(3).every(m => !m.verdict)).toBe(true)
  })
})
