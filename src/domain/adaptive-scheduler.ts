import type {
  AttemptRecord,
  Challenge,
  ConceptFamilyId,
  ConceptProfile,
  ConceptState,
  MisconceptionEvidence,
} from "./schema";
import {
  CONCEPT_FAMILIES,
  MISCONCEPTION_CATALOG,
  getAllChallenges,
  getChallengeById,
} from "./challenge-registry";

const REQUIRED_DEMONSTRATIONS = 2;

function isStrongDemonstration(attempt: AttemptRecord): boolean {
  return (
    attempt.verdictCorrect &&
    attempt.predictionCorrect &&
    attempt.assessment.supportedMisconceptionIds.length === 0 &&
    (attempt.assessment.understanding === "solid" ||
      attempt.assessment.understanding === "partial")
  );
}

/**
 * Deterministic, explainable concept profile computation.
 * - Requires independent demonstrations across distinct challenges to reach "demonstrated".
 * - Repeating a previously seen challenge does NOT count as a new demonstration.
 * - Later evidence of a misconception reopens a previously demonstrated concept.
 */
export function computeConceptProfiles(
  attempts: AttemptRecord[]
): ConceptProfile[] {
  return CONCEPT_FAMILIES.map((family) => {
    const conceptAttempts = attempts
      .filter((a) => a.conceptId === family.id)
      .sort(
        (a, b) =>
          new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
      );

    if (conceptAttempts.length === 0) {
      return {
        conceptId: family.id,
        label: family.title,
        description: family.description,
        state: "unassessed" as ConceptState,
        attemptsCount: 0,
        distinctDemonstrations: 0,
        requiredDemonstrations: REQUIRED_DEMONSTRATIONS,
        activeMisconceptionIds: [],
        tentativeMisconceptionIds: [],
        evidenceSummary: "No attempts recorded yet.",
        lastAttemptAt: null,
        reopened: false,
      };
    }

    const demonstratedChallengeIds = new Set<string>();
    const activeMisconceptions = new Set<string>();
    const tentativeMisconceptions = new Set<string>();
    let everDemonstrated = false;
    let reopened = false;

    for (const attempt of conceptAttempts) {
      for (const mId of attempt.assessment.supportedMisconceptionIds) {
        activeMisconceptions.add(mId);
        tentativeMisconceptions.delete(mId);
      }
      for (const mId of attempt.assessment.tentativeMisconceptionIds ?? []) {
        if (!activeMisconceptions.has(mId)) {
          tentativeMisconceptions.add(mId);
        }
      }

      if (isStrongDemonstration(attempt)) {
        demonstratedChallengeIds.add(attempt.challengeId);
        // Clear misconceptions belonging to this challenge's allowed set
        // only when the learner demonstrates clean reasoning on a distinct challenge.
        const challenge = getChallengeById(attempt.challengeId);
        if (challenge) {
          for (const mId of challenge.allowedMisconceptionIds) {
            if (activeMisconceptions.has(mId) && attempt.assessment.understanding === "solid") {
              activeMisconceptions.delete(mId);
            }
            if (tentativeMisconceptions.has(mId)) {
              tentativeMisconceptions.delete(mId);
            }
          }
        }
        if (
          demonstratedChallengeIds.size >= REQUIRED_DEMONSTRATIONS &&
          activeMisconceptions.size === 0
        ) {
          everDemonstrated = true;
          reopened = false;
        }
      } else if (
        everDemonstrated &&
        (!attempt.verdictCorrect ||
          attempt.assessment.supportedMisconceptionIds.length > 0)
      ) {
        // Reopen concept when later evidence indicates misunderstanding
        reopened = true;
      }
    }

    const distinctDemonstrations = demonstratedChallengeIds.size;
    let state: ConceptState;

    if (
      activeMisconceptions.size > 0 ||
      reopened ||
      (!conceptAttempts.some(isStrongDemonstration) && conceptAttempts.length > 0)
    ) {
      state = "needs_practice";
    } else if (
      distinctDemonstrations >= REQUIRED_DEMONSTRATIONS &&
      activeMisconceptions.size === 0
    ) {
      state = "demonstrated";
    } else {
      state = "developing";
    }

    const lastAttempt = conceptAttempts[conceptAttempts.length - 1];
    let evidenceSummary: string;
    if (state === "demonstrated") {
      evidenceSummary = `Demonstrated across ${distinctDemonstrations} distinct challenges with accurate verdicts and predictions.`;
    } else if (reopened) {
      evidenceSummary =
        "Previously demonstrated, then reopened after a later misconception or incorrect verdict.";
    } else if (activeMisconceptions.size > 0) {
      evidenceSummary = `${activeMisconceptions.size} unresolved misconception${
        activeMisconceptions.size === 1 ? "" : "s"
      } backed by attempt evidence.`;
    } else if (state === "developing") {
      evidenceSummary = `${distinctDemonstrations} of ${REQUIRED_DEMONSTRATIONS} independent demonstrations completed.`;
    } else {
      evidenceSummary =
        "Needs another challenge to verify runtime understanding and verdict accuracy.";
    }

    return {
      conceptId: family.id,
      label: family.title,
      description: family.description,
      state,
      attemptsCount: conceptAttempts.length,
      distinctDemonstrations,
      requiredDemonstrations: REQUIRED_DEMONSTRATIONS,
      activeMisconceptionIds: Array.from(activeMisconceptions),
      tentativeMisconceptionIds: Array.from(tentativeMisconceptions),
      evidenceSummary,
      lastAttemptAt: lastAttempt?.completedAt ?? null,
      reopened,
    };
  });
}

