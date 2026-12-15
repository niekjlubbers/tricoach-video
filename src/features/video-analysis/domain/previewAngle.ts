import { angle, joint, tilt, visible } from './geometry'
import type { Pose, Side, Size, Sport } from './types'

export function previewAngle(points: Pose, size: Size, side: Side, sport: Sport) {
  const hip = points[joint('hip', side)]
  const shoulder = points[joint('shoulder', side)]
  const knee = points[joint('knee', side)]
  const ankle = points[joint('ankle', side)]
  if (!visible(hip)) return NaN
  if (sport === 'swim') return visible(shoulder) ? tilt(hip, shoulder, size, 0) : NaN
  return visible(knee) && visible(ankle) ? 180 - angle(hip, knee, ankle, size) : NaN
}
