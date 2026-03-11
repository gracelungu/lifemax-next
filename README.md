# LifeMax Next

Mobile-first Next.js port of the Swift `lifemaxing` app.

## Stack
- Next.js 14 + TypeScript + Tailwind
- Local state persistence via `localStorage`
- Optional Firebase Auth (Google) + Firestore sync

## Run
```bash
npm install
npm run dev
```

## Firebase (optional)
Create `.env.local` from `.env.example` and fill values.

If Firebase env vars are missing, app runs in local-only mode.

## Build
```bash
npm run lint
npm run build
```
