import { useRef } from 'react'
import { Check, Upload as UploadIcon, Video } from 'lucide-react'
import type { Settings } from '../domain/types'
import { SportArt } from './SportArt'

type Props = { live: () => void; settings: Settings; change: (next: Settings) => void; upload: (file: File) => void }

export function Home({ live, settings, change, upload }: Props) {
  const file = useRef<HTMLInputElement>(null)
  return <>
    <h1>Nieuwe analyse</h1>
    <p className="intro">Kies je sport en hoe je wilt filmen.</p>
    <div className="sports" role="group" aria-label="Sport">
      {(['bike', 'swim'] as const).map(sport => {
        const bike = sport === 'bike'
        const selected = settings.sport === sport
        return <button key={sport} className={`sport ${sport}`} aria-pressed={selected}
          onClick={() => change({ ...settings, sport })}>
          <SportArt bike={bike} />
          <span className="radio">{selected && <Check size={16} strokeWidth={3.5} />}</span>
          <span className="sportText"><strong>{bike ? 'Bikefit' : 'Zwemmen'}</strong>
            <span>{bike ? 'Op de trainer' : 'Borstcrawl'}</span>
          </span>
        </button>
      })}
    </div>
    {settings.sport === 'bike' ? <div className="preferences">
      {(['intense', 'comfort'] as const).map(key =>
        <div className="pref" key={key} role="group" aria-label={key === 'intense' ? 'Intensiteit' : 'Houding'}>
          <span>{key === 'intense' ? 'Intensiteit' : 'Houding'}</span>
          <div className="switch">
            {(key === 'intense' ? ['Rustig', 'Hoog'] : ['Sportief', 'Comfortabel']).map((option, i) =>
              <button key={option} aria-pressed={settings[key] === !!i} onClick={() => change({ ...settings, [key]: !!i })}>
                {option}
              </button>)}
          </div>
        </div>)}
    </div> : <p className="note">Film de hele zwemmer van opzij, boven of onder water, op ongeveer 5 meter afstand.</p>}
    <div className="actions">
      <button className="btn primary" onClick={live}><Video />Live starten</button>
      <button className="btn" onClick={() => file.current?.click()}><UploadIcon />Video uploaden</button>
      <input ref={file} type="file" hidden accept="video/*,.mov,.mp4,.m4v,.webm" onChange={e => {
        const chosen = e.target.files?.[0]
        if (chosen) upload(chosen)
        e.target.value = ''
      }} />
    </div>
  </>
}
