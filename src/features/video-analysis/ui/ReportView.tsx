import { CircleCheck, Lightbulb, ScanLine } from 'lucide-react'
import type { Metric, Report, Verdict } from '../domain/types'
import './report.css'

const verdicts: Record<Verdict, string> = {
  good: 'Goed', warning: 'Kan beter', critical: 'Heupen zakken', borderline: 'Grensgeval',
}

export function Tips({ report }: { report: Report }) {
  const blocked = report.issues.length > 0
  const messages = blocked ? report.issues : report.tips
  const complete = report.metrics.some(m => m.target) &&
    report.metrics.every(m => !m.target || m.verdict === 'good')
  const Icon = blocked ? ScanLine : complete ? CircleCheck : Lightbulb
  return <section className="panel reportTips">
    <h2 className="flex items-center gap-2">
      <Icon aria-hidden="true" />
      {blocked ? 'Nog geen oordeel' : messages.length ? 'Verbeterpunten' : complete ? 'Goed bezig' : 'Nog niet compleet'}
    </h2>
    {messages.length ? <ul>
      {messages.slice(0, 3).map(message => <li key={message}>{message}</li>)}
    </ul> : <p className="mt-2">{complete
      ? 'Alle beoordeelde metingen vallen binnen je streefgebied.'
      : 'Kies de sleutelframes en vul ontbrekende punten aan voor een oordeel.'}</p>}
  </section>
}

const decimal = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 })
function format(value: number, unit: string) {
  return decimal.format(value) + (unit === '°' ? unit : ' ' + unit)
}

function difference(current: Metric, previous?: Metric) {
  if (current.value === null || previous?.value == null) return '—'
  if (current.text) return current.text === previous.text ? 'Gelijk' : `${previous.text} → ${current.text}`
  const delta = current.value - previous.value
  if (Math.abs(delta) < 0.05) return 'Gelijk'
  return (delta > 0 ? '+' : '') + format(delta, current.unit)
}

function Reading({ metric, previous, blocked }: { metric: Metric; previous?: Metric; blocked: boolean }) {
  const available = metric.value !== null
  const verdict = available && !blocked ? metric.verdict : undefined
  return <article className="panel reading">
    <h3>{metric.label}</h3>
    <div className="readingValue">
      {metric.value === null ? <span className="text-ink-2">Niet gemeten</span>
        : <strong>{metric.text ?? format(metric.value, metric.unit)}</strong>}
      {verdict ? <span className="verdict" data-verdict={verdict}>{verdicts[verdict]}</span>
        : available && <span className="text-sm text-ink-2">Geen oordeel</span>}
    </div>
    <dl>
      {metric.target && <div><dt>Streefgebied</dt><dd>{metric.target}</dd></div>}
      {metric.spread !== undefined && <div><dt>Spreiding</dt><dd>{format(metric.spread, metric.unit)}</dd></div>}
      <div><dt>Betrouwbaarheid</dt><dd>{metric.manual ? 'Handmatig' : available ? `${Math.round(metric.confidence * 100)}%` : '—'}</dd></div>
      <div><dt>Verschil met vorige</dt><dd>{difference(metric, previous)}</dd></div>
    </dl>
  </article>
}

export function Measurements({ report, previous }: { report: Report; previous?: Report }) {
  const { metrics, cycles } = report
  const sources = [...new Set(metrics.map(m => m.source).filter(Boolean))]
  return <section className="stack">
    <div>
      <h2>Metingen</h2>
      {cycles !== undefined && <p className="mt-1 text-ink-2">
        {metrics.length ? 'Mediaan en spreiding over ' : ''}{cycles} volledige {cycles === 1 ? 'omwenteling' : 'omwentelingen'}
      </p>}
    </div>
    {metrics.length > 0 && <>
      <div className="readings">
        {metrics.map(m => <Reading key={m.id} metric={m} blocked={report.issues.length > 0}
          previous={previous?.metrics.find(p => p.id === m.id)} />)}
      </div>
      <details className="readingNotes">
        <summary>Uitleg en bronnen</summary>
        <p>Betrouwbaarheid is een schatting op basis van de zichtbaarheid van de meetpunten.
          Het percentage zegt niets over de nauwkeurigheid van handmatig geplaatste punten.</p>
        <p>Het verschil is berekend ten opzichte van je vorige analyse van dezelfde sport.
          Een streepje betekent dat er geen vergelijking mogelijk is.</p>
        {cycles !== undefined && <p>De mediaan is de middelste waarde. De spreiding is het verschil tussen
          het 75e en het 25e percentiel. Binnen 3° van een grens is de uitkomst een grensgeval.</p>}
        {sources.map(source => {
          const labels = metrics.filter(m => m.source === source).map(m => m.label)
          const reference = cycles === undefined ? 'Costa (2025), vuistregel'
            : source === metrics.find(m => m.id === 'knee')?.source ? 'Swart & Holliday (2019)' : 'Burt (2014), ervaringsregel'
          return <p key={source}><strong>{labels.join(' en ')}</strong> · {reference}<br />{source}</p>
        })}
      </details>
    </>}
  </section>
}
