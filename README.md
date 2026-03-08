# CollabSheets

A lightweight, real-time collaborative spreadsheet built with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, and **Firebase Realtime Database**.

## Live Demo

[→ Deployed on Vercel](#) · [→ Demo Video](#)

---

## Features

| Feature | Status |
|---|---|
| Document dashboard (list, create, delete) | ✅ |
| Real-time sync across sessions | ✅ |
| Formula engine (SUM, AVERAGE, MIN, MAX, COUNT, IF, CONCAT, ROUND, ABS, SQRT, +−×÷, cell refs, ranges) | ✅ |
| Write-state indicator (saving / saved / error) | ✅ |
| Multi-user presence (avatars + active cell highlight) | ✅ |
| Google sign-in + anonymous (display-name) sign-in | ✅ |
| Cell formatting (bold, italic, text color, background color, alignment) | ✅ |
| Column resize (drag) | ✅ |
| Row resize (drag) | ✅ |
| Keyboard navigation (Arrow keys, Tab, Enter, Shift+Enter) | ✅ |
| Column reorder (drag) | ✅ |
| Export to CSV | ✅ |
| Export to XLSX | ✅ |
| Strict TypeScript — zero `ts-ignore` / `any` in production code | ✅ |
| Builds with zero errors/warnings | ✅ |

---

## Architecture

### State management strategy

State lives in three tiers:

1. **Firebase Realtime Database** — ground truth for all cell data, document metadata, and presence records. All writes go directly to Firebase; no intermediate cache layer.
2. **React component state** — ephemeral UI state: which cell is selected, what the formula bar shows, whether the title is being edited.
3. **Local optimistic updates** — the formula engine re-evaluates on every incoming Firebase snapshot (rather than on write), so every client always sees the same computed values regardless of write order.

### Real-time sync

- `subscribeToDocument` attaches an `onValue` listener to the document node. Firebase fans out changes to all connected clients within ~100ms.
- Each cell write is a targeted `update()` (not a full document `set()`), so writes are minimal and merging happens automatically on the server.
- **Conflict handling**: Firebase's last-write-wins is intentional for a spreadsheet. Unlike a text editor, cell writes are atomic and don't compose — the last person to press Enter wins. A future iteration could add cell-level locking via Firestore transactions.

### Formula engine

Hand-rolled recursive-descent parser in `src/lib/formula/engine.ts`. Chosen over a library dependency for three reasons:
1. Keeps the bundle small (the alternative, `formulajs`, adds ~200 kB).
2. Full control over error types and circular-reference detection.
3. The required function set is well-defined; a complete Excel-compatible engine is out of scope.

Supported: `SUM`, `AVERAGE`, `MIN`, `MAX`, `COUNT`, `IF`, `CONCAT`, `ROUND`, `ABS`, `SQRT`, cell references (`A1`), ranges (`A1:B10`), arithmetic, string concatenation (`&`), unary minus.

### Presence

Each client writes to `presence/{docId}/{uid}` with its active cell and a `lastSeen` timestamp. An `onDisconnect().remove()` hook cleans up on browser close. The subscriber filters records older than 30 s to handle edge cases (e.g. tab suspended without clean disconnect).

### App Router patterns

- All Firebase subscriptions happen in client components (`'use client'`).
- Server components are used for the shell layout only.
- Dynamic route params are typed via `Promise<{ id: string }>` and unwrapped with `use()` as recommended by Next.js 14.
- No `next/headers` or server actions — all persistence goes through the Firebase client SDK, which avoids the complexity of securing server-side Firebase Admin access for a prototype.

---

## Getting started

### Prerequisites

- Node.js ≥ 18
- A Firebase project with **Realtime Database** and **Authentication** enabled

### 1 – Clone and install

```bash
git clone https://github.com/your-org/collab-sheets.git
cd collab-sheets
npm install
```

### 2 – Configure Firebase

```bash
cp .env.example .env.local
# Fill in values from your Firebase console
```

Enable in Firebase console:
- **Authentication** → Sign-in method → Google + Anonymous
- **Realtime Database** → Create database (start in test mode, then apply the rules below)

### 3 – Apply database rules

Copy the contents of `firebase.rules.json` into your Firebase Realtime Database rules tab, or use the CLI:

```bash
firebase deploy --only database
```

### 4 – Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5 – Deploy to Vercel

```bash
vercel --prod
```

Set the same environment variables in your Vercel project settings.

---

## Project structure

```
src/
├── app/
│   ├── layout.tsx          # Root layout, AuthProvider
│   ├── page.tsx            # Redirect shell
│   ├── auth/page.tsx       # Sign-in page
│   ├── dashboard/page.tsx  # Document list
│   └── doc/[id]/page.tsx   # Editor
├── components/
│   ├── grid/Grid.tsx       # Main spreadsheet grid
│   ├── toolbar/
│   │   ├── Toolbar.tsx     # Formatting + export controls
│   │   └── FormulaBar.tsx  # Address box + formula input
│   ├── presence/
│   │   └── PresenceBar.tsx # Collaborator avatars
│   └── ui/
│       └── SyncIndicator.tsx
├── hooks/
│   ├── useDocument.ts      # Firebase doc subscription + write helpers
│   └── usePresence.ts      # Presence join / update / subscribe
├── lib/
│   ├── firebase/
│   │   ├── config.ts       # Firebase app init
│   │   ├── auth.ts         # Auth helpers
│   │   ├── db.ts           # Realtime DB operations
│   │   └── AuthContext.tsx # React auth context
│   ├── formula/
│   │   └── engine.ts       # Recursive-descent formula parser
│   └── export.ts           # CSV + XLSX export
└── types/
    └── index.ts            # Shared TypeScript types
```

---

## What I'd add with more time

- **Cell range selection** (shift+click / shift+arrow) for bulk formatting/copy.
- **Undo/redo** via a client-side operation log. Firebase's `push()` gives natural ordering; replaying in reverse is straightforward.
- **Row insertion/deletion** — requires re-addressing all cells below the target row, which is a heavier migration operation.
- **Operational transform or CRDT** for true conflict-free merges when two users edit the same cell simultaneously.
- **Frozen rows/columns** — purely a rendering concern, achieved by adding `position: sticky` with computed offsets.
- **Cell comments** — a subcollection per cell in Firestore (better than Realtime DB for this).
