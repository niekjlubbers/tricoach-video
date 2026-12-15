import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const source = 'node_modules/@mediapipe/tasks-vision/wasm'
const target = 'public/mediapipe/wasm'
const model = 'public/mediapipe/pose_landmarker_full.task'
const url = 'https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full/resolve/main/pose_landmarker_full.task'
const dev = process.argv.includes('--if-missing')

function isTask(file) {
  if (!existsSync(file)) return false
  // The task is a ZIP bundle, sometimes preceded by alignment padding.
  const buffer = readFileSync(file)
  return buffer.includes(Buffer.from([0x50, 0x4b, 0x03, 0x04])) &&
    buffer.includes('pose_detector.tflite') && buffer.includes('pose_landmarks_detector.tflite')
}

mkdirSync(target, { recursive: true })
const files = readdirSync(source).filter(name => /\.(wasm|js)$/.test(name))
if (!files.some(name => name.endsWith('.wasm'))) throw new Error('Missing MediaPipe WASM runtime')
for (const name of files) {
  const out = join(target, name)
  if (!dev || !existsSync(out)) copyFileSync(join(source, name), out)
}
if (!isTask(model)) {
  const tmp = model + '.' + process.pid + '.part'
  try {
    // curl uses the host trust store and proxy settings, including on Node 22.
    execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--proto', '=https',
      '--max-time', '120', '--connect-timeout', '15', '--output', tmp, url], { stdio: 'inherit' })
    if (!isTask(tmp)) throw new Error('The response is not a Pose Landmarker task bundle.')
    renameSync(tmp, model)
  } catch (error) {
    console.error('Full pose model unavailable. Check access to Hugging Face and run npm run assets again.', error.message)
    if (!dev) process.exitCode = 1
  } finally {
    rmSync(tmp, { force: true })
  }
}
