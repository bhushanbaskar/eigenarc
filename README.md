# EigenArc

**Think beyond the code.**

EigenArc is a daily learning platform that helps engineering students build real-world engineering judgment through short, evidence-based code review challenges.

Core learning loop: **Review → Predict → Prove → Understand → Retain** (3–5 minutes per challenge).

---

## Why EigenArc

Students often learn syntax without learning runtime behavior, edge cases, mutation hazards, or when *not* to flag code. EigenArc presents realistic application snippets with explicit business requirements — including **intentionally correct contrast implementations** — and requires learners to commit their judgment and reasoning *before* seeing test evidence or explanations.

- **Not a chatbot.** AI interprets natural-language reasoning only after tests run.
- **Not an online IDE or LeetCode clone.** No arbitrary user code execution; trusted deterministic fixtures run real program behavior.
- **Not a fake dashboard.** Zero fabricated streaks, mastery percentages, or user metrics.

## MVP Scope (Implemented)

- **9 verified, original TypeScript challenges** across 3 concept families (`falsy-nullish`, `async-execution`, `reference-immutability`). Each family contains one defective case, one acceptable contrast case, and one transfer case.
- **Deterministic Execution Engine** (`src/domain/execution-engine.ts`) executing trusted fixture implementations (no `eval`, no `new Function`, controlled microtask/deferred async testing).
- **Explicit Review State Machine** (`src/domain/review-machine.ts`) locking original verdict & reasoning before reveal, preventing duplicate submissions, and persisting drafts across reloads.
- **Server-Side AI Reasoning Evaluator** (`src/server/ai-evaluator.ts`, `POST /api/assess`) using Vercel AI SDK + Zod structured output, strict misconception allowlisting, rate limiting, request deduplication, timeout guard, and clearly labeled deterministic fallback when AI is unavailable.
- **Adaptive Misconception Profile** (`src/domain/adaptive-scheduler.ts`) tracking `Unassessed`, `Needs practice`, `Developing`, and `Demonstrated` across distinct challenges, reopening concepts on later mistakes.
- **Versioned Local Storage** (`src/domain/storage.ts`, `schemaVersion: 1`) with no mandatory login.
- **Mobile-first & PWA-ready UI** with persistent desktop sidebar, mobile bottom navigation (hidden inside active challenges), sticky action bars, bottom sheets, safe-area insets, and `manifest.webmanifest`.

*Planned future tracks (clearly labeled as unavailable in the UI):* React, Node.js, Next.js, and optional cloud profile sync.

## Local Development

```bash
npm install
cp .env.example .env.local # optional: add OPENAI_API_KEY for live AI feedback
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Without `OPENAI_API_KEY`, EigenArc runs seamlessly using its clearly labeled deterministic rubric fallback.

## Environment Variables

See `.env.example`:

- `OPENAI_API_KEY` — Optional server-only key for live AI reasoning evaluation.
- `EIGENARC_AI_MODEL` — Defaults to `gpt-4o-mini`.
- `EIGENARC_RATE_LIMIT_PER_MIN` — Defaults to `15`.
- `EIGENARC_AI_TIMEOUT_MS` — Defaults to `10000`.
- `EIGENARC_AI_DISABLED` — Set to `true` as a hard kill switch.

## Verification

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint
npm run test        # Vitest unit tests (all 9 challenge fixtures + domain logic)
npm run build       # Production Next.js build
npm run test:e2e    # Playwright desktop & mobile E2E tests
```

## Architecture & Hackathon Brief

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for the educational methodology, AI boundaries, cost-control strategy, and proposed pre/post evaluation study.

To author new verified challenges using the reusable workflow, see [.agents/skills/eigenarc-author-challenge/SKILL.md](./.agents/skills/eigenarc-author-challenge/SKILL.md).

## Deployment

EigenArc is configured for zero-config deployment on Vercel. Add `OPENAI_API_KEY` as a server-only environment variable if you want live AI feedback enabled.
