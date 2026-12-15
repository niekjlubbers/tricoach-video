import { quantile } from './cycles'
import { angle, joint, tilt, vector, visible, type Joint } from './geometry'
import type { AnalysisInput, KeyFrame, Metric, Phase, Phases, Point, Report } from './types'

const labels: Record<Phase, string> = {
  entry: 'Insteek', catch: 'Catch', pull: 'Halverwege de doorhaal', breath: 'Ademhaling',
}

// Rule of thumb, not a clinical threshold. The other two cues are geometric checks.
const trunkSource = 'https://mdpi.com/2076-3417/15/12/6676'
const alignedHeadTolerance = 0.1 // perpendicular distance in torso lengths
const missing = { value: null, confidence: 0 }

function measure(input: AnalysisInput, index: number | undefined,
  names: Joint[], compute: (...points: Point[]) => number) {
  const pose = index === undefined ? undefined : input.frames[index]?.points
  if (!pose) return missing
  const points = names.map(name => pose[joint(name, input.side)])
  if (!points.every(visible)) return missing
  const value = compute(...points)
  if (!Number.isFinite(value)) return missing
  return { value, confidence: Math.min(...points.map(p => p.visibility)), manual: points.some(p => p.manual) }
}

// Project a displacement along and perpendicular to the waterline, positive down.
function offset(input: AnalysisInput, from: Point, to: Point) {
  const { x, y } = vector(from, to, input)
  const a = input.horizon * Math.PI / 180
  return { along: x * Math.cos(a) + y * Math.sin(a), down: y * Math.cos(a) - x * Math.sin(a) }
}

function headLift(input: AnalysisInput, index?: number) {
  return measure(input, index, ['hip', 'shoulder', 'ear'], (hip, shoulder, ear) => {
    const torso = offset(input, hip, shoulder)
    const head = offset(input, shoulder, ear)
    // Signed distance above the extended torso axis, independent of swimming direction.
    return Math.sign(torso.along) * (torso.down * head.along - torso.along * head.down)
      / (torso.along ** 2 + torso.down ** 2)
  })
}

type Reach = { index: number; time: number; forward: number; depth: number; confidence: number }

function strokes(input: AnalysisInput) {
  const reaches: Reach[] = []
  const peaks: Reach[] = []
  let peak: Reach | undefined
  input.frames.forEach((frame, index) => {
    const hip = frame.points[joint('hip', input.side)]
    const shoulder = frame.points[joint('shoulder', input.side)]
    const wrist = frame.points[joint('wrist', input.side)]
    if (!visible(hip) || !visible(shoulder) || !visible(wrist)) return
    const torso = offset(input, hip, shoulder)
    const length = Math.hypot(torso.along, torso.down)
    if (!length) return
    const hand = offset(input, shoulder, wrist)
    const forward = hand.along * Math.sign(torso.along) / length
    const reach = { index, time: frame.time / input.speed, forward, depth: hand.down / length,
      confidence: Math.min(hip.visibility, shoulder.visibility, wrist.visibility) }
    reaches.push(reach)
    // Require a retraction between extensions so wrist jitter cannot double count a stroke.
    if (forward >= 0.55 && (!peak || forward > peak.forward)) peak = reach
    if (peak && forward <= 0.1) {
      peaks.push(peak)
      peak = undefined
    }
  })
  if (peak) peaks.push(peak)
  return { reaches, peaks }
}

function rate(peaks: Reach[]) {
  if (peaks.length < 3) return missing
  const periods = peaks.slice(1).map((p, i) => p.time - peaks[i].time)
  const median = quantile(periods, 0.5)
  const consistent = periods.filter(t => Math.abs(t - median) <= 0.2 * median)
  if (median < 0.65 || median > 4 || consistent.length < 2 || consistent.length < periods.length * 0.6) {
    return missing
  }
  // Successive peaks on the same side represent two arm strokes.
  return { value: 120 / median,
    confidence: Math.min(...peaks.map(p => p.confidence)) * consistent.length / periods.length }
}

