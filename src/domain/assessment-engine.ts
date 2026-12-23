import type {
  AssessmentOutput,
  AssessmentRequest,
  Challenge,
  UnderstandingLevel,
} from "./schema";

function extractQuoteFromReasoning(reasoning: string, terms: string[]): string | null {
  const trimmed = reasoning.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  for (const term of terms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx !== -1) {
      const start = Math.max(0, idx - 24);
      const end = Math.min(trimmed.length, idx + term.length + 36);
      const snippet = trimmed.slice(start, end).trim();
      return start > 0 ? `…${snippet}` : snippet;
    }
  }
  return null;
}

/**
 * Sanitizes untrusted AI or fallback output against the challenge's allowed
 * misconception identifiers and bounds string lengths.
 */
export function sanitizeAssessmentOutput(
  raw: AssessmentOutput,
  challenge: Challenge,
  learnerReasoning: string
): AssessmentOutput {
  const allowed = new Set(challenge.allowedMisconceptionIds);
  const supported = Array.from(
    new Set(raw.supportedMisconceptionIds.filter((id) => allowed.has(id)))
  );
  const tentative = Array.from(
    new Set(
      (raw.tentativeMisconceptionIds ?? []).filter(
        (id) => allowed.has(id) && !supported.includes(id)
      )
    )
  );

  // Only retain quotes that actually appear (case-insensitive substring) in learner reasoning
  const lowerReasoning = learnerReasoning.toLowerCase();
  const safeQuotes = raw.evidenceQuoted
    .map((q) => q.trim())
    .filter((q) => q.length >= 3 && q.length <= 160)
    .filter((q) => {
      const cleaned = q.replace(/^…|…$/g, "").trim().toLowerCase();
      return cleaned.length >= 3 && lowerReasoning.includes(cleaned);
    })
    .slice(0, 3);

  return {
    understanding: raw.understanding,
    supportedMisconceptionIds: supported,
    tentativeMisconceptionIds: tentative,
    evidenceQuoted: safeQuotes,
    missingPrinciple: raw.missingPrinciple.trim().slice(0, 260),
    personalizedExplanation: raw.personalizedExplanation.trim().slice(0, 700),
    suggestedReviewComment: raw.suggestedReviewComment.trim().slice(0, 420),
  };
}

/**
 * Pure deterministic assessment used whenever AI is unconfigured, disabled,
 * timed out, rate limited, or returns malformed output.
 */
export function evaluateReasoningDeterministically(
  challenge: Challenge,
  request: AssessmentRequest
): AssessmentOutput {
  const reasoningLower = request.reasoning.trim().toLowerCase();
  const verdictCorrect = request.verdict === challenge.correctVerdict;
  const wordCount = request.reasoning
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const matchedEvidenceTerms = challenge.rubric.acceptableEvidenceSignals.filter(
    (term) => reasoningLower.includes(term.toLowerCase())
  );

  const supportedMisconceptionIds: string[] = [];
  const tentativeMisconceptionIds: string[] = [];
  const evidenceQuoted: string[] = [];

  for (const [misconceptionId, signals] of Object.entries(
    challenge.rubric.misconceptionSignals
  )) {
    if (!challenge.allowedMisconceptionIds.includes(misconceptionId)) continue;
    const hit = signals.find((sig) =>
      reasoningLower.includes(sig.toLowerCase())
    );
    if (hit) {
      supportedMisconceptionIds.push(misconceptionId);
      const quote = extractQuoteFromReasoning(request.reasoning, [hit]);
      if (quote && !evidenceQuoted.includes(quote)) {
        evidenceQuoted.push(quote);
      }
    }
  }

  for (const term of matchedEvidenceTerms) {
    const quote = extractQuoteFromReasoning(request.reasoning, [term]);
    if (quote && !evidenceQuoted.includes(quote) && evidenceQuoted.length < 3) {
      evidenceQuoted.push(quote);
    }
  }

  // If the verdict itself was wrong and no explicit text misconception matched,
  // record the primary concept misconception as tentative (never overclaim!).
  if (
    !verdictCorrect &&
    request.verdict !== "not_sure" &&
    supportedMisconceptionIds.length === 0
  ) {
    const primaryMisconception = challenge.allowedMisconceptionIds[0];
    if (primaryMisconception) {
      tentativeMisconceptionIds.push(primaryMisconception);
    }
  }

  let understanding: UnderstandingLevel;
  if (wordCount < 4 && request.verdict !== "not_sure") {
    understanding = "insufficient_reasoning";
  } else if (
    supportedMisconceptionIds.length > 0 ||
    (!verdictCorrect && request.verdict !== "not_sure")
  ) {
    understanding = "misconception_detected";
  } else if (
    verdictCorrect &&
    matchedEvidenceTerms.length > 0 &&
    request.predictionCorrect
  ) {
    understanding = "solid";
  } else {
    understanding = "partial";
  }

  let personalizedExplanation: string;
  if (understanding === "solid") {
    personalizedExplanation = `Your review verdict, prediction, and reasoning align with the verified test evidence. ${challenge.whatHappened}`;
  } else if (understanding === "misconception_detected") {
    personalizedExplanation =
      request.verdict !== challenge.correctVerdict
        ? `Your initial verdict was "${request.verdict.replace("_", " ")}", whereas the verified requirement points to "${challenge.correctVerdict.replace("_", " ")}". ${challenge.whatHappened}`
        : `Your reasoning touched on a known blind spot. ${challenge.rubric.commonBlindSpot} ${challenge.whatHappened}`;
  } else if (understanding === "insufficient_reasoning") {
    personalizedExplanation = `Because your initial explanation was very brief, standard feedback cannot verify your mental model beyond the verdict. Here is what the runtime evidence showed: ${challenge.whatHappened}`;
  } else {
    personalizedExplanation = `You captured part of the behavior, though one piece of the picture was missing (${challenge.rubric.commonBlindSpot}). ${challenge.whatHappened}`;
  }

  return sanitizeAssessmentOutput(
    {
      understanding,
      supportedMisconceptionIds,
      tentativeMisconceptionIds,
      evidenceQuoted,
      missingPrinciple: challenge.principleTitle,
      personalizedExplanation,
      suggestedReviewComment: challenge.suggestedReviewComment,
    },
    challenge,
    request.reasoning
  );
}
