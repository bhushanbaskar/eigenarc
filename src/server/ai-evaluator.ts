import { generateObject } from "ai";
import { openai } from "@ai-sdk/openai";
import { createHash } from "crypto";
import {
  AssessmentOutputSchema,
  type AssessmentApiResponse,
  type AssessmentRequest,
  type Challenge,
} from "@/domain/schema";
import {
  evaluateReasoningDeterministically,
  sanitizeAssessmentOutput,
} from "@/domain/assessment-engine";

// Server-only boundary: never import this file from client components.

const DEFAULT_MODEL = "gpt-4o-mini";
const DEFAULT_RATE_LIMIT_PER_MIN = 15;
const DEFAULT_TIMEOUT_MS = 10_000;
const DEDUPE_TTL_MS = 60_000;

interface RateEntry {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateEntry>();
const responseCache = new Map<
  string,
  { expiresAt: number; response: AssessmentApiResponse }
>();

function pruneCaches(now: number) {
  for (const [key, entry] of rateBuckets.entries()) {
    if (entry.resetAt <= now) rateBuckets.delete(key);
  }
  for (const [key, entry] of responseCache.entries()) {
    if (entry.expiresAt <= now) responseCache.delete(key);
  }
}

export function checkRateLimit(clientKey: string): boolean {
  const limit = Number.parseInt(
    process.env.EIGENARC_RATE_LIMIT_PER_MIN ?? String(DEFAULT_RATE_LIMIT_PER_MIN),
    10
  );
  const effectiveLimit = Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_RATE_LIMIT_PER_MIN;
  const now = Date.now();
  pruneCaches(now);

  const existing = rateBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(clientKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= effectiveLimit) {
    return false;
  }
  existing.count += 1;
  return true;
}

function buildDedupeKey(request: AssessmentRequest): string {
  const payload = JSON.stringify({
    c: request.challengeId,
    v: request.verdict,
    l: request.selectedLines,
    r: request.reasoning.trim().toLowerCase(),
    f: request.selectedFixtureId,
    p: request.predictedOptionId,
  });
  return createHash("sha256").update(payload).digest("hex");
}

function buildPrompt(challenge: Challenge, request: AssessmentRequest): string {
  const fixture = challenge.testFixtures.find(
    (f) => f.id === request.selectedFixtureId
  );
  const resultsSummary = request.testResults
    .map(
      (r) =>
        `- [${r.variant}] passed=${r.passed} expected=${r.expectedDisplay} actual=${r.actualDisplay}`
    )
    .join("\n");

  return [
    "You are EigenArc's code-review reasoning evaluator.",
    "STRICT BOUNDARIES:",
    "- Do NOT invent test outcomes or contradict the verified test results below.",
    "- Do NOT change the objective correct verdict.",
    "- ONLY assign misconception IDs from ALLOWED_MISCONCEPTIONS.",
    "- Put uncertain classifications in tentativeMisconceptionIds, not supportedMisconceptionIds.",
    "- Quote exact short phrases from LEARNER_REASONING in evidenceQuoted (max 3).",
    "- Keep explanations concise, respectful, and focused on *why* the mental model differed.",
    "",
    `CHALLENGE: ${challenge.title} (${challenge.id} v${challenge.version})`,
    `REQUIREMENTS:\n${challenge.requirements.map((r) => `- ${r}`).join("\n")}`,
    `OBJECTIVE_CORRECT_VERDICT: ${challenge.correctVerdict}`,
    `RELEVANT_LINES: ${challenge.relevantLines.join(", ")}`,
    `CORE_INSIGHT: ${challenge.rubric.coreInsight}`,
    `COMMON_BLIND_SPOT: ${challenge.rubric.commonBlindSpot}`,
    `ALLOWED_MISCONCEPTIONS: ${challenge.allowedMisconceptionIds.join(", ")}`,
    `PRINCIPLE: ${challenge.principleTitle} — ${challenge.principleSummary}`,
    "",
    `SELECTED_FIXTURE: ${fixture?.label ?? request.selectedFixtureId} (${fixture?.inputDisplay ?? ""})`,
    `VERIFIED_TEST_RESULTS:\n${resultsSummary}`,
    "",
    `LEARNER_VERDICT: ${request.verdict}`,
    `LEARNER_SELECTED_LINES: ${request.selectedLines.join(", ") || "none"}`,
    `LEARNER_PREDICTION_CORRECT: ${request.predictionCorrect}`,
    `LEARNER_REASONING: """${request.reasoning.trim().slice(0, 1000)}"""`,
  ].join("\n");
}

export async function assessReasoning(
  challenge: Challenge,
  request: AssessmentRequest,
  clientKey: string
): Promise<AssessmentApiResponse> {
  const now = Date.now();
  pruneCaches(now);

  const dedupeKey = buildDedupeKey(request);
  const cached = responseCache.get(dedupeKey);
  if (cached && cached.expiresAt > now) {
    return { ...cached.response, deduplicated: true };
  }

  const fallback = (
    reason: AssessmentApiResponse["fallbackReason"]
  ): AssessmentApiResponse => ({
    source: "fallback",
    fallbackReason: reason,
    assessment: evaluateReasoningDeterministically(challenge, request),
  });

  if (process.env.EIGENARC_AI_DISABLED === "true") {
    return fallback("disabled");
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return fallback("not_configured");
  }

  if (!checkRateLimit(clientKey)) {
    return fallback("rate_limited");
  }

  const modelName = process.env.EIGENARC_AI_MODEL?.trim() || DEFAULT_MODEL;
  const timeoutMs = Number.parseInt(
    process.env.EIGENARC_AI_TIMEOUT_MS ?? String(DEFAULT_TIMEOUT_MS),
    10
  );
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    Number.isFinite(timeoutMs) && timeoutMs > 1000 ? timeoutMs : DEFAULT_TIMEOUT_MS
  );

  try {
    const result = await generateObject({
      model: openai(modelName),
      schema: AssessmentOutputSchema,
      prompt: buildPrompt(challenge, request),
      maxTokens: 500,
      temperature: 0.2,
      abortSignal: controller.signal,
    });

    const sanitized = sanitizeAssessmentOutput(
      result.object,
      challenge,
      request.reasoning
    );

    const apiResponse: AssessmentApiResponse = {
      source: "ai",
      model: modelName,
      assessment: sanitized,
    };

    responseCache.set(dedupeKey, {
      expiresAt: Date.now() + DEDUPE_TTL_MS,
      response: apiResponse,
    });

    return apiResponse;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return fallback("timeout");
    }
    if (error instanceof Error && /schema|json|validation/i.test(error.message)) {
      return fallback("invalid_output");
    }
    return fallback("provider_error");
  } finally {
    clearTimeout(timer);
  }
}
