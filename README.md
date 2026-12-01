# Smart Campus Room Availability Checker

A client-side demo that checks whether a campus room is free for a requested
time slot. All rooms and bookings are **fictional fixtures**
(`src/lib/sampleData.ts`); there is no backend, login, database or secret.

## Acceptance criteria

| ID  | Rule |
|-----|------|
| AC1 | Start time is in the future (strictly after the current time). |
| AC2 | Duration is > 0 and <= 120 minutes. |
| AC3 | Overlapping bookings are unavailable (touching endpoints are allowed). |
| AC4 | A blocked room is unavailable. |
| AC5 | The result is clear; existing bookings remain unchanged. |
| AC6 | Invalid inputs show understandable feedback. |

## Setup

Requires Node.js 20+ and npm.

```bash
npm ci        # install the exact versions from package-lock.json
npm run dev   # start the local dev server (Vite prints the URL)
```

## Tests and checks

```bash
npm test            # unit tests (Vitest), runs once
npm run typecheck   # TypeScript, no emit
npm run lint        # ESLint
```

All three must pass before a change is proposed for review.

## Project layout

| Path | Purpose |
|------|---------|
| `src/booking.ts` | Pure availability rules (`evaluateInterval`, `canBook`). |
| `src/lib/checkAvailability.ts` | UI adapter: room names and time labels in messages. |
| `src/lib/explainAvailability.ts` | Mock "Explain availability" adapter (no network). |
| `src/lib/sampleData.ts` | Fictional rooms and bookings. Never mutated. |
| `src/booking.test.ts`, `src/explainAvailability.test.ts` | Unit tests. |

## Workflow

- `main` is changed only through pull requests reviewed by a teammate.
- Every change starts from an issue; branch names look like `fix/duration-feedback`.
- Commits and pull requests reference the issue number.

## What is not in the repository

`.gitignore` excludes `node_modules`, `dist`, logs, editor folders and `.env`.
The app needs no API keys or tokens.
