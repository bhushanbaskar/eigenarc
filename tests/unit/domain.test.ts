import { describe, expect, it } from "vitest";
import { getAllChallenges, getChallengeById } from "@/domain/challenge-registry";
import {
  getRegisteredRunnerKeys,
  runChallengeFixture,
} from "@/domain/execution-engine";
import {
  evaluateReasoningDeterministically,
  sanitizeAssessmentOutput,
} from "@/domain/assessment-engine";
import {
  buildAttemptRecord,
  createInitialDraft,
  transitionDraft,
} from "@/domain/review-machine";
import {
  computeConceptProfiles,
  recommendNextChallenge,
} from "@/domain/adaptive-scheduler";
import {
  appendAttemptDeduplicated,
  createEmptyEnvelope,
  parseEnvelope,
  upsertDraftSession,
} from "@/domain/storage";
import type { AttemptRecord } from "@/domain/schema";

describe("Challenge Registry & Deterministic Execution Engine", () => {
  const challenges = getAllChallenges();

  it("loads 9 validated challenges across 3 concept families", () => {
    expect(challenges).toHaveLength(9);
    const byConcept = challenges.reduce<Record<string, number>>((acc, c) => {
      acc[c.conceptId] = (acc[c.conceptId] ?? 0) + 1;
      return acc;
    }, {});
    expect(byConcept).toEqual({
      "falsy-nullish": 3,
      "async-execution": 3,
      "reference-immutability": 3,
    });
  });

  it("registers an executable runner for every challenge fixture", () => {
    const runnerKeys = new Set(getRegisteredRunnerKeys());
    for (const challenge of challenges) {
      for (const fixture of challenge.testFixtures) {
        expect(runnerKeys.has(`${challenge.id}:${fixture.id}`)).toBe(true);
      }
    }
  });

  it("verifies defective implementations fail regression tests and corrected pass", async () => {
    const defectiveChallenges = challenges.filter(
      (c) => c.correctVerdict === "request_changes"
    );
    expect(defectiveChallenges.length).toBe(6);

    for (const challenge of defectiveChallenges) {
      expect(challenge.verifiedCorrectionCode).not.toBeNull();
      const regression = challenge.testFixtures.find((f) => f.isRegressionCase)!;

      const originalResult = await runChallengeFixture(
        challenge.id,
        regression.id,
        "original"
      );
      expect(originalResult.passed, `${challenge.id} original should fail`).toBe(
        false
      );

      const correctedResult = await runChallengeFixture(
        challenge.id,
        regression.id,
        "corrected"
      );
      expect(
        correctedResult.passed,
        `${challenge.id} corrected should pass`
      ).toBe(true);
    }
  });

  it("verifies acceptable contrast implementations pass all fixtures", async () => {
    const contrastChallenges = challenges.filter(
      (c) => c.correctVerdict === "approve"
    );
    expect(contrastChallenges.length).toBe(3);

    for (const challenge of contrastChallenges) {
      expect(challenge.verifiedCorrectionCode).toBeNull();
      for (const fixture of challenge.testFixtures) {
        const result = await runChallengeFixture(
          challenge.id,
          fixture.id,
          "original"
        );
        expect(
          result.passed,
          `${challenge.id}:${fixture.id} should pass`
        ).toBe(true);
      }
    }
  });
});

describe("Assessment Engine & Sanitization", () => {
  it("strips disallowed misconception IDs and ungrounded quotes", () => {
    const challenge = getChallengeById("retry-count-zero")!;
    const sanitized = sanitizeAssessmentOutput(
      {
        understanding: "misconception_detected",
        supportedMisconceptionIds: ["falsy-vs-nullish", "invented-id"],
        tentativeMisconceptionIds: ["falsy-vs-nullish", "missed-boundary-case"],
        evidenceQuoted: ["maxRetries looks fine", "fabricated quote not in text"],
        missingPrinciple: "Nullish coalescing",
        personalizedExplanation: "Check line 8.",
        suggestedReviewComment: "Switch || to ??.",
      },
      challenge,
      "I think maxRetries looks fine because Math.max handles 0."
    );

    expect(sanitized.supportedMisconceptionIds).toEqual(["falsy-vs-nullish"]);
    expect(sanitized.tentativeMisconceptionIds).toEqual(["missed-boundary-case"]);
    expect(sanitized.evidenceQuoted).toEqual(["maxRetries looks fine"]);
  });

  it("detects solid reasoning deterministically when AI is unavailable", () => {
    const challenge = getChallengeById("retry-count-zero")!;
    const output = evaluateReasoningDeterministically(challenge, {
      challengeId: challenge.id,
      verdict: "request_changes",
      selectedLines: [8],
      reasoning: "0 is falsy so || returns 3 instead of 0. Should use ?? nullish coalescing.",
      selectedFixtureId: "explicit-zero",
      predictedOptionId: "pred-3",
      predictionCorrect: true,
      testResults: [
        {
          fixtureId: "explicit-zero",
          variant: "original",
          passed: false,
          expectedDisplay: "0",
          actualDisplay: "3",
        },
      ],
    });
    expect(output.understanding).toBe("solid");
    expect(output.supportedMisconceptionIds).toEqual([]);
  });

  it("detects misconception when learner assumes || handles only null/undefined", () => {
    const challenge = getChallengeById("retry-count-zero")!;
    const output = evaluateReasoningDeterministically(challenge, {
      challengeId: challenge.id,
      verdict: "approve",
      selectedLines: [],
      reasoning: "This looks clean and math.max handles 0 properly.",
      selectedFixtureId: "explicit-zero",
      predictedOptionId: "pred-0",
      predictionCorrect: false,
      testResults: [
        {
          fixtureId: "explicit-zero",
          variant: "original",
          passed: false,
          expectedDisplay: "0",
          actualDisplay: "3",
        },
      ],
    });
    expect(output.understanding).toBe("misconception_detected");
    expect(output.supportedMisconceptionIds).toContain("falsy-vs-nullish");
  });
});

