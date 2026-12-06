# Creative Studio

A motion graphics studio in the browser. Describe a video, get animated scenes, edit them on a timeline, and export a real MP4 or WebM.

**Live:** https://k4-creative-studio.vercel.app

## What it does

- **Prompt to scenes**: write a topic or a few sentences and get a full draft. Numbers become counters, lists become bullet scenes, quotes get a typewriter.
- **Seven animated layouts**: Title, Kinetic, Split, Stat, List, Quote and Outro, each in six gradient palettes.
- **Editor**: live preview, a timeline with drag-to-resize scenes, transitions (cut, fade, slide, zoom), text size, per-scene palettes, and undo/redo.
- **Script view**: edit the voiceover line for each scene, rebuild the whole project from pasted text, and hear it read aloud with your device's voices.
- **Music**: an ambient or pulse track generated with Web Audio, mixed into previews and exports.
- **Export**: MP4 or WebM at 720p or 1080p, 30 or 60 fps, plus PNG stills of any frame.
- **Share links**: the whole project is compressed into the link's `#hash`, so nothing is uploaded. Anyone with the link can watch it and remix it.
- **Quick create**: one line in, up to four animated cards out.
- Projects save in the browser (localStorage). Back up and restore them as JSON in Settings.

Everything runs on the client. There is no server and no API key.

## Run it locally

```bash
npm install
npm run dev
```

`npm run build` makes a production build in `dist/`, and `npm run typecheck` checks the types.

## How it's built

React 18, React Router 7, Tailwind CSS 4 and Vite. Scenes are drawn on a 2D canvas by `src/app/lib/render.ts`, and exports record that canvas with `MediaRecorder`.

Designed and built by [Keshaw Singh](https://www.keshawsingh.com).
