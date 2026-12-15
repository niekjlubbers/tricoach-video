# tricoach-video

A Dutch, browser-only bike fit and front crawl video analyser. It works with a camera or a local file. Video stays on the device. There is no backend, account, API key or hosted inference service.

## Run

Use Node 22 (the patch is pinned in `.nvmrc`), npm and curl. From the repository root:

```sh
nvm use
npm ci
npm run dev
```

Open the address printed by Vite. Use localhost for the MacBook camera or HTTPS on the iPhone. Plain HTTP on a LAN address does not grant camera access. Use Safari on iPhone and Chrome on macOS.

The dev command automatically prepares missing assets. `npm run assets` copies the pinned MediaPipe JS/WASM loaders from `node_modules` and downloads the full [Pose Landmarker task](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Full/resolve/main/pose_landmarker_full.task) to `public/mediapipe/`. Only this setup step needs access to Hugging Face and its file redirects. If it fails, retry on a network with access. Development still starts and manual swim marking works. Automatic tracking needs the local model. No model or private footage belongs in Git.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

The first four commands work without the model. For a functional production deployment run `npm run assets` **before** building. In GitHub Pages settings select GitHub Actions. Pull requests run the four checks. Pushes to main build and deploy the static site with the local assets. Deployment fails if the model is missing. The Vite base is relative.

## Film and analyse

- **Both sports** — Keep the camera steady, level and perpendicular to the direction of motion. Include the whole body, from head to feet, with room on all sides. Use good light, avoid occlusion and film one person.
- **Bikefit** — Ride on a stationary trainer with hands on the hoods. Set the camera at saddle height, 3–4 metres away. Choose easy or high intensity and a sporty or comfortable posture. Keep the visible ankle in view for at least ten complete turns. Allow an extra turn on either side.
- **Zwemmen** — Film front crawl from the side, about 5 metres away, above or below water. Include several strokes and a breath. Keep the waterline visible. Avoid spray and reflections where possible.
- **Live starten** — Choose a camera. Phones prefer the rear camera. Start the 10-second countdown and keep the tab active through the 30-second silent recording. The app releases the camera before opening the clip and starts the same analysis used for uploads.
- **Video uploaden** — Choose a local MP4 or MOV. The native browser decoder handles orientation and codecs. HEVC needs device/browser support. Try Safari or a locally converted H.264 file if decoding fails. Select up to 30 seconds of recorded video. Choose 1× for ordinary footage or 4×/8× for footage already slowed by that factor. This corrects time-based rates.
- **Resultaat** — Check the selected side, move by one 30 Hz sample at a time, choose a keyframe, drag a joint or select its name and tap the video. Align the dashed guide with the horizon or waterline. Adjustments recalculate the report immediately.
- **Manual swimming** — Use *Zelf vier momenten markeren* or replace proposed moments after analysis. For each phase choose the phase, seek to the correct frame, then select *Gebruik beeld*. Mark shoulder and hip at entry, elbow and wrist at catch, shoulder/elbow/wrist halfway through the pull, and ear/shoulder/hip when breathing. If detection failed, confirm the side view and framing yourself. Optional hip/knee/ankle points contribute to the kick angle. Stroke rate needs repeated detected cycles.

## Interpretation

Angles use actual video pixel distances. Visibility below 0.5 is excluded. Camera obliqueness, clipping and landmark coverage checks are estimates. They cannot prove camera calibration or visibility through water. Low quality suppresses verdicts and recommendations. Automatic swim phase and breath suggestions need visual review. The head check flags an ear more than 10% of the torso length above its extended axis. Stroke rate counts both arms from successive extensions on the selected side.

Cycling uses ankle extrema, quadratic sub-frame interpolation, the median and interquartile range. A reading within 3° of a limit is borderline. Adjust saddle height by at most 5 mm per trial, then film again. These are coaching cues only. The app provides no diagnosis or injury advice.

- [Swart & Holliday, 2019](https://pubmed.ncbi.nlm.nih.gov/31834181/) — knee flexion at bottom dead centre.
- [Burt, 2014, cited here](https://pmc.ncbi.nlm.nih.gov/articles/PMC9219349/) — practical trunk and elbow ranges.
- [Costa, 2025](https://mdpi.com/2076-3417/15/12/6676) — basis for the swim inclination rule of thumb.

## Local history and privacy

Choose *Analyse bewaren* and save again after changes. IndexedDB stores the date, sport, settings, measurements, advice, manual corrections and up to five small JPEGs per entry. Full videos and the automatic frame sequence stay out of storage. Previous comparisons use the last saved analysis of the same sport on this origin. Delete an entry with its trash icon.

Safari can evict site data after seven days without use. The app requests persistent storage when saving. The browser can deny it or clear data later. In iPhone Safari use Share → Add to Home Screen. In Chrome use the install option in the address bar or menu. Installation does not guarantee data retention or offline access.

See [integration instructions](docs/INTEGRATION.md) for module boundaries, assets and security policy.