describe("Review State Machine", () => {
  it("prevents skipping Stage 1 without verdict and reasoning", () => {
    const challenge = getChallengeById("retry-count-zero")!;
    const initial = createInitialDraft(challenge);
    const skipped = transitionDraft(initial, { type: "COMMIT_REVIEW" });
    expect(skipped.stage).toBe("review");
  });

  it("locks original verdict and reasoning after committing Stage 1", () => {
    const challenge = getChallengeById("retry-count-zero")!;
    let state = createInitialDraft(challenge);
    state = transitionDraft(state, { type: "SET_VERDICT", verdict: "approve" });
    state = transitionDraft(state, {
      type: "SET_REASONING",
      reasoning: "Looks safe to me at first glance.",
    });
    state = transitionDraft(state, { type: "COMMIT_REVIEW" });
    expect(state.stage).toBe("prove");

    // Attempt to overwrite verdict/reasoning after commit
    state = transitionDraft(state, {
      type: "SET_VERDICT",
      verdict: "request_changes",
    });
    state = transitionDraft(state, {
      type: "SET_REASONING",
      reasoning: "Actually I changed my mind.",
    });
    expect(state.verdict).toBe("approve");
    expect(state.reasoning).toBe("Looks safe to me at first glance.");
  });

  it("builds a valid AttemptRecord after assessment completes", async () => {
    const challenge = getChallengeById("retry-count-zero")!;
    let state = createInitialDraft(challenge);
    state = transitionDraft(state, {
      type: "SET_VERDICT",
      verdict: "request_changes",
    });
    state = transitionDraft(state, {
      type: "SET_REASONING",
      reasoning: "0 is falsy so || overrides it to 3; use ?? instead.",
    });
    state = transitionDraft(state, { type: "COMMIT_REVIEW" });
    state = transitionDraft(state, {
      type: "SELECT_PREDICTION",
      optionId: "pred-3",
    });
    const testResult = await runChallengeFixture(
      challenge.id,
      "explicit-zero",
      "original"
    );
    state = transitionDraft(state, {
      type: "RECORD_ORIGINAL_TEST",
      result: testResult,
    });
    state = transitionDraft(state, {
      type: "COMPLETE_ASSESSMENT",
      response: {
        source: "fallback",
        fallbackReason: "not_configured",
        assessment: evaluateReasoningDeterministically(challenge, {
          challengeId: challenge.id,
          verdict: "request_changes",
          selectedLines: [8],
          reasoning: state.reasoning,
          selectedFixtureId: "explicit-zero",
          predictedOptionId: "pred-3",
          predictionCorrect: true,
          testResults: [
            {
              fixtureId: "explicit-zero",
              variant: "original",
              passed: false,
              expectedDisplay: "0",
              actualDisplay: "3",
            },
          ],
        }),
      },
    });
    const attempt = buildAttemptRecord(challenge, state);
    expect(attempt).not.toBeNull();
    expect(attempt?.verdictCorrect).toBe(true);
    expect(attempt?.predictionCorrect).toBe(true);
  });
});

