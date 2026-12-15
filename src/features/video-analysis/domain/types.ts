export type Sport = 'bike' | 'swim'
export type Side = 'left' | 'right'
export type Settings = { sport: Sport; intense: boolean; comfort: boolean }
export type Point = { x: number; y: number; visibility: number; manual?: boolean }
export type Pose = (Point | undefined)[]
export type Frame = { time: number; points: Pose }
export type Size = { width: number; height: number }
export type Phase = 'entry' | 'catch' | 'pull' | 'breath'
export type Phases = Partial<Record<Phase, number>>
export type AnalysisInput = Size & {
  frames: Frame[]
  settings: Settings
  side: Side
  horizon: number
  speed: number
  phases: Phases
  verifiedView?: boolean
}
export type Verdict = 'good' | 'warning' | 'critical' | 'borderline'
export type Metric = {
  id: string
  label: string
  value: number | null
  unit: string
  text?: string
  target?: string
  verdict?: Verdict
  confidence: number
  manual?: boolean
  spread?: number
  source?: string
}
export type KeyFrame = { index: number; label: string; phase?: Phase }
export type Report = {
  metrics: Metric[]
  tips: string[]
  issues: string[]
  keys: KeyFrame[]
  cycles?: number
}
