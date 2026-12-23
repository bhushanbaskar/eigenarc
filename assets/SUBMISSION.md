# EigenArc — Submission Details

## Title

EigenArc — Think beyond the code.

## Pitch (max 250 chars)

EigenArc helps engineering students build real judgment through 4-minute, evidence-based code review challenges. Review, predict, run deterministic tests, and track misconceptions across JavaScript, async, and immutability.

<!-- Character count: 223 / 250 -->

## Tech Stack Used

- **Framework & Language:** Next.js 15 (App Router), React 19, TypeScript (strict mode)
- **Styling & UI:** Tailwind CSS v4, Lucide Icons, Motion for React, Shiki syntax highlighting
- **Domain & Validation:** Zod runtime validation, pure TypeScript state machine, deterministic execution engine (no `eval` / `new Function`), versioned `localStorage` persistence
- **AI Integration:** Vercel AI SDK (`generateObject`), `@ai-sdk/openai`, structured Zod output, misconception allowlisting, rate limiting, request deduplication, deterministic rubric fallback
- **Testing & CI:** Vitest, Playwright (Desktop & Mobile), GitHub Actions
- **PWA & Media:** Web App Manifest, Edge TTS, FFmpeg

## YouTube Description

EigenArc — Think beyond the code.

Students often learn how to write syntax that compiles without building real judgment around runtime behavior, edge cases, async execution, or shared-reference mutations.

EigenArc is a daily learning platform that bridges the gap between learning programming and becoming a competent software engineer through 3–5 minute, evidence-based code review challenges.

Core learning loop:
Review → Predict → Prove → Understand → Retain

What you will see in this demo:
- Today's focused daily challenge with zero login friction
- Stage 1 (Review): inspect requirements and syntax-highlighted code, flag suspicious lines, commit your verdict (Approve, Request changes, or Not sure), and explain your reasoning before any answer is revealed
- Stage 2 (Prove): choose an edge case, predict runtime output, run the actual deterministic TypeScript fixture (no eval or simulated outputs), inspect the step-by-step execution trace, and compare the original code with a verified fix
- Stage 3 (Understand): receive structured feedback grounded in your reasoning (AI-assisted via Vercel AI SDK or clearly labeled deterministic rubric fallback), the underlying engineering principle, an MDN documentation reference, and a constructive PR review comment
- Explore library: 9 original verified challenges across 3 concept families — including intentionally correct "Approve" contrast cases that prevent bug-hunter bias
- My Arc & History: honest, evidence-based concept states (Unassessed, Needs practice, Developing, Demonstrated) and quoted misconception tracking

Built for ConstructEd 2026 and SLAY HACKS 2026.

Tech Stack: Next.js 15, React 19, TypeScript, Tailwind CSS, Motion, Shiki, Zod, Vercel AI SDK, Vitest, Playwright.