describe("Adaptive Scheduler & Storage Persistence", () => {
  function makeAttempt(
    overrides: Partial<AttemptRecord> & {
      challengeId: string;
      conceptId: AttemptRecord["conceptId"];
      completedAt: string;
    }
  ): AttemptRecord {
    return {
      attemptId: `att-${Math.random()}`,
      challengeVersion: "1.0.0",
      originalVerdict: "request_changes",
      verdictCorrect: true,
      selectedLines: [8],
      lineHitCount: 1,
      reasoning: "Clear explanation",
      selectedFixtureId: "explicit-zero",
      predictedOptionId: "pred-3",
      predictionCorrect: true,
      originalTestPassed: false,
      usedHint: false,
      assessmentSource: "fallback",
      assessment: {
        understanding: "solid",
        supportedMisconceptionIds: [],
        tentativeMisconceptionIds: [],
        evidenceQuoted: [],
        missingPrinciple: "Nullish coalescing",
        personalizedExplanation: "Aligned.",
        suggestedReviewComment: "Use ??.",
      },
      submissionKey: `key-${Math.random()}`,
      ...overrides,
    };
  }

  it("requires two distinct challenges to mark a concept demonstrated", () => {
    const repeatedSame = [
      makeAttempt({
        challengeId: "retry-count-zero",
        conceptId: "falsy-nullish",
        completedAt: "2026-12-01T10:00:00.000Z",
      }),
      makeAttempt({
        challengeId: "retry-count-zero",
        conceptId: "falsy-nullish",
        completedAt: "2026-12-02T10:00:00.000Z",
      }),
    ];
    const profilesRepeat = computeConceptProfiles(repeatedSame);
    const falsyRepeat = profilesRepeat.find(
      (p) => p.conceptId === "falsy-nullish"
    )!;
    expect(falsyRepeat.state).toBe("developing");
    expect(falsyRepeat.distinctDemonstrations).toBe(1);

    const distinctTwo = [
      makeAttempt({
        challengeId: "retry-count-zero",
        conceptId: "falsy-nullish",
        completedAt: "2026-12-01T10:00:00.000Z",
      }),
      makeAttempt({
        challengeId: "greeting-display-name",
        conceptId: "falsy-nullish",
        originalVerdict: "approve",
        completedAt: "2026-12-02T10:00:00.000Z",
      }),
    ];
    const profilesTwo = computeConceptProfiles(distinctTwo);
    expect(
      profilesTwo.find((p) => p.conceptId === "falsy-nullish")!.state
    ).toBe("demonstrated");
  });

  it("reopens a demonstrated concept when later evidence shows a misconception", () => {
    const attempts = [
      makeAttempt({
        challengeId: "retry-count-zero",
        conceptId: "falsy-nullish",
        completedAt: "2026-12-01T10:00:00.000Z",
      }),
      makeAttempt({
        challengeId: "greeting-display-name",
        conceptId: "falsy-nullish",
        originalVerdict: "approve",
        completedAt: "2026-12-02T10:00:00.000Z",
      }),
      makeAttempt({
        challengeId: "discount-rate-nullish",
        conceptId: "falsy-nullish",
        originalVerdict: "approve",
        verdictCorrect: false,
        predictionCorrect: false,
        completedAt: "2026-12-03T10:00:00.000Z",
        assessment: {
          understanding: "misconception_detected",
          supportedMisconceptionIds: ["falsy-vs-nullish"],
          tentativeMisconceptionIds: [],
          evidenceQuoted: [],
          missingPrinciple: "Nullish coalescing",
          personalizedExplanation: "Missed 0 override.",
          suggestedReviewComment: "Use ??.",
        },
      }),
    ];

    const falsy = computeConceptProfiles(attempts).find(
      (p) => p.conceptId === "falsy-nullish"
    )!;
    expect(falsy.state).toBe("needs_practice");
    expect(falsy.reopened).toBe(true);
  });

  it("recommends an unseen challenge targeting an unresolved misconception", () => {
    const attempts = [
      makeAttempt({
        challengeId: "retry-count-zero",
        conceptId: "falsy-nullish",
        verdictCorrect: false,
        predictionCorrect: false,
        completedAt: "2026-12-01T10:00:00.000Z",
        assessment: {
          understanding: "misconception_detected",
          supportedMisconceptionIds: ["falsy-vs-nullish"],
          tentativeMisconceptionIds: [],
          evidenceQuoted: [],
          missingPrinciple: "Nullish coalescing",
          personalizedExplanation: "Missed 0.",
          suggestedReviewComment: "Use ??.",
        },
      }),
    ];

    const rec = recommendNextChallenge(attempts);
    expect(rec.priority).toBe("remediation");
    expect(rec.challenge.id).not.toBe("retry-count-zero");
    expect(rec.challenge.conceptId).toBe("falsy-nullish");
  });

  it("deduplicates attempts and recovers gracefully from corrupt storage JSON", () => {
    const envelope = createEmptyEnvelope();
    const attempt = makeAttempt({
      challengeId: "retry-count-zero",
      conceptId: "falsy-nullish",
      completedAt: "2026-12-01T10:00:00.000Z",
      submissionKey: "fixed-key-1",
    });

    const once = appendAttemptDeduplicated(envelope, attempt);
    const twice = appendAttemptDeduplicated(once, attempt);
    expect(twice.attempts).toHaveLength(1);

    const draft = createInitialDraft(getChallengeById("retry-count-zero")!);
    const withDraft = upsertDraftSession(twice, draft);
    const reloaded = parseEnvelope(JSON.stringify(withDraft));
    expect(reloaded.attempts).toHaveLength(1);
    expect(reloaded.draftSessions["retry-count-zero"]?.challengeId).toBe(
      "retry-count-zero"
    );

    const corrupt = parseEnvelope("{broken json");
    expect(corrupt.schemaVersion).toBe(1);
    expect(corrupt.attempts).toEqual([]);
  });
});
