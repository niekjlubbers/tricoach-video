import { bike } from './bike'
import { quality } from './quality'
import { swim } from './swim'
import type { AnalysisInput, Report } from './types'

export function analyze(input: AnalysisInput): Report {
  const issues = quality(input)
  const report = input.settings.sport === 'bike' ? bike(input) : swim(input)
  issues.push(...report.issues)
  if (!issues.length) return report
  return {
    ...report, issues, tips: [],
    metrics: report.metrics.map(metric => ({ ...metric, verdict: undefined })),
  }
}
