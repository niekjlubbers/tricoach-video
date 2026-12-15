# Embedding in a Vite app

Copy `src/features/video-analysis/` as a unit. Only import its `index.ts`. The page owns its UI, camera, media URLs and analysis state. Mount it in a browser on a full page with a stable HTTPS origin.

## Dependencies and style

Use Node 22, TypeScript 5.9.3 in strict mode, Vite 7.3.7, Tailwind CSS 4.3.3 and its Vite plugin 4.3.3. Use the React and Tailwind Vite plugins as in the root Vite config. Exact runtime dependencies:

```sh
npm install --save-exact react@19.3.1 react-dom@19.3.1 lucide-react@0.577.0 @mediapipe/tasks-vision@1.4.0
```

Match the dev pins in `package.json` when bringing over the tests (Vitest 3.2.7, ESLint 9.39.5). The feature uses React JSX, ES2022, DOM and DOM.Iterable types. It needs no global store, router or UI framework.

In the host Tailwind entry stylesheet, import the theme after Tailwind. Ensure Tailwind scans the copied TSX files.

```css
@import "tailwindcss";
@import "./features/video-analysis/ui/theme.css";
```

Theme values live under `.tri`. The page starts from the OS colour preference and has a local theme switch. The report component imports its own scoped stylesheet.

## Assets and mount

Copy `scripts/assets.mjs`, the assets and predev scripts from `package.json`, and the media exclusions from `.gitignore`. Run `npm run assets` before building. Serve the JS and WASM loaders under `mediapipe/wasm/` and the full task under `mediapipe/`. The host can use another same-origin path. Use the actual site base when mounting under a nested client route.

```tsx
import { VideoAnalysisPage } from './features/video-analysis'

export function Analysis() {
  const root = new URL('/my-app/mediapipe/', window.location.origin)
  return <VideoAnalysisPage
    wasmPath={new URL('wasm', root).href}
    modelPath={new URL('pose_landmarker_full.task', root).href}
  />
}
```

For an isolated Vite page with `base: './'`, see `src/main.tsx`. Both path props are required. A custom local `historyStore` can implement the exported `HistoryStore` interface. Supply a stable instance at mount. By default the database is `tricoach-video` version 1, object store `analyses`, shared by all applications on the origin. Use a dedicated origin or a distinct local store if isolation is needed. Keep the optional app manifest and icons in the host shell, with start URL and scope relative to the deployment directory.

## Hosting and headers

Serve over HTTPS (localhost is allowed for development). Use `application/wasm` for WASM, JavaScript MIME types for loaders, `application/octet-stream` for the model and `application/manifest+json` for the web manifest. Exclude static asset paths from SPA rewrites. No API server, cross-origin requests, shared memory or COOP/COEP headers are required.

Set this policy on the document, as an HTTP response header or an early production meta tag as in `vite.config.ts`:

```text
Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'
```

The policy permits local WASM compilation, video object URLs and JPEG data URLs. It blocks MediaPipe usage reports. Keep external fonts, analytics and CDNs off this page. If the host requires different permissions, isolate the document. In development preserve `connect-src 'self'` and allow only the required local hot-reload connection. Avoid giving the camera to third parties. A suitable optional HTTP header is `Permissions-Policy: camera=(self), microphone=()`. A restrictive host or iframe policy must allow this page's camera.

## Checks after mounting

1. Run all four checks in the README. Confirm the asset files resolve from the intended base and the production document enforces the policy.
2. Test a portrait iPhone clip and the manual swimming flow, including storage, reload and deletion. Verify no video or analytics data leaves the browser.
3. Test camera selection on HTTPS, cancellation, the full timed recording and camera release before review on real Safari. Unmount the page when leaving the feature.
