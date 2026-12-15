# Working in this repository

- Use Node 22 from `.nvmrc` and `npm ci`. Keep exact package pins and the lockfile. Run `npm run dev` to provision missing local assets and start Vite. Run `npm run assets` explicitly before deployment.
- Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` without requiring the model.
- Keep the public entry at `src/features/video-analysis/index.ts`. Use pure, DOM-free `domain/` math, `pose/` for PoseEstimator and MediaPipe, `capture/` for media, `storage/` for HistoryStore and IndexedDB, and `ui/` for React. Follow the installed vision.d.ts.
- Use Dutch UI and English code, comments, commits and docs. Keep TypeScript strict, mobile-first themes, no router, global state or UI library.
- Only side-view stationary bike fit and front crawl. No medical advice, other sports, front views, 3D or PDF. Use pixel angles, visibility ≥ 0.5, 30 Hz paused seeking, quality gates and 10+ complete cycling revolutions. Stop every camera track before decoding a recording (WebKit 321693).
- Keep inference and storage local. No external runtime requests, accounts, keys, paid services or backend. Preserve the production CSP. Never commit photos, videos or pose models. Store at most five JPEG keyframes per analysis, never a whole video.
