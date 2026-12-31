# waveform

A creator-first web app that turns audio into audiograms and short videos. Upload an episode, trim the moment, style the waveform and captions, and export an MP4 for TikTok, Reels, Shorts, X, LinkedIn and Spotify — all in the browser.

**Live:** https://waveform-audiograms.netlify.app

## Features

- **Trim** on a real waveform with drag or keyboard handles, playhead snapping, loop and zoom
- **Waveform** styles (bars, mirror, line, dots), colour, position, bar width, gap and sensitivity
- **Captions** in karaoke, block or minimal styles, timed from a pasted transcript and editable line by line
- **Background** templates (Signal, Studio, Paper, Neon), solid, gradient or blurred photo
- **Format** 9:16, 1:1 and 16:9
- **Brand kit** with artwork, colour, handle and caption font applied to every clip
- **MP4 export** with H.264 video and AAC audio (Opus where AAC isn't available), rendered by the same canvas renderer as the live preview

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · DM Sans / DM Mono · Radix primitives in shadcn/ui style · Phosphor icons · Zustand · IndexedDB (idb-keyval) · Web Audio · WebCodecs via [Mediabunny](https://mediabunny.dev)

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000. Use "Try a sample episode" to get going without your own audio.

## Deployment

WaveForm builds as a static export (`output: "export"`), so it needs no server. Netlify is linked to this repository: every push to `main` builds with `npm run build` and publishes `out/`, as set in `netlify.toml`.

## Notes on this preview

- Accounts, projects and uploaded audio are stored in this browser only (localStorage and IndexedDB). Nothing is uploaded.
- Google sign-in, platform connections and plan upgrades are simulated.
- Captions come from a pasted transcript and are spread evenly across the clip; there's no speech recognition yet.
- Export needs WebCodecs: a recent Chrome, Edge or Safari.

## Project layout

```
src/app            routes: landing, auth, onboarding, (app) dashboard + settings, editor/[id]
src/components     ui primitives, brand (logo, platform icons), app shell, editor panels
src/lib            store, audio decoding and peaks, captions, canvas renderer, MP4 export
```
