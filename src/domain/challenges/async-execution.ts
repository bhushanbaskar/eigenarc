import type { Challenge } from "../schema";

export const asyncExecutionChallenges: Challenge[] = [
  {
    id: "parallel-notify-foreach",
    version: "1.0.0",
    title: "Batch Notification Dispatch",
    subtitle: "Async callback inside `forEach` resolves the parent function before delivery completes",
    scenarioTag: "Notifications",
    language: "typescript",
    difficulty: "Intermediate",
    conceptId: "async-execution",
    role: "defective",
    estimatedMinutes: 4,
    fileName: "notifyUsers.ts",
    requirements: [
      "Send a notification to every recipient in `userIds`.",
      "Do not return `{ dispatchedCount }` until all delivery promises have settled.",
      "Only count deliveries that actually completed.",
    ],
    sourceCode: `export async function notifyUsers(
  userIds: string[],
  send: (id: string) => Promise<void>
): Promise<{ dispatchedCount: number }> {
  let dispatchedCount = 0;

  userIds.forEach(async (id) => {
    await send(id);
    dispatchedCount += 1;
  });

  return { dispatchedCount };
}`,
    correctVerdict: "request_changes",
    relevantLines: [7, 8, 9, 10, 12],
    rubric: {
      coreInsight:
        "`Array.prototype.forEach` ignores returned promises. `notifyUsers` returns `{ dispatchedCount: 0 }` immediately after scheduling the callbacks, before any `await send(id)` finishes. Use `Promise.all(userIds.map(...))` or `for...of` with `await`.",
      acceptableEvidenceSignals: [
        "foreach ignores",
        "doesn't await",
        "does not await",
        "returns 0",
        "before",
        "promise.all",
        "for...of",
        "map",
        "unawaited",
      ],
      misconceptionSignals: {
        "foreach-awaits-async": [
          "async callback pauses foreach",
          "waits for each send",
          "returns total count",
          "dispatchedCount will be 3",
          "looks correct",
        ],
        "unhandled-partial-failure": [
          "try catch only",
          "add console.log",
        ],
      },
      commonBlindSpot:
        "Assuming `async` inside a `.forEach()` callback causes the enclosing `async` function to wait for each iteration.",
    },
    testFixtures: [
      {
        id: "three-pending-sends",
        label: "Three async recipients",
        scenario: "Three notifications resolve asynchronously on the next microtask/scheduler tick.",
        inputDisplay: 'userIds: ["u1", "u2", "u3"]',
        isRegressionCase: true,
        expectedDisplay: "{ dispatchedCount: 3 } (after all settle)",
        expectedSummary: "Returned count matches the 3 completed deliveries when the function resolves.",
        predictionOptions: [
          {
            id: "pred-3",
            label: "Returns { dispatchedCount: 3 }",
            detail: "Waits for all three `send` calls before returning.",
          },
          {
            id: "pred-0",
            label: "Returns { dispatchedCount: 0 }",
            detail: "`forEach` does not await promises, so the function returns before increments run.",
          },
          {
            id: "pred-err",
            label: "Throws SyntaxError",
            detail: "`async` cannot be passed to `forEach`.",
          },
        ],
        correctPredictionOptionId: "pred-0",
      },
      {
        id: "empty-list",
        label: "Empty recipient list",
        scenario: "No users match the notification filter.",
        inputDisplay: "userIds: []",
        isRegressionCase: false,
        expectedDisplay: "{ dispatchedCount: 0 }",
        expectedSummary: "Returns 0 immediately with no send calls.",
        predictionOptions: [
          {
            id: "pred-0",
            label: "Returns { dispatchedCount: 0 }",
            detail: "Loop body never executes.",
          },
          {
            id: "pred-err",
            label: "Throws an error",
            detail: "Empty list causes a failure.",
          },
        ],
        correctPredictionOptionId: "pred-0",
      },
    ],
    allowedMisconceptionIds: [
      "foreach-awaits-async",
      "unhandled-partial-failure",
    ],
    verifiedCorrectionCode: `export async function notifyUsers(
  userIds: string[],
  send: (id: string) => Promise<void>
): Promise<{ dispatchedCount: number }> {
  await Promise.all(userIds.map((id) => send(id)));
  return { dispatchedCount: userIds.length };
}`,
    correctionSummary:
      "Collect promises with `.map()` and await them using `Promise.all` before returning the final count.",
    principleTitle: "Promise Ownership in Iteration",
    principleSummary:
      "`forEach` discards callback return values, so async callbacks detach from the caller's control flow. Always collect promises (`map` + `Promise.all`/`Promise.allSettled`) or await in a `for...of` loop.",
    whatHappened:
      "`forEach` invoked all three async callbacks synchronously up to their first `await send(id)` and immediately returned `undefined`. `notifyUsers` resolved with `{ dispatchedCount: 0 }` while the sends were still in flight — and any rejection became unhandled.",
    suggestedReviewComment:
      "`Array.prototype.forEach` ignores returned promises, so `notifyUsers` resolves with `dispatchedCount: 0` before `send()` completes and won't catch rejections. Let's use `await Promise.all(userIds.map((id) => send(id)))` (or `Promise.allSettled` if partial success is desired).",
    docReference: {
      title: "Array.prototype.forEach()",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/forEach",
      summary:
        "forEach() does not wait for promises and always returns undefined; async functions passed to it run detached.",
    },
    relatedChallengeIds: ["sequential-ledger-audit", "order-batch-promise-all"],
    hintText:
      "Does `Array.prototype.forEach` do anything with the Promise returned by its callback?",
  },
  {
    id: "sequential-ledger-audit",
    version: "1.0.0",
    title: "Ordered Ledger Posting",
    subtitle: "Deliberate sequential `await` in `for...of` preserves strict ordering",
    scenarioTag: "Ledger Pipeline",
    language: "typescript",
    difficulty: "Intermediate",
    conceptId: "async-execution",
    role: "contrast",
    estimatedMinutes: 3,
    fileName: "postLedgerEntries.ts",
    requirements: [
      "Post each ledger entry strictly in array order so entry N+1 sees entry N's committed state.",
      "Stop immediately if an entry fails to post so the ledger does not skip ahead.",
      "Return the ordered list of posted entry IDs.",
    ],
    sourceCode: `export async function postLedgerEntries(
  entryIds: string[],
  commit: (id: string) => Promise<void>
): Promise<string[]> {
  const posted: string[] = [];

  for (const id of entryIds) {
    await commit(id);
    posted.push(id);
  }

  return posted;
}`,
    correctVerdict: "approve",
    relevantLines: [7, 8, 9],
    rubric: {
      coreInsight:
        "Sequential `await` inside `for...of` is intentional and required here. Converting this to `Promise.all` would overlap commits and violate both strict ordering and fail-fast stop-before-next semantics.",
      acceptableEvidenceSignals: [
        "strict order",
        "sequential",
        "for...of",
        "depends on previous",
        "fail fast",
        "stop immediately",
        "promise.all would violate",
        "correct",
        "approve",
      ],
      misconceptionSignals: {
        "blind-parallelization": [
          "always use promise.all",
          "slow loop",
          "replace with promise.all",
          "should run in parallel",
          "await in loop is always bad",
        ],
        "foreach-awaits-async": [
          "use foreach instead",
        ],
      },
      commonBlindSpot:
        "Treating 'await inside a loop' as an unconditional anti-pattern without checking the ordering requirement.",
    },
    testFixtures: [
      {
        id: "ordered-commit-sequence",
        label: "Variable-latency ordered commits",
        scenario: "First entry resolves later than second if started concurrently; must still finish first.",
        inputDisplay: 'entryIds: ["e1", "e2", "e3"]',
        isRegressionCase: true,
        expectedDisplay: '["e1", "e2", "e3"] (max concurrency: 1)',
        expectedSummary: "Each entry waits for the prior entry to finish; never overlaps.",
        predictionOptions: [
          {
            id: "pred-seq",
            label: "Posts e1, then e2, then e3 (concurrency 1)",
            detail: "`for...of` suspends the loop until each `commit` resolves.",
          },
          {
            id: "pred-par",
            label: "Starts all three together (concurrency 3)",
            detail: "Loop dispatches all promises simultaneously.",
          },
          {
            id: "pred-empty",
            label: "Returns []",
            detail: "Loop exits before promises settle.",
          },
        ],
        correctPredictionOptionId: "pred-seq",
      },
      {
        id: "fail-fast-middle",
        label: "Failure on second entry",
        scenario: "`e2` rejects; `e3` must never be attempted.",
        inputDisplay: 'entryIds: ["e1", "e2 (rejects)", "e3"]',
        isRegressionCase: false,
        expectedDisplay: 'Rejects; committed: ["e1"]',
        expectedSummary: "Stops before `e3` is ever called.",
        predictionOptions: [
          {
            id: "pred-stop",
            label: "Stops after e2 rejects; e3 never runs",
            detail: "Rejected `await` exits the loop immediately.",
          },
          {
            id: "pred-all",
            label: "Still attempts e3",
            detail: "Continues iterating after rejection.",
          },
        ],
        correctPredictionOptionId: "pred-stop",
      },
    ],
    allowedMisconceptionIds: ["blind-parallelization", "foreach-awaits-async"],
    verifiedCorrectionCode: null,
    correctionSummary: null,
    principleTitle: "Concurrency Is a Requirement, Not a Default",
    principleSummary:
      "`await` inside `for...of` is the right tool when operations depend on prior side effects, strict ordering, or rate limits. Parallelize with `Promise.all` only when tasks are independent.",
    whatHappened:
      "The `for...of` loop suspends cleanly at line 8 until `commit(id)` resolves. Peak concurrency stays at 1, `posted` matches the exact input order, and a failure on `e2` prevents `e3` from ever starting.",
    suggestedReviewComment:
      "Approved — sequential `await` in `for...of` matches the strict ordering and stop-on-failure ledger requirements.",
    docReference: {
      title: "for...of statement",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...of",
      summary:
        "Using `await` inside a `for...of` loop executes asynchronous steps sequentially in iteration order.",
    },
    relatedChallengeIds: ["parallel-notify-foreach", "order-batch-promise-all"],
    hintText:
      "Ask what would happen to the ledger invariant if `e1` and `e2` ran concurrently.",
  },
  {
    id: "order-batch-promise-all",
    version: "1.0.0",
    title: "Partial-Failure Webhook Sync",
    subtitle: "`Promise.all` discards fulfilled results when a single webhook fails",
    scenarioTag: "Order Sync",
    language: "typescript",
    difficulty: "Applied",
    conceptId: "async-execution",
    role: "transfer",
    estimatedMinutes: 5,
    fileName: "syncOrders.ts",
    requirements: [
      "Dispatch webhook updates for all orders concurrently.",
      "One failing order must NOT hide or abort the status report for the other orders.",
      "Return `{ succeededIds, failedIds }` reflecting every order's outcome.",
    ],
    sourceCode: `export async function syncOrderWebhooks(
  orderIds: string[],
  deliver: (id: string) => Promise<void>
): Promise<{ succeededIds: string[]; failedIds: string[] }> {
  const results = await Promise.all(
    orderIds.map(async (id) => {
      await deliver(id);
      return id;
    })
  );

  return { succeededIds: results, failedIds: [] };
}`,
    correctVerdict: "request_changes",
    relevantLines: [5, 12],
    rubric: {
      coreInsight:
        "`Promise.all` fails fast on the first rejection, throwing away the outcomes of all other orders and never populating `failedIds`. Use `Promise.allSettled` to collect both fulfilled and rejected outcomes.",
      acceptableEvidenceSignals: [
        "promise.allsettled",
        "allsettled",
        "fail fast",
        "fails fast",
        "one failure",
        "rejects entire",
        "failedids",
        "never populated",
        "partial failure",
      ],
      misconceptionSignals: {
        "unhandled-partial-failure": [
          "promise.all returns all results",
          "failedIds catches errors",
          "waits for all then skips",
          "looks fine",
        ],
        "foreach-awaits-async": [
          "use foreach",
        ],
      },
      commonBlindSpot:
        "Assuming `Promise.all` waits for every promise and returns a mixed result array.",
    },
    testFixtures: [
      {
        id: "one-webhook-fails",
        label: "Second webhook returns 500",
        scenario: "Order `o2` fails while `o1` and `o3` succeed concurrently.",
        inputDisplay: 'orderIds: ["o1", "o2 (fails)", "o3"]',
        isRegressionCase: true,
        expectedDisplay: '{ succeededIds: ["o1", "o3"], failedIds: ["o2"] }',
        expectedSummary: "Captures both successes and the single failure without throwing.",
        predictionOptions: [
          {
            id: "pred-partial",
            label: 'Returns { succeededIds: ["o1", "o3"], failedIds: ["o2"] }',
            detail: "Collects every order's outcome.",
          },
          {
            id: "pred-reject",
            label: "Rejects the whole promise",
            detail: "`Promise.all` fails fast on `o2`, discarding `o1` and `o3` outcomes.",
          },
          {
            id: "pred-empty-fail",
            label: 'Returns { succeededIds: ["o1", "o3"], failedIds: [] }',
            detail: "Silently drops `o2` from both arrays.",
          },
        ],
        correctPredictionOptionId: "pred-reject",
      },
      {
        id: "all-succeed",
        label: "All webhooks succeed",
        scenario: "Every order webhook resolves cleanly.",
        inputDisplay: 'orderIds: ["o1", "o2"]',
        isRegressionCase: false,
        expectedDisplay: '{ succeededIds: ["o1", "o2"], failedIds: [] }',
        expectedSummary: "All IDs appear in `succeededIds`.",
        predictionOptions: [
          {
            id: "pred-ok",
            label: 'Returns { succeededIds: ["o1", "o2"], failedIds: [] }',
            detail: "When nothing rejects, `Promise.all` returns all IDs.",
          },
          {
            id: "pred-reject",
            label: "Rejects the promise",
            detail: "Always throws.",
          },
        ],
        correctPredictionOptionId: "pred-ok",
      },
    ],
    allowedMisconceptionIds: [
      "unhandled-partial-failure",
      "foreach-awaits-async",
    ],
    verifiedCorrectionCode: `export async function syncOrderWebhooks(
  orderIds: string[],
  deliver: (id: string) => Promise<void>
): Promise<{ succeededIds: string[]; failedIds: string[] }> {
  const outcomes = await Promise.allSettled(
    orderIds.map((id) => deliver(id))
  );

  const succeededIds: string[] = [];
  const failedIds: string[] = [];

  outcomes.forEach((outcome, index) => {
    const id = orderIds[index]!;
    if (outcome.status === "fulfilled") {
      succeededIds.push(id);
    } else {
      failedIds.push(id);
    }
  });

  return { succeededIds, failedIds };
}`,
    correctionSummary:
      "Replace `Promise.all` with `Promise.allSettled` and partition fulfilled vs. rejected results.",
    principleTitle: "Fail-Fast vs. Settle-All Concurrency",
    principleSummary:
      "Choose `Promise.all` when all tasks must succeed together. Choose `Promise.allSettled` (or per-item error capture) when partial success must be reported.",
    whatHappened:
      "Because `Promise.all` rejects as soon as `deliver(\"o2\")` rejects, the caller receives an exception instead of a report. `failedIds` is hardcoded to `[]`, so it can never reflect failed webhooks.",
    suggestedReviewComment:
      "`Promise.all` rejects immediately when a single webhook fails, losing the outcomes of the other orders and leaving `failedIds` unused. Switching to `Promise.allSettled` will let us report both `succeededIds` and `failedIds`.",
    docReference: {
      title: "Promise.allSettled()",
      source: "MDN Web Docs",
      url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled",
      summary:
        "Returns a promise that fulfills after all given promises have settled, with each outcome described as fulfilled or rejected.",
    },
    relatedChallengeIds: ["parallel-notify-foreach", "sequential-ledger-audit"],
    hintText:
      "Look at `failedIds: []` on line 12 and ask how `Promise.all` reacts when a single item rejects.",
  },
];
