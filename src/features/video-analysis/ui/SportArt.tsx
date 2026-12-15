function Wheel({ x }: { x: number }) {
  return <g transform={`translate(${x} 195)`}>
    <circle r="66" fill="none" stroke="#20252c" strokeWidth="9" />
    <circle r="61" fill="none" stroke="#68717a" />
    {Array.from({ length: 12 }, (_, i) =>
      <path key={i} d="M0 0 8 -61" transform={`rotate(${30 * i})`} stroke="#42454c" opacity=".56" />)}
    <circle r="5" fill="#303641" />
  </g>
}

function Cyclist() {
  return <>
    <path d="M4 219h134L7 225zm56-72 143 2-181 6zM-9 94l131-2-95 5zM42 124l115-6-4 5Z" fill="#f08b54" />
    <Wheel x={104} /><Wheel x={300} />
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path stroke="#20252c" strokeWidth="8" d="m175 196 -17 -40h-6m114-39 9-19 23-2q19 2 8 21l-9 3M162 144l-13-42" />
      <path stroke="#c8431b" strokeWidth="6" d="m104 195 55-70 16 71z" />
      <path stroke="#ed5a24" strokeWidth="10" d="M175 196l-16-71 109-7 7 16-100 62" />
      <path stroke="#303039" strokeWidth="6" d="m275 134 25 61M128 102h43" />
      <path stroke="#2b2c34" strokeWidth="2" d="m104 188 71-8a16 16 0 0 1 0 32l-71-10Z" />
      <circle cx="175" cy="196" r="12" strokeWidth="7" stroke="#31363e" />
      <path stroke="#30333b" strokeWidth="7" d="m175 196 12 37h11" />
    </g>
    <path fill="#af4c2d" d="M138 80q36-5 73 11l19 7q5 8-12 18l-55 34-12-7 45-38-50 6Z" />
    <path fill="#23252d" d="M149 139q9 9 24 13l4 7-39-1-2-7Z" />
    <path fill="#e98453" d="m180 113 36 17q9 4 2 17l-9 32-23 43-12-5q13-40 19-66l-29-19Z" />
    <path fill="#fff8eb" d="m184 181 20 7-18 34-15-6Z" />
    <path fill="#212534" d="M174 211q9 7 15 5l16 10q6 9-7 8l-30-8Z" />
    <path fill="#191d27" d="M131 73q-19 26 8 36l38 25 22-27-32-22-2-19Z" />
    <path fill="#303848" d="m126 86 13 3 49 30-11 15-44-27q-11-6-7-21Z" />
    <path fill="#ed8859" d="m216 46 24-19 29 4-1 14-6 2-8 13-17-6-5 7Z" />
    <path fill="#bc492a" d="m218 42 21 2 9 14-12-4-11 10Z" />
    <path fill="#202735" d="M231 34q-5-21 13-23 24-4 31 18l-18 1-9 10Z" />
    <path fill="#fdf7ed" d="M216 25Q236 2 255 9q18 4 21 18l-23 1-10 9Z" />
    <path fill="#2e3340" d="m223 23 31 1-23-8 21 3-8-7 21 11-12 3ZM249 31l25-2-7 12-8-1Z" />
    <path fill="#ff6d26" d="M126 75q14-23 64-39 27-11 42 4l9 16-45 15-30 26Z" />
    <path fill="#da4018" d="m126 75 53-9 48-23 12 11-42 18-31 25Z" />
    <path fill="#ff9d50" d="m144 57 38-18 15-4-30 18Z" />
    <path fill="#f69562" d="m226 66 19-9 16 29 34 6 7-4q10 3 10 11l-7 5-15-3-40-2Z" />
    <path fill="#f65d1e" d="M211 50q1-21 23-11l16 23-25 13Z" />
    <path fill="#1e2431" d="m289 90 9-4q17 2 15 15l-10 5-14-5Z" />
    <path fill="none" d="M145 87 208 139 180 218M145 87 225 48 256 92 298 97" stroke="#fff" strokeWidth="2" />
    <path fill="none" d="M186 121Q166 139 198 165" stroke="#fff" strokeWidth="2" strokeDasharray="3 4" />
    {[[145,87],[208,139],[180,218],[225,48],[256,92],[298,97]].map(([x,y]) =>
      <circle key={x} cx={x} cy={y} r="5" stroke="white" strokeWidth="2.5" fill="#ed5a24" />)}
  </>
}

