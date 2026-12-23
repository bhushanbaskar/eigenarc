import type { Challenge } from "../schema";

export const referenceImmutabilityChallenges: Challenge[] = [
  {
    id: "shared-cart-sort-mutate",
    version: "1.0.0",
    title: "Sorted Checkout Summary",
    subtitle: "`Array.prototype.sort` mutates the caller's cart array in place",
    scenarioTag: "Shared State",
    language: "typescript",
    difficulty: "Foundational",
    conceptId: "reference-immutability",
    role: "defective",
    estimatedMinutes: 4,
    fileName: "sortCartItems.ts",
    requirements: [
      "Return cart items sorted from lowest to highest price for the invoice preview.",
      "Do NOT mutate the caller's `cartItems` array (it preserves the user's add-to-cart order).",
    ],
    sourceCode: `export interface CartItem {
  sku: string;
  priceCents: number;
}

export function getPriceSortedPreview(cartItems: CartItem[]): CartItem[] {
  return cartItems.sort((a, b) => a.priceCents - b.priceCents);
}`,
    correctVerdict: "request_changes",
    relevantLines: [7],
    rubric: {
      coreInsight:
        "`Array.prototype.sort()` mutates the array in place and returns the same reference. The caller's `cartItems` array loses its original add-to-cart order. Copy first (`[...cartItems].sort(...)`) or use `cartItems.toSorted(...)`.",
      acceptableEvidenceSignals: [
        "mutates",
        "in place",
        "same reference",
        "copy",
        "spread",
        "tosorted",
        "[...cartitems]",
        "slice()",
        "original order",
      ],
      misconceptionSignals: {
        "sort-returns-copy": [
          "sort returns a new array",
          "doesn't change cartitems",
          "pure function",
          "looks good",
          "safe",
        ],
        "shallow-copy-assumes-deep": [
          "sort only clones references",
        ],
      },
      commonBlindSpot:
        "Seeing `return cartItems.sort(...)` and assuming `.sort()` behaves like `.map()` or `.filter()` by returning a fresh array.",
    },
    testFixtures: [
      {
        id: "preserve-caller-order",
        label: "Caller order after preview",
        scenario: "User added items in order `[B (500), A (200), C (300)]`, then previews invoice sorted by price.",
        inputDisplay: '[{ sku: "B", 500 }, { sku: "A", 200 }, { sku: "C", 300 }]',
        isRegressionCase: true,
        expectedDisplay: 'original: ["B", "A", "C"] | preview: ["A", "C", "B"]',
        expectedSummary: "Preview is sorted while the original array stays in add-to-cart order.",
        predictionOptions: [
          {
            id: "pred-preserved",
            label: 'original stays ["B", "A", "C"]',
            detail: "`.sort()` creates a sorted copy without changing `cartItems`.",
          },
          {
            id: "pred-mutated",
            label: 'original becomes ["A", "C", "B"]',
            detail: "`.sort()` reorders the caller's array in place.",
          },
          {
            id: "pred-empty",
            label: "original is emptied",
            detail: "`.sort()` drains items into the return array.",
          },
        ],
        correctPredictionOptionId: "pred-mutated",
      },
      {
        id: "preview-sorted",
        label: "Preview ascending order",
        scenario: "Verify the returned preview itself is ordered ascending by `priceCents`.",
        inputDisplay: '[{ sku: "B", 500 }, { sku: "A", 200 }]',
        isRegressionCase: false,
        expectedDisplay: 'preview: ["A", "B"]',
        expectedSummary: "Preview shows lowest price first.",
        predictionOptions: [
          {
            id: "pred-asc",
            label: 'Returns ["A", "B"]',
            detail: "Comparator sorts ascending by `priceCents`.",
          },
          {
            id: "pred-desc",
            label: 'Returns ["B", "A"]',
            detail: "Comparator sorts descending.",
          },
        ],
        correctPredictionOptionId: "pred-asc",
      },
    ],
    allowedMisconceptionIds: [
      "sort-returns-copy",
      "shallow-copy-assumes-deep",
    ],
    verifiedCorrectionCode: `export interface CartItem {
  sku: string;
  priceCents: number;
}

export function getPriceSortedPreview(cartItems: CartItem[]): CartItem[] {
  return [...cartItems].sort((a, b) => a.priceCents - b.priceCents);
}`,
    correctionSummary:
      "Copy the array with `[...cartItems]` (or use ES2023 `toSorted`) before sorting so the caller's array is untouched.",
    principleTitle: "Know Mutating vs. Non-Mutating Array Methods",
    principleSummary:
      "Unlike `map` and `filter`, `sort`, `reverse`, and `splice` mutate in place and return the original reference. Clone before calling them on borrowed inputs.",
    whatHappened:
      "Calling `cartItems.sort(...)` reordered the exact array object held by the caller. Both `cartItems` and the returned preview pointed to the same mutated reference, destroying the add-to-cart order.",
    suggestedReviewComment:
      "`Array.prototype.sort()` mutates `cartItems` in place, which breaks the requirement to preserve the caller's add-to-cart order. Please use `[...cartItems].sort(...)` (or `.toSorted(...)` if targeting ES2023+).",
    docReference: {
      title: "Array.prototype.sort()",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort",
      summary:
        "Sorts the elements of an array in place and returns the reference to the same array. Use toSorted() for a copying version.",
    },
    relatedChallengeIds: [
      "local-buffer-normalize",
      "nested-prefs-shallow-copy",
    ],
    hintText:
      "Compare `cartItems === getPriceSortedPreview(cartItems)` in your head.",
  },
  {
    id: "local-buffer-normalize",
    version: "1.0.0",
    title: "Unique Tag Normalization",
    subtitle: "Sorting a freshly allocated local array never leaks mutation to the caller",
    scenarioTag: "Data Pipeline",
    language: "typescript",
    difficulty: "Foundational",
    conceptId: "reference-immutability",
    role: "contrast",
    estimatedMinutes: 3,
    fileName: "normalizeTags.ts",
    requirements: [
      "Return unique, lowercased, trimmed tags sorted alphabetically.",
      "Ignore blank tags.",
      "Never mutate the caller's `rawTags` array.",
    ],
    sourceCode: `export function normalizeTags(rawTags: string[]): string[] {
  const unique = new Set<string>();
  for (const tag of rawTags) {
    const cleaned = tag.trim().toLowerCase();
    if (cleaned.length > 0) unique.add(cleaned);
  }
  const result = Array.from(unique);
  result.sort();
  return result;
}`,
    correctVerdict: "approve",
    relevantLines: [7, 8],
    rubric: {
      coreInsight:
        "Although `result.sort()` is a mutating method, `result` was freshly created by `Array.from(unique)` inside this function. No external reference exists, so `rawTags` is completely untouched and the function is pure.",
      acceptableEvidenceSignals: [
        "freshly created",
        "local array",
        "array.from",
        "does not mutate rawtags",
        "doesn't mutate input",
        "pure",
        "new array",
        "approve",
        "correct",
      ],
      misconceptionSignals: {
        "overcorrecting-immutability": [
          "never use .sort()",
          "replace with tosorted",
          "sort mutates input",
          "mutates rawtags",
          "must copy result first",
        ],
        "sort-returns-copy": [
          "sort doesn't mutate anything",
        ],
      },
      commonBlindSpot:
        "Flagging every `.sort()` call automatically as a mutation bug without checking whether the target array is caller-owned or freshly created.",
    },
    testFixtures: [
      {
        id: "input-stays-intact",
        label: "Caller array remains unchanged",
        scenario: "Caller passes mixed-case duplicates and checks `rawTags` afterward.",
        inputDisplay: '[" React ", "api", "react", "  ", "CSS"]',
        isRegressionCase: true,
        expectedDisplay: 'rawTags unchanged | result: ["api", "css", "react"]',
        expectedSummary: "Output is deduplicated and sorted while `rawTags` is untouched.",
        predictionOptions: [
          {
            id: "pred-pure",
            label: "rawTags is untouched; returns sorted unique tags",
            detail: "`Array.from(unique)` creates a new local array before `.sort()` runs.",
          },
          {
            id: "pred-mutated",
            label: "rawTags is sorted and deduplicated in place",
            detail: "`.sort()` modifies the original `rawTags` reference.",
          },
        ],
        correctPredictionOptionId: "pred-pure",
      },
      {
        id: "only-blanks",
        label: "Only whitespace tags",
        scenario: "Caller passes blank entries.",
        inputDisplay: '["", "   "]',
        isRegressionCase: false,
        expectedDisplay: "[]",
        expectedSummary: "Returns an empty array.",
        predictionOptions: [
          {
            id: "pred-empty",
            label: "Returns []",
            detail: "All entries are filtered out by `cleaned.length > 0`.",
          },
          {
            id: "pred-space",
            label: 'Returns [""]',
            detail: "Empty string is added to the Set.",
          },
        ],
        correctPredictionOptionId: "pred-empty",
      },
    ],
    allowedMisconceptionIds: [
      "overcorrecting-immutability",
      "sort-returns-copy",
    ],
    verifiedCorrectionCode: null,
    correctionSummary: null,
    principleTitle: "Local Mutation vs. Shared Mutation",
    principleSummary:
      "Mutating a freshly allocated local array or object is safe and idiomatic. Immutability bugs occur when mutation escapes to shared or caller-owned references.",
    whatHappened:
      "`Array.from(unique)` allocates a brand-new array that nothing outside `normalizeTags` holds a reference to. Calling `result.sort()` mutates only that local buffer, keeping `rawTags` strictly unmodified.",
    suggestedReviewComment:
      "Looks good — `result` is freshly created via `Array.from(unique)`, so sorting it in place is safe and doesn't mutate `rawTags`.",
    docReference: {
      title: "Array.from()",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/from",
      summary:
        "Creates a new shallow-copied Array instance from an iterable object such as a Set.",
    },
    relatedChallengeIds: [
      "shared-cart-sort-mutate",
      "nested-prefs-shallow-copy",
    ],
    hintText:
      "Does `result` share a reference with `rawTags` when `result.sort()` executes?",
  },
  {
    id: "nested-prefs-shallow-copy",
    version: "1.0.0",
    title: "User Notification Preferences",
    subtitle: "Shallow object spread shares nested reference with the global defaults",
    scenarioTag: "Customer Prefs",
    language: "typescript",
    difficulty: "Applied",
    conceptId: "reference-immutability",
    role: "transfer",
    estimatedMinutes: 5,
    fileName: "createUserPrefs.ts",
    requirements: [
      "Create a new preferences object initialized from `DEFAULT_PREFS`.",
      "Allow toggling a user's `notifications.email` setting without affecting `DEFAULT_PREFS` or other users.",
    ],
    sourceCode: `export interface UserPrefs {
  theme: "dark" | "light";
  notifications: { email: boolean; push: boolean };
}

export const DEFAULT_PREFS: UserPrefs = {
  theme: "dark",
  notifications: { email: true, push: false },
};

export function createUserPrefs(disableEmail: boolean): UserPrefs {
  const prefs = { ...DEFAULT_PREFS };
  if (disableEmail) {
    prefs.notifications.email = false;
  }
  return prefs;
}`,
    correctVerdict: "request_changes",
    relevantLines: [12, 14],
    rubric: {
      coreInsight:
        "Object spread (`{ ...DEFAULT_PREFS }`) performs only a *shallow* copy. `prefs.notifications` still points to the same nested object as `DEFAULT_PREFS.notifications`, so line 14 mutates the global defaults for every subsequent user.",
      acceptableEvidenceSignals: [
        "shallow copy",
        "nested object",
        "same reference",
        "mutates default_prefs",
        "spread only copies top level",
        "deep copy",
        "structuredclone",
        "notifications: { ...default_prefs.notifications",
      ],
      misconceptionSignals: {
        "shallow-copy-assumes-deep": [
          "spread creates a deep copy",
          "default_prefs is safe",
          "prefs is a brand new object",
          "looks good",
          "approve",
        ],
        "sort-returns-copy": [
          "spread is immutable",
        ],
      },
      commonBlindSpot:
        "Seeing `{ ...DEFAULT_PREFS }` and assuming every nested object inside `prefs` is independently cloned.",
    },
    testFixtures: [
      {
        id: "second-user-affected",
        label: "Second user after first disables email",
        scenario: "User A calls `createUserPrefs(true)`, then User B calls `createUserPrefs(false)`.",
        inputDisplay: "createUserPrefs(true); createUserPrefs(false)",
        isRegressionCase: true,
        expectedDisplay: "DEFAULT_PREFS.notifications.email: true | userB.email: true",
        expectedSummary: "User A opting out must not turn off email for User B or mutate defaults.",
        predictionOptions: [
          {
            id: "pred-isolated",
            label: "userB.notifications.email is true",
            detail: "Object spread clones nested `notifications` for each user.",
          },
          {
            id: "pred-leaked",
            label: "userB.notifications.email is false",
            detail: "Shallow spread shared `notifications`, so User A mutated `DEFAULT_PREFS`.",
          },
          {
            id: "pred-err",
            label: "Throws TypeError on const mutation",
            detail: "`const DEFAULT_PREFS` freezes nested properties.",
          },
        ],
        correctPredictionOptionId: "pred-leaked",
      },
      {
        id: "opt-out-user",
        label: "Single opt-out user",
        scenario: "Verify the first user's own `email` preference is `false`.",
        inputDisplay: "createUserPrefs(true)",
        isRegressionCase: false,
        expectedDisplay: "userA.notifications.email: false",
        expectedSummary: "User A's preference reflects the opt-out.",
        predictionOptions: [
          {
            id: "pred-false",
            label: "userA.notifications.email is false",
            detail: "Property is updated to `false`.",
          },
          {
            id: "pred-true",
            label: "userA.notifications.email is true",
            detail: "Mutation is ignored.",
          },
        ],
        correctPredictionOptionId: "pred-false",
      },
    ],
    allowedMisconceptionIds: [
      "shallow-copy-assumes-deep",
      "sort-returns-copy",
    ],
    verifiedCorrectionCode: `export interface UserPrefs {
  theme: "dark" | "light";
  notifications: { email: boolean; push: boolean };
}

export const DEFAULT_PREFS: UserPrefs = {
  theme: "dark",
  notifications: { email: true, push: false },
};

export function createUserPrefs(disableEmail: boolean): UserPrefs {
  return {
    ...DEFAULT_PREFS,
    notifications: {
      ...DEFAULT_PREFS.notifications,
      email: disableEmail ? false : DEFAULT_PREFS.notifications.email,
    },
  };
}`,
    correctionSummary:
      "Clone the nested `notifications` object (or use `structuredClone`) instead of mutating the shared nested reference.",
    principleTitle: "Spread Syntax Performs a Shallow Copy",
    principleSummary:
      "`{ ...obj }` and `[...arr]` only duplicate top-level properties. Nested objects and arrays remain shared references unless explicitly cloned.",
    whatHappened:
      "Line 12 created a new top-level object, but `prefs.notifications === DEFAULT_PREFS.notifications`. When User A disabled email on line 14, the shared global default flipped to `false`, silently disabling email notifications for every future user.",
    suggestedReviewComment:
      "`{ ...DEFAULT_PREFS }` only shallow-copies top-level fields, so `prefs.notifications.email = false` mutates `DEFAULT_PREFS.notifications` globally. Let's clone the nested `notifications` object (or use `structuredClone`).",
    docReference: {
      title: "Shallow copy",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Glossary/Shallow_copy",
      summary:
        "A shallow copy shares the same nested object references as the source, so mutating nested properties affects both.",
    },
    relatedChallengeIds: [
      "shared-cart-sort-mutate",
      "local-buffer-normalize",
    ],
    hintText:
      "Check whether `prefs.notifications === DEFAULT_PREFS.notifications` is true after line 12.",
  },
];