// Estimates only. The user can replace each frame independently, including the breathing cue.
export function suggestPhases(input: AnalysisInput): Phases {
  const { reaches, peaks } = strokes(input)
  let best: Phases = {}
  let score = 0
  for (const [i, entry] of peaks.entries()) {
    const end = Math.min(entry.time + 1.8, peaks[i + 1]?.time ?? Infinity)
    const underwater = reaches.filter(p => p.time > entry.time && p.time < end && p.depth > 0.08)
    const phases: Phases = { entry: entry.index }
    let lift = -Infinity
    for (const p of underwater) {
      const elbow = input.frames[p.index].points[joint('elbow', input.side)]
      if (visible(elbow)) {
        if (phases.catch === undefined && p.forward > 0.2 && p.forward < 0.85 * entry.forward) {
          phases.catch = p.index
        }
        if (phases.pull === undefined && p.forward <= 0.2 && p.forward >= -0.25) {
          phases.pull = p.index
        }
      }
      if (p.forward > 0.2) continue
      const height = headLift(input, p.index).value
      if (height !== null && height > lift) {
        phases.breath = p.index
        lift = height
      }
    }
    const quality = Object.keys(phases).length + entry.confidence / 2
    if (quality > score) {
      best = phases
      score = quality
    }
  }
  return best
}

export function swim(input: AnalysisInput): Report {
  const { phases, frames } = input
  const keys: KeyFrame[] = []
  for (const phase of Object.keys(labels) as Phase[]) {
    const index = phases[phase]
    if (index !== undefined && frames[index]) keys.push({ phase, index, label: labels[phase] })
  }

  const trunk = measure(input, phases.entry, ['hip', 'shoulder'],
    (hip, shoulder) => tilt(hip, shoulder, input, input.horizon))
  const elbow = measure(input, phases.catch, ['elbow', 'wrist'],
    (elbow, wrist) => offset(input, elbow, wrist).down)
  const lift = headLift(input, phases.breath)
  const pull = measure(input, phases.pull, ['shoulder', 'elbow', 'wrist'],
    (shoulder, elbow, wrist) => angle(shoulder, elbow, wrist, input))
  let knee: Pick<Metric, 'value' | 'confidence'> = missing
  frames.forEach((_, index) => {
    const sample = measure(input, index, ['hip', 'knee', 'ankle'],
      (hip, knee, ankle) => angle(hip, knee, ankle, input))
    if (sample.value !== null && (knee.value === null || sample.value < knee.value)) knee = sample
  })

  const metrics: Metric[] = [
    { id: 'trunk', label: 'Romphelling bij de insteek', unit: '°', ...trunk, target: '≤ 12°',
      source: trunkSource, verdict: trunk.value === null ? undefined
        : trunk.value <= 12 + 1e-8 ? 'good' : trunk.value <= 16 + 1e-8 ? 'warning' : 'critical' },
    { id: 'catch', label: 'Elleboog hoger dan pols bij de catch', unit: '', target: 'Ja',
      ...binary(elbow, value => value > 0, 'Ja', 'Nee') },
    { id: 'head', label: 'Hoofd bij de ademhaling', unit: '', target: 'In lijn',
      ...binary(lift, value => value <= alignedHeadTolerance, 'In lijn', 'Omhoog') },
    { id: 'pull', label: 'Ellebooghoek halverwege de doorhaal', unit: '°', ...pull },
    { id: 'kick', label: 'Kleinste kniehoek in de beenslag', unit: '°', ...knee },
    { id: 'rate', label: 'Slagen per minuut', unit: 'spm', ...rate(strokes(input).peaks) },
  ]
  const tips: string[] = []
  if (metrics[0].verdict === 'critical') tips.push('Je heupen zakken. Probeer ze dichter bij de waterlijn te houden.')
  if (metrics[0].verdict === 'warning') tips.push('Je romp kan vlakker. Strek je iets meer uit bij de insteek.')
  if (metrics[1].verdict === 'warning') tips.push('Houd je elleboog bij de catch hoger dan je pols.')
  if (metrics[2].verdict === 'warning') tips.push('Draai je hoofd mee met je romp bij het ademen, zonder het op te tillen.')
  return { keys, tips, metrics, issues: [] }
}

function binary(sample: Pick<Metric, 'value' | 'confidence'>, predicate: (value: number) => boolean,
  yes: string, no: string): Pick<Metric, 'value' | 'confidence' | 'text' | 'verdict'> {
  if (sample.value === null) return missing
  const good = predicate(sample.value)
  return { ...sample, value: Number(good), text: good ? yes : no,
    verdict: good ? 'good' : 'warning' }
}
