import { cycles, interpolate, quantile } from './cycles'
import { angle, joint, tilt, visible } from './geometry'
import type { AnalysisInput, Metric, Point, Report, Verdict } from './types'

const minimumCycles = 10
const swartHolliday = 'https://pubmed.ncbi.nlm.nih.gov/31834181/'
const burt = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9219349/'
type Range = [number, number]
type Sample = { value: number; confidence: number }
type JointName = Parameters<typeof joint>[0]

export function bikeVerdict(value: number, [low, high]: Range): Verdict {
  if (Math.min(Math.abs(value - low), Math.abs(value - high)) <= 3) return 'borderline'
  return value < low || value > high ? 'warning' : 'good'
}

export function saddleAdvice(value: number, range: Range): string | undefined {
  if (bikeVerdict(value, range) !== 'warning') return
  const direction = value > range[1] ? 'omhoog' : 'omlaag'
  return `Zet je zadel maximaal 5 mm ${direction} (ongeveer 2° verschil) en film daarna opnieuw.`
}

function summarize(id: string, label: string, samples: Sample[], total: number, range?: Range): Metric {
  const values = samples.map(s => s.value)
  const value = values.length >= minimumCycles ? quantile(values, 0.5) : null
  return {
    id, label, value, unit: id === 'cadence' ? 'rpm' : '°',
    confidence: value === null ? 0 : samples.reduce((sum, s) => sum + s.confidence, 0) / total,
    spread: value === null ? undefined : quantile(values, 0.75) - quantile(values, 0.25),
    target: range && `${range[0]}–${range[1]}°`,
    verdict: range && value !== null ? bikeVerdict(value, range) : undefined,
    source: range && (id === 'knee' ? swartHolliday : burt),
  }
}

export function bike(input: AnalysisInput): Report {
  const turns = cycles(input)
  const count = turns.length
  const keys = turns.flatMap(({ bottom, top }, i) => [
    { index: bottom.index, label: `Onderin ${i + 1}` },
    { index: top.index, label: `Bovenin ${i + 1}` },
  ])
  if (count < minimumCycles) {
    return {
      cycles: count, keys, metrics: [], tips: [],
      issues: ['Film minstens 10 volledige omwentelingen. Houd de enkel goed zichtbaar en trap gelijkmatig.'],
    }
  }

  function measure(
    phase: 'bottom' | 'top',
    names: JointName[],
    read: (...points: Point[]) => number,
  ): Sample[] {
    return turns.flatMap(turn => {
      const points = names.map(name => interpolate(input, turn[phase], joint(name, input.side)))
      if (!points.every(visible)) return []
      const value = read(...points)
      const confidence = Math.min(...points.map(p => p.visibility))
      return Number.isFinite(value) ? [{ value, confidence }] : []
    })
  }

  const kneeRange: Range = input.settings.intense ? [30, 40] : [33, 43]
  const trunkRange: Range = input.settings.comfort ? [45, 55] : [30, 45]
  const internal = (a: Point, b: Point, c: Point) => angle(a, b, c, input)
  const flexion = (a: Point, b: Point, c: Point) => 180 - internal(a, b, c)
  const knee = summarize('knee', 'Kniebuiging onderin',
    measure('bottom', ['hip', 'knee', 'ankle'], flexion), count, kneeRange)
  const trunk = summarize('trunk', 'Romphoek',
    measure('bottom', ['hip', 'shoulder'], (a, b) => tilt(a, b, input, input.horizon)), count, trunkRange)
  const elbow = summarize('elbow', 'Elleboogbuiging',
    measure('bottom', ['shoulder', 'elbow', 'wrist'], flexion), count, [20, 30])
  const hip = summarize('hip', 'Heuphoek bovenin',
    measure('top', ['shoulder', 'hip', 'knee'], internal), count)
  const ankle = summarize('ankle', 'Enkelhoek onderin',
    measure('bottom', ['knee', 'ankle', 'toe'], internal), count)
  const cadence = summarize('cadence', 'Cadans', turns.map(({ bottom, top, period }) => ({
    value: 60 / period,
    confidence: Math.min(...[bottom, top].map(turn =>
      input.frames[turn.index].points[joint('ankle', input.side)]?.visibility ?? 0)),
  })), count)

  const tips: string[] = []
  const advice = knee.value !== null && saddleAdvice(knee.value, kneeRange)
  if (advice) tips.push(advice)
  if (trunk.verdict === 'warning' && trunk.value !== null) {
    tips.push(trunk.value < trunkRange[0] ? 'Probeer iets rechterop te zitten.' : 'Buig iets verder naar voren vanuit je heupen.')
  }
  if (elbow.verdict === 'warning' && elbow.value !== null) {
    tips.push(elbow.value < 20 ? 'Buig je ellebogen iets meer.' : 'Strek je ellebogen iets verder zonder ze op slot te zetten.')
  }
  if (!tips.length && [knee, trunk, elbow].some(m => m.verdict === 'borderline')) {
    tips.push('Een hoek ligt dicht bij de grens. Controleer de punten en film nog eens voordat je iets aanpast.')
  }
  if ([knee, trunk, elbow].some(m => m.value === null) && tips.length < 3) {
    tips.push('Voor een ontbrekende hoek zijn 10 goed zichtbare omwentelingen nodig. Controleer de punten in de sleutelframes.')
  }
  return { cycles: count, keys, tips, issues: [], metrics: [knee, trunk, elbow, hip, ankle, cadence] }
}
