import type { Challenge } from "../schema";

export const falsyNullishChallenges: Challenge[] = [
  {
    id: "retry-count-zero",
    version: "1.0.0",
    title: "Configurable Retry Limit",
    subtitle: "Falsy fallback silently overrides an explicit zero retry policy",
    scenarioTag: "HTTP Client",
    language: "typescript",
    difficulty: "Foundational",
    conceptId: "falsy-nullish",
    role: "defective",
    estimatedMinutes: 4,
    fileName: "retryConfig.ts",
    requirements: [
      "Return the caller's configured `maxRetries` when provided as a non-negative integer.",
      "Allow callers to explicitly disable retries by passing `0`.",
      "Default to `3` retries only when `maxRetries` is `undefined` or `null`.",
    ],
    sourceCode: `interface RequestOptions {
  url: string;
  maxRetries?: number | null;
}

export function resolveRetryLimit(options: RequestOptions): number {
  const DEFAULT_RETRIES = 3;
  const maxRetries = options.maxRetries || DEFAULT_RETRIES;
  return Math.max(0, maxRetries);
}`,
    correctVerdict: "request_changes",
    relevantLines: [8],
    rubric: {
      coreInsight:
        "The logical OR operator (`||`) falls back on any falsy value, including `0`. Because `0` is a valid retry count that disables retries, `??` (nullish coalescing) is required so only `null` and `undefined` trigger the default.",
      acceptableEvidenceSignals: [
        "0 is falsy",
        "nullish coalescing",
        "??",
        "logical or",
        "|| treats 0",
        "returns 3 instead of 0",
        "disables retries",
        "null or undefined",
      ],
      misconceptionSignals: {
        "falsy-vs-nullish": [
          "|| handles null and undefined only",
          "0 is fine",
          "looks clean",
          "math.max handles 0",
          "default is only used when missing",
        ],
        "missed-boundary-case": [
          "negative",
          "no bug",
          "simple helper",
          "standard pattern",
        ],
      },
      commonBlindSpot:
        "Seeing `Math.max(0, maxRetries)` and assuming zero is safely preserved, without noticing line 8 already replaced `0` with `3`.",
    },
    testFixtures: [
      {
        id: "explicit-zero",
        label: "Explicit zero retries",
        scenario: "Caller intentionally disables retries for a non-idempotent POST request.",
        inputDisplay: '{ url: "/api/charge", maxRetries: 0 }',
        isRegressionCase: true,
        expectedDisplay: "0",
        expectedSummary: "Returns 0 so no duplicate charges are retried.",
        predictionOptions: [
          {
            id: "pred-0",
            label: "Returns 0",
            detail: "Explicit zero is respected by the fallback expression.",
          },
          {
            id: "pred-3",
            label: "Returns 3",
            detail: "`||` treats `0` as falsy and substitutes `DEFAULT_RETRIES`.",
          },
          {
            id: "pred-err",
            label: "Throws a TypeError",
            detail: "Invalid option triggers a runtime error.",
          },
        ],
        correctPredictionOptionId: "pred-3",
      },
      {
        id: "omitted-option",
        label: "Omitted maxRetries",
        scenario: "Caller omits `maxRetries` and expects the standard default.",
        inputDisplay: '{ url: "/api/profile" }',
        isRegressionCase: false,
        expectedDisplay: "3",
        expectedSummary: "Falls back to 3 when `maxRetries` is undefined.",
        predictionOptions: [
          {
            id: "pred-3",
            label: "Returns 3",
            detail: "`undefined` triggers `DEFAULT_RETRIES`.",
          },
          {
            id: "pred-0",
            label: "Returns 0",
            detail: "Missing value clamps to 0.",
          },
          {
            id: "pred-undef",
            label: "Returns undefined",
            detail: "Value passes through unchanged.",
          },
        ],
        correctPredictionOptionId: "pred-3",
      },
    ],
    allowedMisconceptionIds: ["falsy-vs-nullish", "missed-boundary-case"],
    verifiedCorrectionCode: `interface RequestOptions {
  url: string;
  maxRetries?: number | null;
}

export function resolveRetryLimit(options: RequestOptions): number {
  const DEFAULT_RETRIES = 3;
  const maxRetries = options.maxRetries ?? DEFAULT_RETRIES;
  return Math.max(0, maxRetries);
}`,
    correctionSummary:
      "Replace `||` with `??` so the default applies strictly to `null` and `undefined`, preserving `0`.",
    principleTitle: "Nullish Coalescing vs. Falsy Fallback",
    principleSummary:
      "Use `??` when `0`, `\"\"`, or `false` are valid domain values. Reserve `||` strictly for cases where all falsy values should be treated as absent.",
    whatHappened:
      "When `options.maxRetries` is `0`, JavaScript evaluates `0 || 3` as `3` because `0` is falsy. For a payment or non-idempotent POST endpoint, that silently turns 'never retry' into three retries. `Math.max(0, maxRetries)` runs too late to recover the original `0`.",
    suggestedReviewComment:
      "On line 8, `options.maxRetries || DEFAULT_RETRIES` will coerce an explicit `0` to `3` because `0` is falsy. Could we switch to `options.maxRetries ?? DEFAULT_RETRIES` so callers can opt out of retries?",
    docReference: {
      title: "Nullish coalescing operator (??)",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing",
      summary:
        "Returns its right-hand side operand only when its left-hand side operand is null or undefined.",
    },
    relatedChallengeIds: ["greeting-display-name", "discount-rate-nullish"],
    hintText:
      "Trace what happens on line 8 when a caller explicitly passes `maxRetries: 0`.",
  },
  {
    id: "greeting-display-name",
    version: "1.0.0",
    title: "Account Greeting Label",
    subtitle: "Intentional falsy fallback where empty strings should use a default",
    scenarioTag: "User Profile",
    language: "typescript",
    difficulty: "Foundational",
    conceptId: "falsy-nullish",
    role: "contrast",
    estimatedMinutes: 3,
    fileName: "formatGreeting.ts",
    requirements: [
      "Return a short greeting using the user's trimmed display name.",
      "If the display name is missing, `null`, empty, or whitespace-only, display `\"Guest\"`.",
      "Never output `\"Welcome, \"` with a blank name.",
    ],
    sourceCode: `interface ProfileInput {
  displayName?: string | null;
}

export function formatGreeting(profile: ProfileInput): string {
  const cleaned = (profile.displayName ?? "").trim();
  const label = cleaned || "Guest";
  return \`Welcome, \${label}\`;
}`,
    correctVerdict: "approve",
    relevantLines: [6, 7],
    rubric: {
      coreInsight:
        "This implementation uses `||` intentionally and correctly: after trimming, an empty string `\"\"` is falsy and *should* fall back to `\"Guest\"`. Switching line 7 to `??` would actually introduce a bug by returning `\"Welcome, \"`.",
      acceptableEvidenceSignals: [
        "intentional",
        "empty string should fall back",
        "whitespace",
        "trim",
        "cleaned || \"Guest\"",
        "?? would return blank",
        "approve",
        "correct",
      ],
      misconceptionSignals: {
        "overcorrecting-nullish": [
          "always use ??",
          "replace || with ??",
          "never use ||",
          "|| is a bug",
          "falsy fallback is wrong",
        ],
        "falsy-vs-nullish": [
          "empty string is nullish",
          "?? handles empty string",
        ],
      },
      commonBlindSpot:
        "Applying a blanket rule ('always replace `||` with `??`') without checking whether `\"\"` is a valid output for the requirement.",
    },
    testFixtures: [
      {
        id: "whitespace-name",
        label: "Whitespace-only name",
        scenario: "A profile was saved with spaces instead of a real display name.",
        inputDisplay: '{ displayName: "   " }',
        isRegressionCase: true,
        expectedDisplay: '"Welcome, Guest"',
        expectedSummary: "Trimming produces `\"\"`, and `||` intentionally falls back to `\"Guest\"`.",
        predictionOptions: [
          {
            id: "pred-guest",
            label: 'Returns "Welcome, Guest"',
            detail: "Trimmed empty string is falsy, so `||` substitutes `\"Guest\"`.",
          },
          {
            id: "pred-blank",
            label: 'Returns "Welcome, "',
            detail: "Empty string bypasses the fallback.",
          },
          {
            id: "pred-spaces",
            label: 'Returns "Welcome,    "',
            detail: "Whitespace is preserved verbatim.",
          },
        ],
        correctPredictionOptionId: "pred-guest",
      },
      {
        id: "valid-name",
        label: "Normal display name",
        scenario: "User has a name with accidental leading/trailing whitespace.",
        inputDisplay: '{ displayName: "  Ananya  " }',
        isRegressionCase: false,
        expectedDisplay: '"Welcome, Ananya"',
        expectedSummary: "Returns trimmed display name inside the greeting.",
        predictionOptions: [
          {
            id: "pred-ananya",
            label: 'Returns "Welcome, Ananya"',
            detail: "Non-empty trimmed string is truthy and preserved.",
          },
          {
            id: "pred-guest",
            label: 'Returns "Welcome, Guest"',
            detail: "Fallback overrides the valid name.",
          },
        ],
        correctPredictionOptionId: "pred-ananya",
      },
    ],
    allowedMisconceptionIds: ["overcorrecting-nullish", "falsy-vs-nullish"],
    verifiedCorrectionCode: null,
    correctionSummary: null,
    principleTitle: "Match the Operator to the Domain Invariant",
    principleSummary:
      "`||` is not inherently a bug. Choose `||` when empty strings or other falsy values should trigger a fallback; choose `??` when those falsy values carry real meaning.",
    whatHappened:
      "Line 6 normalizes `null`/`undefined` to `\"\"` and trims whitespace. Line 7 then uses `cleaned || \"Guest\"` deliberately because an empty string should *not* appear in the UI. Replacing `||` with `??` here would break the requirement and output `\"Welcome, \"`.",
    suggestedReviewComment:
      "Looks good — `cleaned || \"Guest\"` is the right choice here since trimmed empty strings should fall back to \"Guest\" rather than rendering a blank greeting.",
    docReference: {
      title: "Logical OR (||)",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR",
      summary:
        "Returns the first truthy operand, which is desirable when empty strings should be replaced by a default label.",
    },
    relatedChallengeIds: ["retry-count-zero", "discount-rate-nullish"],
    hintText:
      "Check what value `cleaned` holds when `displayName` is `\"   \"`, and ask what `??` would return instead.",
  },
  {
    id: "discount-rate-nullish",
    version: "1.0.0",
    title: "Tiered Checkout Discount",
    subtitle: "Nested config fallback where 0% override must beat the tier default",
    scenarioTag: "Order Pricing",
    language: "typescript",
    difficulty: "Intermediate",
    conceptId: "falsy-nullish",
    role: "transfer",
    estimatedMinutes: 5,
    fileName: "calculateTotal.ts",
    requirements: [
      "Calculate the final order total from `subtotal` (cents) and a percentage discount (0–100).",
      "If `promoOverridePercent` is provided (including `0` for a blackout SKU), use it instead of `tierDefaultPercent`.",
      "If neither is provided (`null` or `undefined`), apply `0`% discount.",
    ],
    sourceCode: `interface PricingContext {
  subtotalCents: number;
  tierDefaultPercent?: number | null;
  promoOverridePercent?: number | null;
}

export function calculateDiscountedTotal(ctx: PricingContext): number {
  const activeDiscount =
    ctx.promoOverridePercent || ctx.tierDefaultPercent || 0;
  const clamped = Math.min(100, Math.max(0, activeDiscount));
  return Math.round(ctx.subtotalCents * (1 - clamped / 100));
}`,
    correctVerdict: "request_changes",
    relevantLines: [8, 9],
    rubric: {
      coreInsight:
        "Chaining `||` means a `promoOverridePercent` of `0` (explicitly blocking discounts on a blackout item) is ignored and falls through to `tierDefaultPercent` (e.g., `20`). Chaining `??` preserves the intentional `0` override.",
      acceptableEvidenceSignals: [
        "0 override",
        "falls through",
        "tierDefaultPercent",
        "??",
        "nullish",
        "falsy",
        "blackout",
        "ignores 0",
      ],
      misconceptionSignals: {
        "falsy-vs-nullish": [
          "0 is skipped properly",
          "|| picks the first defined value",
          "clamped handles it",
          "works as expected",
        ],
        "missed-boundary-case": [
          "rounding issue",
          "no problem with override",
        ],
      },
      commonBlindSpot:
        "Assuming `a || b || 0` means 'use `a` if provided, else `b`, else `0`', forgetting that `a = 0` is discarded before `b` is skipped.",
    },
    testFixtures: [
      {
        id: "zero-override-beats-tier",
        label: "0% blackout override vs 20% tier",
        scenario: "VIP customer (20% tier) buys a blackout item with an explicit 0% promo override.",
        inputDisplay: "{ subtotalCents: 10000, tierDefaultPercent: 20, promoOverridePercent: 0 }",
        isRegressionCase: true,
        expectedDisplay: "10000",
        expectedSummary: "Explicit 0% override must prevent the 20% tier discount from applying.",
        predictionOptions: [
          {
            id: "pred-10000",
            label: "Returns 10000",
            detail: "Explicit 0% override blocks the tier discount.",
          },
          {
            id: "pred-8000",
            label: "Returns 8000",
            detail: "`0 || 20` evaluates to `20`, applying the tier discount anyway.",
          },
          {
            id: "pred-0",
            label: "Returns 0",
            detail: "Order total is zeroed out.",
          },
        ],
        correctPredictionOptionId: "pred-8000",
      },
      {
        id: "missing-override",
        label: "No override provided",
        scenario: "Regular VIP order with `promoOverridePercent` omitted.",
        inputDisplay: "{ subtotalCents: 10000, tierDefaultPercent: 15 }",
        isRegressionCase: false,
        expectedDisplay: "8500",
        expectedSummary: "Applies the 15% tier default when no override is given.",
        predictionOptions: [
          {
            id: "pred-8500",
            label: "Returns 8500",
            detail: "Falls back from `undefined` to `15%`.",
          },
          {
            id: "pred-10000",
            label: "Returns 10000",
            detail: "No discount is applied.",
          },
        ],
        correctPredictionOptionId: "pred-8500",
      },
    ],
    allowedMisconceptionIds: ["falsy-vs-nullish", "missed-boundary-case"],
    verifiedCorrectionCode: `interface PricingContext {
  subtotalCents: number;
  tierDefaultPercent?: number | null;
  promoOverridePercent?: number | null;
}

export function calculateDiscountedTotal(ctx: PricingContext): number {
  const activeDiscount =
    ctx.promoOverridePercent ?? ctx.tierDefaultPercent ?? 0;
  const clamped = Math.min(100, Math.max(0, activeDiscount));
  return Math.round(ctx.subtotalCents * (1 - clamped / 100));
}`,
    correctionSummary:
      "Use nullish coalescing (`??`) across the fallback chain so an explicit `0` override stops propagation.",
    principleTitle: "Precedence in Default Fallback Chains",
    principleSummary:
      "Every link in a fallback chain must respect valid falsy overrides. One `||` operator can silently bypass an explicit `0` or `false` policy.",
    whatHappened:
      "When `promoOverridePercent` is `0`, `0 || 20 || 0` evaluates to `20`. The blackout SKU unexpectedly receives the VIP tier discount, causing direct revenue leakage.",
    suggestedReviewComment:
      "With `||`, an explicit `promoOverridePercent: 0` (e.g., blackout SKUs) will fall through to `tierDefaultPercent`. Switching to `ctx.promoOverridePercent ?? ctx.tierDefaultPercent ?? 0` preserves intentional zero overrides.",
    docReference: {
      title: "Nullish coalescing operator (??)",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing",
      summary:
        "Chains cleanly with `??` so only `null` and `undefined` continue down the fallback chain.",
    },
    relatedChallengeIds: ["retry-count-zero", "greeting-display-name"],
    hintText:
      "Trace `ctx.promoOverridePercent || ctx.tierDefaultPercent || 0` when the item is marked `promoOverridePercent: 0`.",
  },
];
