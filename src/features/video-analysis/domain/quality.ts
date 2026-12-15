import { joint, names, vector, visible } from './geometry'
import type { AnalysisInput, Point } from './types'

function outside(p: Point) {
  return p.x < 0.005 || p.x > 0.995 || p.y < 0.005 || p.y > 0.995
}

// A frontal or oblique view separates the two hips and shoulders in projection.
// Ignore isolated frames (e.g. trunk roll during breathing).
export function quality(input: AnalysisInput): string[] {
  const { side, frames, settings } = input
  const swim = settings.sport === 'swim'
  let clipped = 0, oblique = 0, assessed = 0, usable = 0, detected = 0
  for (const { points } of frames) {
    const near = names.map(name => points[joint(name, side)]).filter(visible)
    if (!near.length) continue
    detected++
    if (near.some(outside)) clipped++
    const hip = points[joint('hip', side)]
    const shoulder = points[joint('shoulder', side)]
    if (!visible(hip) || !visible(shoulder)) continue
    const length = (a: Point, b: Point) => {
      const delta = vector(a, b, input)
      return Math.hypot(delta.x, delta.y)
    }
    const torso = length(hip, shoulder)
    if (torso < 0.06 * Math.min(input.width, input.height)) continue
    if (near.length >= (swim ? 4 : 6)) usable++
    const far = side === 'left' ? 'right' : 'left'
    const otherHip = points[joint('hip', far)]
    const otherShoulder = points[joint('shoulder', far)]
    if (visible(otherHip) && visible(otherShoulder)) {
      assessed++
      if (length(hip, otherHip) > torso * 0.32 && length(shoulder, otherShoulder) > torso * 0.43) oblique++
    }
  }
  const issues: string[] = []
  if (clipped > detected * 0.12)
    issues.push('Je lichaam valt deels buiten beeld. Film van verder weg, van hoofd tot voeten.')
  if (assessed && oblique > assessed * 0.5)
    issues.push('De camera lijkt schuin te staan. Film precies van opzij, haaks op je bewegingsrichting.')
  const manualView = swim && input.verifiedView && frames.some(({ points }) =>
    names.some(name => points[joint(name, side)]?.manual))
  if ((!frames.length || usable < frames.length * (swim ? 0.35 : 0.65)) && !manualView)
    issues.push(swim
      ? 'Te weinig zichtbare punten. Film met meer licht en minder spetters of markeer de vier momenten zelf.'
      : 'Te weinig zichtbare punten. Film met meer licht op zadelhoogte, op 3 tot 4 meter afstand.')
  return issues
}
