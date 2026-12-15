import { createRoot } from 'react-dom/client'
import { VideoAnalysisPage } from './features/video-analysis'
import './style.css'

createRoot(document.getElementById('root')!).render(
  <VideoAnalysisPage wasmPath="./mediapipe/wasm" modelPath="./mediapipe/pose_landmarker_full.task" />,
)
