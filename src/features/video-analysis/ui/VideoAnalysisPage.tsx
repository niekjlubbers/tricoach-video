import { History, Saved, type SaveEntry } from './History'
import { IndexedHistoryStore, type HistoryEntry, type HistoryStore } from '../storage/history'
import { Live } from './Live'
import { Result } from './Result'
import { useEffect, useState } from 'react'
import { ArrowLeft, Moon, ShieldCheck, Sun } from 'lucide-react'
import type { AnalysisInput, Settings } from '../domain/types'
import type { AssetPaths } from '../pose/estimator'
import { Home } from './Home'
import { Upload } from './Upload'

export type VideoAnalysisProps = AssetPaths & { historyStore?: HistoryStore }

export function VideoAnalysisPage({ historyStore, ...paths }: VideoAnalysisProps) {
  const [storage] = useState(() => historyStore ?? new IndexedHistoryStore())
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [opened, setOpened] = useState<HistoryEntry>()
  const [savedId, setSavedId] = useState<string>()
  const [storageError, setStorageError] = useState('')
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  const [settings, setSettings] = useState<Settings>({ sport: 'bike', intense: false, comfort: false })
  const [live, setLive] = useState(false)
  const [duration, setDuration] = useState<number>()
  const [url, setUrl] = useState('')
  const [input, setInput] = useState<AnalysisInput>()
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  useEffect(() => {
    storage.list().then(setEntries).catch(() => setStorageError('Lokale geschiedenis is niet beschikbaar.'))
  }, [storage])

  const save: SaveEntry = async entry => {
    await storage.put(entry)
    setSavedId(entry.id)
    setEntries(current => [entry, ...current.filter(item => entry.id !== item.id)])
    setStorageError('')
  }
  async function remove(id: string) {
    try {
      await storage.remove(id)
      setEntries(current => current.filter(item => item.id !== id))
    } catch {
      setStorageError('Verwijderen is niet gelukt.')
    }
  }

  function home() {
    setOpened(undefined)
    setSavedId(undefined)
    setLive(false)
    setDuration(undefined)
    setInput(undefined)
    setUrl('')
  }

  function screen() {
    if (opened) {
      const previous = entries.find(entry => entry.date < opened.date && entry.settings.sport === opened.settings.sport)
      return <Saved entry={opened} previous={previous?.report} />
    }
    if (live) return <Live sport={settings.sport} paths={paths} finish={(blob, length) => {
      setLive(false)
      setDuration(length)
      setUrl(URL.createObjectURL(blob))
    }} />
    if (!url) return <>
      <Home live={() => setLive(true)} settings={settings} change={setSettings} upload={file => setUrl(URL.createObjectURL(file))} />
      {storageError && <p role="alert">{storageError}</p>}
      <History entries={entries} open={setOpened} remove={remove} />
    </>
    if (!input) return <Upload recordedDuration={duration} settings={settings} url={url} paths={paths} finish={setInput} />
    const previous = entries.find(entry => entry.id !== savedId && entry.settings.sport === settings.sport)
    return <Result url={url} initial={input} previous={previous?.report} save={save} />
  }

  return <div className="tri" data-theme={dark ? 'dark' : 'light'} data-sport={settings.sport}>
    <header>
      <div className="wrap flex items-center justify-between">
        <button className="brand" onClick={home} aria-label="TriCoach start">
          <svg viewBox="0 0 42 32" width="38" aria-hidden="true">
            <path fill="var(--bike)" d="M1 28 14 4h8L9 28Z" />
            <path fill="var(--swim)" d="M13 28 26 4h8L21 28Z" />
            <path fill="currentColor" d="m25 28 9-16 5 9-4 7Z" />
          </svg>TriCoach
        </button>
        <div className="flex items-center gap-4">
          <span className="privacy"><ShieldCheck size={17} />Alleen op dit apparaat</span>
          <button className="iconBtn" aria-label={dark ? 'Licht thema' : 'Donker thema'} onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </div>
    </header>
    <main className="wrap">
      {(url || live || opened) && <button className="back" onClick={home}><ArrowLeft />Terug naar start</button>}
      {screen()}
    </main>
  </div>
}
