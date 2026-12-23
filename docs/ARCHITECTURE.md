# EigenArc — Architecture & Educational Design Brief

Prepared for **ConstructEd 2026** and **SLAY HACKS 2026**.

> This document strictly separates implemented MVP capabilities from future plans. It makes no fabricated claims about pilot users, retention, or learning gains.

---

## 1. Educational Problem

Programming coursework rewards *producing syntax that compiles on a happy path*. In real software engineering, bugs disproportionately arise from flawed mental models about **runtime behavior**: falsy vs. nullish coercion, unawaited asynchronous iteration, fail-fast promise aggregation, and shared-reference mutation.

Students also develop an artificial "bug-hunter bias" in quiz platforms: assuming every snippet presented must be broken. Real engineering judgment requires recognizing both **defective code** and **sound trade-offs**.

## 2. Differentiation & Evidence-First Loop

EigenArc replaces passive reading and gamified quizzes with a 3–5 minute **Review → Predict → Prove → Understand → Retain** loop:

1. **Review:** Learner inspects requirements + code, selects suspicious lines, commits a verdict (`Approve`, `Request changes`, or `Not sure`), and explains *why* before any answer is revealed.
2. **Prove:** Learner picks a concrete edge case, predicts runtime output, and executes the trusted fixture to observe expected vs. actual behavior plus a step-by-step trace.
3. **Understand:** Learner receives feedback grounded in their original reasoning, the underlying engineering principle, an authoritative MDN reference, and a constructive PR review comment.
4. **Retain:** An explainable local scheduler updates concept states (`Unassessed` → `Needs practice` / `Developing` → `Demonstrated`) and prioritizes unseen transfer or remediation scenarios.

Every concept family includes a **contrast case** where the right decision is `Approve`, preventing mechanical pattern-matching.

## 3. System Architecture

Domain logic lives strictly outside React in pure, testable TypeScript modules:

| Module | Responsibility |
| --- | --- |
| `src/domain/schema.ts` | Zod schemas and strict TypeScript types |
| `src/domain/challenges/` | 9 original MVP challenges across 3 concept families |
| `src/domain/challenge-registry.ts` | Startup Zod validation, misconception catalog, filters |
| `src/domain/execution-engine.ts` | Trusted, deterministic JS/TS fixture execution (no `eval` / `new Function`) |
| `src/domain/assessment-engine.ts` | Deterministic rubric fallback & untrusted output sanitization |
| `src/domain/review-machine.ts` | Pure state machine locking verdicts & deduplicating submissions |
| `src/domain/adaptive-scheduler.ts` | Concept state transitions, reopening rule, adaptive recommendations |
| `src/domain/storage.ts` | Versioned `localStorage` envelope (`schemaVersion: 1`) |
| `src/server/ai-evaluator.ts` | Server-only Vercel AI SDK evaluator with timeout, rate limit & dedupe |
| `src/app/api/assess/route.ts` | Bounded, Zod-validated assessment endpoint |

## 4. Responsible AI Boundaries

AI is used *only* to interpret the learner's natural-language reasoning and generate personalized explanations.

The AI **cannot**:
- Invent or override test execution results.
- Change the objective correct verdict.
- Assign misconception identifiers outside the challenge's authored allowlist.
- Inject unverified quotes (quotes are verified as substrings of the learner's input).

All model outputs are validated with `AssessmentOutputSchema` (Zod) and passed through `sanitizeAssessmentOutput()`. When the API key is missing, disabled, timed out, rate limited, or returns malformed output, the app returns a clearly labeled **Standard feedback (AI unavailable)** deterministic fallback.

## 5. Cost-Control Strategy

- Bounded request payload (`<= 16 KB`), reasoning length (`<= 1200 chars`), and model output (`maxTokens: 500`).
- Short-horizon SHA-256 request deduplication cache to prevent duplicate spend on retries or double-taps.
- Per-client sliding rate limit (`EIGENARC_RATE_LIMIT_PER_MIN`, default `15/min`).
- Hard abort timeout (`EIGENARC_AI_TIMEOUT_MS`, default `10000ms`).
- Single environment kill switch (`EIGENARC_AI_DISABLED=true`).
- Default lightweight model (`gpt-4o-mini`).

## 6. Curriculum Verification

Every challenge fixture is verified in automated Vitest tests (`tests/unit/domain.test.ts`):
- All 6 defective implementations **fail** their intended regression test fixture.
- All 6 verified corrections **pass** that same regression fixture.
- All 3 acceptable contrast implementations **pass** every fixture.
- Asynchronous fixtures use deterministic deferred promises and microtask flushes rather than wall-clock timers.

Note: Passing a finite set of fixtures demonstrates the targeted behavior; EigenArc explicitly states that passing tests does not prove complete production correctness.

## 7. Future Expansion (Not Yet Implemented)

- Additional tracks: React (render purity, closures), Node.js (event loop, backpressure), Next.js (server/client boundaries, caching).
- Optional authenticated cloud sync preserving the same versioned envelope schema.
- Full offline caching via a service worker (the MVP currently provides PWA manifest and installability metadata without claiming full offline execution).
- Educator-authored challenge packs using the reusable authoring skill.

## 8. Proposed Pre/Post Educational Evaluation

To measure learning impact honestly in a future classroom pilot:

- **Cohort:** Undergraduate CS/SE students (n = 40–60), randomized or waitlist-controlled over 2 weeks.
- **Pre-test:** 6 unseen code-review snippets (2 per concept family, mixing defective and acceptable implementations) scored on verdict accuracy, runtime prediction accuracy, and written justification quality.
- **Intervention:** Daily 4-minute EigenArc sessions (target: 6–9 challenges) using adaptive remediation vs. control group reviewing static documentation excerpts.
- **Post-test:** 6 matched, novel transfer snippets after 14 days, plus delayed retention check at day 28.
- **Primary metrics:** Change in balanced accuracy (sensitivity on defective + specificity on acceptable contrast cases), calibration between confidence/prediction and actual test outcome, and reduction in recurring misconception codes.
