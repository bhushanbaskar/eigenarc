---
name: eigenarc-author-challenge
description: Author, verify, and register a new original EigenArc code-review challenge with deterministic fixtures and official documentation references.
---

# Authoring an EigenArc Challenge

Use this workflow when adding a new challenge to `src/domain/challenges/`.

## 1. Ground the technical claim
- Choose a single, concrete runtime behavior documented by an authoritative source (MDN, ECMAScript spec, TypeScript handbook, React/Node/Next.js docs).
- Distinguish objective defects from stylistic preferences. Never author a challenge whose verdict depends on taste.

## 2. Place it in a balanced concept family
Every concept family should pair:
- **Defective (`defective`)**: Realistic bug where the right verdict is `request_changes`.
- **Contrast (`contrast`)**: Surface-similar code that is intentionally *correct* (`approve`) to prevent bug-hunter bias.
- **Transfer (`transfer`)**: Novel application scenario testing the same underlying principle under different framing.

## 3. Author required metadata (`ChallengeSchema`)
Include:
- Unique `id` and semver `version` (`1.0.0`).
- Concise, explicit `requirements` (2–5 bullets).
- Minimal, realistic `sourceCode` and `fileName`.
- `correctVerdict` (`approve` or `request_changes`) and 1-indexed `relevantLines`.
- `rubric` with `coreInsight`, `acceptableEvidenceSignals`, `misconceptionSignals`, and `commonBlindSpot`.
- `allowedMisconceptionIds` matching entries in `MISCONCEPTION_CATALOG` (`src/domain/challenge-registry.ts`).
- `verifiedCorrectionCode` (`null` for `contrast` cases).
- Authoritative `docReference` URL.

## 4. Add deterministic execution fixtures
- Add a trusted runner for every `${challenge.id}:${fixture.id}` in `src/domain/execution-engine.ts`.
- Never use `eval`, `new Function`, or arbitrary timers. For async scenarios, use `createDeferred()` and `flushMicrotasks()`.
- Verify:
  1. Defective `original` **fails** its `isRegressionCase: true` fixture.
  2. Defective `corrected` **passes** that same fixture.
  3. Contrast `original` **passes** every fixture.

## 5. Validate
Run:
```bash
npm run typecheck
npm run test
```
Do not add a challenge unless Zod validation and all execution engine tests pass.
