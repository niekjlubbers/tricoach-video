import { expect, it } from 'vitest'
import type { AnalysisInput, Point, Report } from '../domain/types'
import { historyEntry } from './history'

it('stores only manual landmarks at their original indices and times, and up to five JPEGs', () => {
  const detected: Point = { x: 0.1, y: 0.2, visibility: 0.9 }
  const edited: Point = { x: 0.6, y: 0.3, visibility: 1, manual: true }
  const input: AnalysisInput = {
    width: 1080, height: 1920, settings: { sport: 'swim', comfort: false, intense: false },
    side: 'right', horizon: 3, speed: 4, phases: { entry: 1 },
    frames: [
      { time: 14, points: [detected] },
      { time: 14.5, points: [detected, undefined, edited] },
    ],
  }
  const report: Report = { metrics: [], tips: ['Test'], issues: [], keys: [] }
  const images = Array.from({ length: 7 }, (_, index) => ({
    index, label: String(index), jpeg: index ? 'data:image/jpeg;base64,/9j/2Q==' : 'blob:video',
  }))
  const entry = historyEntry('sample', 123, input, report, images)
  expect(entry).toEqual({
    id: 'sample', date: 123, settings: input.settings, report, side: 'right', horizon: 3, speed: 4,
    phases: { entry: 1 }, corrections: [{ time: 14.5, points: [undefined, undefined, edited] }],
    images: images.slice(1, 6),
  })
  expect(input.frames[1].points[0]).toBe(detected)
})
