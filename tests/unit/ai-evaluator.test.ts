import { describe, expect, it, afterEach } from "vitest";
import { getChallengeById } from "@/domain/challenge-registry";
import { assessReasoning } from "@/server/ai-evaluator";

describe("Server AI Evaluator Fallback Safety", () => {
  const originalKey = process.env.OPENAI_API_KEY;
  const originalDisabled = process.env.EIGENARC_AI_DISABLED;

  afterEach(() => {
    process.env.OPENAI_API_KEY = originalKey;
    process.env.EIGENARC_AI_DISABLED = originalDisabled;
  });

  it("returns clearly labeled standard fallback when OPENAI_API_KEY is unset", async () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.EIGENARC_AI_DISABLED;

    const challenge = getChallengeById("retry-count-zero")!;
    const response = await assessReasoning(
      challenge,
      {
        challengeId: challenge.id,
        verdict: "request_changes",
        selectedLines: [8],
        reasoning: "0 is falsy so || replaces it with 3 instead of keeping 0.",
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
      },
      "test-client"
    );

    expect(response.source).toBe("fallback");
    expect(response.fallbackReason).toBe("not_configured");
    expect(response.assessment.understanding).toBe("solid");
  });

  it("respects EIGENARC_AI_DISABLED=true hard spend switch", async () => {
    process.env.OPENAI_API_KEY = "sk-fake-key-for-test";
    process.env.EIGENARC_AI_DISABLED = "true";

    const challenge = getChallengeById("retry-count-zero")!;
    const response = await assessReasoning(
      challenge,
      {
        challengeId: challenge.id,
        verdict: "approve",
        selectedLines: [],
        reasoning: "looks clean to me and should handle zero fine.",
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
      },
      "test-client-disabled"
    );

    expect(response.source).toBe("fallback");
    expect(response.fallbackReason).toBe("disabled");
  });
});
