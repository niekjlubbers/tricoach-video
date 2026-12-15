import { useEffect, useRef, useState } from 'react'
import { Bike, Check, ChevronRight, History as Clock, Save, Trash2, Waves } from 'lucide-react'
import { stills } from '../capture/stills'
import { historyEntry, type HistoryEntry } from '../storage/history'
import type { AnalysisInput, Report } from '../domain/types'
import { Measurements, Tips } from './ReportView'

const date = new Intl.DateTimeFormat('nl-NL', { dateStyle: 'medium', timeStyle: 'short' })

type ListProps = {
  entries: HistoryEntry[]
  open: (entry: HistoryEntry) => void
  remove: (id: string) => void
}

export function History({ entries, open, remove }: ListProps) {
  return <section className="history">
    <h2>Geschiedenis</h2>
    {!entries.length ? <div className="empty">
      <span><Clock size={26} /></span>
      <div><h3>Nog geen analyses</h3>
        <p>Je bewaarde analyses verschijnen hier.</p></div>
    </div> :
      <ul>{entries.map(entry => {
        const bike = entry.settings.sport === 'bike'
        return <li key={entry.id} className="entry">
          <button onClick={() => open(entry)}>
            <span className={bike ? 'text-bike' : 'text-swim'}>{bike ? <Bike /> : <Waves />}</span>
            <span>{bike ? 'Bikefit' : 'Borstcrawl'}<small>{date.format(entry.date)}</small></span>
            <ChevronRight className="ml-auto shrink-0" size={18} />
          </button>
          <button className="iconBtn" aria-label="Analyse verwijderen"
            onClick={() => { if (confirm('Deze analyse en de sleutelframes verwijderen?')) remove(entry.id) }}>
            <Trash2 />
          </button>
        </li>
      })}</ul>}
    <p className="local">Alleen op dit apparaat · Je video's worden niet opgeslagen.</p>
  </section>
}

export function Saved({ entry, previous }: { entry: HistoryEntry; previous?: Report }) {
  return <div className="stack">
    <h1>{entry.settings.sport === 'bike' ? 'Bikefit' : 'Borstcrawl'}</h1>
    <p>{date.format(entry.date)} · {entry.side === 'left' ? 'Links' : 'Rechts'} · {entry.speed}×
      {entry.settings.sport === 'bike' && <> · {entry.settings.intense ? 'Hoog' : 'Rustig'} · {entry.settings.comfort ? 'Comfortabel' : 'Sportief'}</>}</p>
    <Tips report={entry.report} />
    {!!entry.images.length && <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {entry.images.map(image => <figure key={image.index}>
        <img className="rounded-xl" src={image.jpeg} alt={image.label} />
        <figcaption className="text-ink-2 mt-1">{image.label}</figcaption>
      </figure>)}
    </div>}
    <p className="text-ink-2">Horizon {entry.horizon.toFixed(1)}° · Beelden met correcties: {entry.corrections.length}</p>
    <Measurements report={entry.report} previous={previous} />
  </div>
}

export type SaveEntry = (entry: HistoryEntry) => Promise<void>

export function SaveAnalysis({ save, input, report, url }: {
  save: SaveEntry; input: AnalysisInput; report: Report; url: string
}) {
  const [identity] = useState(() => ({ id: crypto.getRandomValues(new Uint32Array(4)).join("-"), date: Date.now() }))
  const [saved, setSaved] = useState<AnalysisInput>()
  const [busy, setBusy] = useState(false)
  const [warning, setWarning] = useState('')
  const job = useRef<AbortController | null>(null)
  useEffect(() => () => job.current?.abort(), [])

  async function store() {
    const controller = new AbortController()
    job.current = controller
    setBusy(true)
    setWarning('')
    try {
      void navigator.storage?.persist?.().catch(() => false)
      const images = await stills(url, input, report.keys, controller.signal).catch(() => [])
      controller.signal.throwIfAborted()
      await save(historyEntry(identity.id, identity.date, input, report, images))
      setSaved(input)
      if (!images.length && report.keys.length) setWarning('De metingen zijn bewaard zonder afbeeldingen.')
    } catch {
      setWarning('Bewaren is mislukt. Controleer de vrije ruimte en de opslagrechten van je browser.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <button className="btn primary" onClick={store} disabled={busy || saved === input}>
      {saved === input ? <Check /> : <Save />}
      {busy ? 'Bewaren…' : saved === input ? 'Bewaard op dit apparaat' : saved ? 'Wijzigingen bewaren' : 'Analyse bewaren'}
    </button>
    {warning && <p role="alert">{warning}</p>}
  </>
}
