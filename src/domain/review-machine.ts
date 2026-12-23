import type {
  AssessmentApiResponse,
  AttemptRecord,
  Challenge,
  DraftSession,
  ExecutionResult,
  ReviewVerdict,
} from "./schema";

export type ReviewEvent =
  | { type: "TOGGLE_LINE"; line: number }
  | { type: "SET_VERDICT"; verdict: ReviewVerdict }
  | { type: "SET_REASONING"; reasoning: string }
  | { type: "USE_HINT" }
  | { type: "COMMIT_REVIEW" }
  | { type: "SELECT_FIXTURE"; fixtureId: string }
  | { type: "SELECT_PREDICTION"; optionId: string }
  | {
      type: "RECORD_ORIGINAL_TEST";
      result: ExecutionResult;
    }
  | {
      type: "RECORD_CORRECTED_TEST";
      result: ExecutionResult;
    }
  | {
      type: "COMPLETE_ASSESSMENT";
      response: AssessmentApiResponse;
    }
  | { type: "MARK_COMPLETE" }
  | { type: "JUMP_TO_STAGE"; stage: DraftSession["stage"] };

export function createSubmissionKey(challengeId: string): string {
  const randomPart =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${challengeId}:${randomPart}`;
}

export function createInitialDraft(challenge: Challenge): DraftSession {
  const now = new Date().toISOString();
  const regressionFixture =
    challenge.testFixtures.find((f) => f.isRegressionCase) ??
    challenge.testFixtures[0];

  return {
    challengeId: challenge.id,
    challengeVersion: challenge.version,
    stage: "review",
    selectedLines: [],
    verdict: null,
    reasoning: "",
    usedHint: false,
    selectedFixtureId: regressionFixture?.id ?? null,
    predictedOptionId: null,
    predictionLocked: false,
    originalTestResult: null,
    correctedTestResult: null,
    assessmentResponse: null,
    submissionKey: createSubmissionKey(challenge.id),
    startedAt: now,
    updatedAt: now,
  };
}

export function canCommitReview(draft: DraftSession): boolean {
  return draft.verdict !== null && draft.reasoning.trim().length >= 8;
}

export function canRunTest(draft: DraftSession): boolean {
  return draft.selectedFixtureId !== null && draft.predictedOptionId !== null;
}

/**
 * Pure state machine reducer for the Review → Prove → Understand → Complete loop.
 * Preserves the learner's original verdict and reasoning once committed,
 * and prevents invalid stage skips.
 */
export function transitionDraft(
  state: DraftSession,
  event: ReviewEvent
): DraftSession {
  const updatedAt = new Date().toISOString();

  switch (event.type) {
    case "TOGGLE_LINE": {
      if (state.stage !== "review") return state;
      const exists = state.selectedLines.includes(event.line);
      const selectedLines = exists
        ? state.selectedLines.filter((l) => l !== event.line)
        : [...state.selectedLines, event.line].sort((a, b) => a - b);
      return { ...state, selectedLines, updatedAt };
    }

    case "SET_VERDICT": {
      // Never allow mutating original verdict after Stage 1 is committed
      if (state.stage !== "review") return state;
      return { ...state, verdict: event.verdict, updatedAt };
    }

    case "SET_REASONING": {
      // Preserve original reasoning before answers are revealed
      if (state.stage !== "review") return state;
      return {
        ...state,
        reasoning: event.reasoning.slice(0, 1200),
        updatedAt,
      };
    }

    case "USE_HINT": {
      return { ...state, usedHint: true, updatedAt };
    }

    case "COMMIT_REVIEW": {
      if (state.stage !== "review") return state;
      if (!canCommitReview(state)) return state;
      return { ...state, stage: "prove", updatedAt };
    }

    case "SELECT_FIXTURE": {
      if (state.stage !== "prove") return state;
      if (state.selectedFixtureId === event.fixtureId) return state;
      return {
        ...state,
        selectedFixtureId: event.fixtureId,
        predictedOptionId: null,
        predictionLocked: false,
        originalTestResult: null,
        correctedTestResult: null,
        updatedAt,
      };
    }

    case "SELECT_PREDICTION": {
      if (state.stage !== "prove") return state;
      if (state.predictionLocked) return state;
      return { ...state, predictedOptionId: event.optionId, updatedAt };
    }

    case "RECORD_ORIGINAL_TEST": {
      if (state.stage !== "prove") return state;
      if (!state.predictedOptionId) return state;
      return {
        ...state,
        predictionLocked: true,
        originalTestResult: event.result,
        updatedAt,
      };
    }

    case "RECORD_CORRECTED_TEST": {
      if (state.stage !== "prove") return state;
      if (!state.originalTestResult) return state;
      return {
        ...state,
        correctedTestResult: event.result,
        updatedAt,
      };
    }

    case "COMPLETE_ASSESSMENT": {
      if (state.stage !== "prove" && state.stage !== "understand") return state;
      if (!state.originalTestResult) return state;
      return {
        ...state,
        assessmentResponse: event.response,
        stage: "understand",
        updatedAt,
      };
    }

    case "MARK_COMPLETE": {
      if (state.stage !== "understand") return state;
      if (!state.assessmentResponse) return state;
      return { ...state, stage: "complete", updatedAt };
    }

    case "JUMP_TO_STAGE": {
      // Allow revisiting completed stages forward/back after evidence exists,
      // while never revealing Prove/Understand prematurely.
      if (event.stage === "review") {
        // Only allow viewing review if still in review
        return state.stage === "review" ? state : state;
      }
      if (event.stage === "prove" && state.verdict && state.reasoning.trim().length >= 8) {
        return { ...state, stage: "prove", updatedAt };
      }
      if (event.stage === "understand" && state.assessmentResponse) {
        return { ...state, stage: "understand", updatedAt };
      }
      if (event.stage === "complete" && state.assessmentResponse) {
        return { ...state, stage: "complete", updatedAt };
      }
      return state;
    }
  }
}

export function buildAttemptRecord(
  challenge: Challenge,
  draft: DraftSession
): AttemptRecord | null {
  if (
    !draft.verdict ||
    !draft.selectedFixtureId ||
    !draft.predictedOptionId ||
    !draft.originalTestResult ||
    !draft.assessmentResponse
  ) {
    return null;
  }

  const fixture = challenge.testFixtures.find(
    (f) => f.id === draft.selectedFixtureId
  );
  if (!fixture) return null;

  const lineHitCount = draft.selectedLines.filter((line) =>
    challenge.relevantLines.includes(line)
  ).length;

  return {
    attemptId: `${challenge.id}:${Date.now()}`,
    challengeId: challenge.id,
    challengeVersion: challenge.version,
    conceptId: challenge.conceptId,
    completedAt: new Date().toISOString(),
    originalVerdict: draft.verdict,
    verdictCorrect: draft.verdict === challenge.correctVerdict,
    selectedLines: draft.selectedLines,
    lineHitCount,
    reasoning: draft.reasoning.trim(),
    selectedFixtureId: draft.selectedFixtureId,
    predictedOptionId: draft.predictedOptionId,
    predictionCorrect:
      draft.predictedOptionId === fixture.correctPredictionOptionId,
    originalTestPassed: draft.originalTestResult.passed,
    usedHint: draft.usedHint,
    assessmentSource: draft.assessmentResponse.source,
    assessment: draft.assessmentResponse.assessment,
    submissionKey: draft.submissionKey,
  };
}