export function computeMisconceptionEvidence(
  attempts: AttemptRecord[],
  profiles: ConceptProfile[]
): MisconceptionEvidence[] {
  const activeSet = new Set(
    profiles.flatMap((p) => p.activeMisconceptionIds)
  );
  const grouped = new Map<string, MisconceptionEvidence>();

  for (const attempt of attempts) {
    const challenge = getChallengeById(attempt.challengeId);
    for (const mId of attempt.assessment.supportedMisconceptionIds) {
      const def = MISCONCEPTION_CATALOG[mId];
      if (!def) continue;

      const existing = grouped.get(mId);
      const quote =
        attempt.assessment.evidenceQuoted[0] ??
        (attempt.reasoning.trim().slice(0, 110) || "No reasoning quote recorded.");

      const quoteEntry = {
        challengeId: attempt.challengeId,
        challengeTitle: challenge?.title ?? attempt.challengeId,
        quote,
        date: attempt.completedAt,
      };

      if (existing) {
        existing.occurrences += 1;
        existing.quotes.unshift(quoteEntry);
        existing.quotes = existing.quotes.slice(0, 3);
      } else {
        grouped.set(mId, {
          misconceptionId: mId,
          conceptId: def.conceptId,
          label: def.label,
          shortDescription: def.shortDescription,
          remediationHint: def.remediationHint,
          occurrences: 1,
          resolved: !activeSet.has(mId),
          quotes: [quoteEntry],
        });
      }
    }
  }

  return Array.from(grouped.values()).sort((a, b) => {
    if (a.resolved !== b.resolved) return a.resolved ? 1 : -1;
    return b.occurrences - a.occurrences;
  });
}

export interface AdaptiveRecommendation {
  challenge: Challenge;
  reason: string;
  priority: "remediation" | "transfer" | "unseen" | "review";
}

/**
 * Picks the next best challenge deterministically:
 * 1. Unfamiliar challenge targeting an unresolved misconception.
 * 2. Unseen challenge in a "developing" or "needs_practice" concept.
 * 3. First unseen challenge in the library (starting with a defective foundational case).
 * 4. Oldest completed challenge for spaced review.
 */
export function recommendNextChallenge(
  attempts: AttemptRecord[],
  excludeChallengeId?: string
): AdaptiveRecommendation {
  const all = getAllChallenges();
  const candidates = excludeChallengeId
    ? all.filter((c) => c.id !== excludeChallengeId)
    : all;
  const completedIds = new Set(attempts.map((a) => a.challengeId));
  const profiles = computeConceptProfiles(attempts);

  const needsPracticeProfiles = profiles.filter(
    (p) => p.state === "needs_practice" && p.activeMisconceptionIds.length > 0
  );

  // 1. Unseen challenge addressing an active misconception
  for (const profile of needsPracticeProfiles) {
    const match = candidates.find(
      (c) =>
        !completedIds.has(c.id) &&
        c.conceptId === profile.conceptId &&
        c.allowedMisconceptionIds.some((id) =>
          profile.activeMisconceptionIds.includes(id)
        )
    );
    if (match) {
      return {
        challenge: match,
        reason: `Targets an unresolved misconception in ${profile.label}.`,
        priority: "remediation",
      };
    }
  }

  // 2. Unseen challenge in a developing / needs_practice concept (prefer contrast or transfer)
  const inProgressConcepts: ConceptFamilyId[] = profiles
    .filter((p) => p.state === "needs_practice" || p.state === "developing")
    .map((p) => p.conceptId);

  for (const conceptId of inProgressConcepts) {
    const unseen = candidates.find(
      (c) => !completedIds.has(c.id) && c.conceptId === conceptId
    );
    if (unseen) {
      return {
        challenge: unseen,
        reason: `Builds independent evidence toward demonstrating ${
          CONCEPT_FAMILIES.find((f) => f.id === conceptId)?.shortTitle ?? conceptId
        }.`,
        priority: "transfer",
      };
    }
  }

  // 3. First unseen challenge overall
  const firstUnseen = candidates.find((c) => !completedIds.has(c.id));
  if (firstUnseen) {
    return {
      challenge: firstUnseen,
      reason:
        attempts.length === 0
          ? "Start with a focused 4-minute review on falsy vs. nullish defaults."
          : "Explore an unassessed concept family to broaden your engineering profile.",
      priority: "unseen",
    };
  }

  // 4. Spaced review fallback
  const lastSeenMap = new Map<string, number>();
  for (const a of attempts) {
    const t = new Date(a.completedAt).getTime();
    const prev = lastSeenMap.get(a.challengeId) ?? 0;
    if (t > prev) lastSeenMap.set(a.challengeId, t);
  }
  const oldest = [...candidates].sort(
    (a, b) => (lastSeenMap.get(a.id) ?? 0) - (lastSeenMap.get(b.id) ?? 0)
  )[0]!;

  return {
    challenge: oldest,
    reason: "Revisit this scenario to verify retention across time.",
    priority: "review",
  };
}

export function getDailyChallenge(attempts: AttemptRecord[]): Challenge {
  return recommendNextChallenge(attempts).challenge;
}