function Swimmer() {
  return <>
    <path fill="#77bced" d="M-290 208Q-205 190-135 199T-46 149q63-31 142-6t110 10q60-24 124-8l88-11v139H-290Z" />
    <path fill="#286dc6" d="M-290 221Q-160 191-112 205T-32 167q83-13 122-5 86 20 155 3l153-16v110H-290Z" />
    <path fill="#d16741" d="m121 147-69 7-84 31 4 9 84-13 77-5Z" />
    <path fill="#ef9564" d="M131 150 42 127 -17 132 -64 157 -45 161 -9 147 46 150 115 175Z" />
    <path fill="#1a263b" d="m71 132 74 6 6 40-81-2 8-18Z" />
    <path fill="#34405b" d="m78 158 64 5-9 9-63 4Z" />
    <path fill="#ef905e" d="M132 138q44-12 65-27l28 2 25 18 40-4 60-8 29 3 10 8-38 1-53 14-55 14-55 12-56 5Z" />
    <path fill="#b94d32" d="m132 154 54-7 38-26 24 10 46-4-17 7-25 15-48 19-70 11Z" />
    <path fill="#e78654" d="m221 120 23-18 25 3 5 21-6 4-3 10-15 1Z" />
    <path fill="#192b46" d="M231 111q6-25 32-17 18 6 14 26l-22-4-6-6-6 7Z" />
    <path fill="#126bdd" d="M233 108q1-18 23-18t24 24l-23-6Z" />
    <path fill="#1e2b45" d="m251 113 29 7-10 10Z" />
    <path fill="#f6a16a" d="M222 129q-20 13-35-5l-28-59-8 1-44 20-17 20-13 5 9-28 15-10 58-37q8-3 16 6l37 51Z" />
    <path fill="#dd7247" d="m192 121-29-62-26 7 29-16Z" />
    <path fill="none" d="m127 155 80-39-43-65-65 32M207 116l45-5" stroke="white" strokeWidth="2" />
    <path fill="none" d="M139 64q10 23 38 8" stroke="#fff" strokeDasharray="3 4" strokeWidth="2" />
    {[[127,155],[207,116],[164,51],[99,83],[252,111]].map(([x,y]) =>
      <circle key={x} cx={x} cy={y} r="5" stroke="white" strokeWidth="2.5" fill="#2075cd" />)}
    <path fill="#68b9f6" d="M-250 234Q-150 224-70 160q77-23 160 6t144 8l65-21 94-10v125H-250Z" opacity=".7" />
    <path fill="#2e82d9" d="M-290 232Q-198 189-148 194C-117 197-85 153-70 153q70 0 151 25t151 5q89-34 180-28l-3 110H-70Z" />
    <path fill="#195ab9" d="M-290 238Q-233 193-175 220T-55 198q80-23 140 1t153-3q91-31 185-23v120H-290Z" />
    <path d="m-19 155 106 11-70-15ZM6 197l164 5-88 6Zm200-14 85-22 88-9-85 15Zm-1 46 138-34 79 2-94 9Z" fill="#a3dbfa" />
    <path fill="#fff" d="m73 113-22-9 21 17-45-7 62 16Zm195 35 19-4 17-22-8 17 32-5ZM40 174l86 9 72-1-62 10Zm217 17 64-17-24 10Z" />
    <g fill="white">{[[54,94],[62,82],[98,108],[289,114],[316,121],[234,158],[217,172],[45,113]].map(([x,y]) =>
      <circle key={x} cx={x} cy={y} r={x%4+2} />)}</g>
  </>
}

export function SportArt({ bike }: { bike: boolean }) {
  return <svg aria-hidden="true" className="art" viewBox="0 0 400 250">
    {bike ? <Cyclist /> : <Swimmer />}
  </svg>
}
