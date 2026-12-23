import type { ExecutionResult, ExecutionTraceStep } from "./schema";
import { getChallengeById } from "./challenge-registry";

type ExecutionVariant = "original" | "corrected";

interface FixtureOutput {
  passed: boolean;
  expectedDisplay: string;
  actualDisplay: string;
  assertionMessage: string;
  trace: ExecutionTraceStep[];
}

type FixtureRunner = (variant: ExecutionVariant) => Promise<FixtureOutput>;

/**
 * Trusted, deterministic fixture implementations.
 * No eval, no new Function, and no arbitrary user/LLM code execution.
 * Every asynchronous fixture uses controlled deferred promises so results
 * never depend on wall-clock timers.
 */

interface Deferred<T = void> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => {
    queueMicrotask(() => queueMicrotask(resolve));
  });
}

// ---------------------------------------------------------------------------
// 1. Falsy vs. Nullish implementations
// ---------------------------------------------------------------------------

function retryOriginal(options: { url: string; maxRetries?: number | null }): number {
  const DEFAULT_RETRIES = 3;
  const maxRetries = options.maxRetries || DEFAULT_RETRIES;
  return Math.max(0, maxRetries);
}

function retryCorrected(options: { url: string; maxRetries?: number | null }): number {
  const DEFAULT_RETRIES = 3;
  const maxRetries = options.maxRetries ?? DEFAULT_RETRIES;
  return Math.max(0, maxRetries);
}

function formatGreetingOriginal(profile: { displayName?: string | null }): string {
  const cleaned = (profile.displayName ?? "").trim();
  const label = cleaned || "Guest";
  return `Welcome, ${label}`;
}

function discountOriginal(ctx: {
  subtotalCents: number;
  tierDefaultPercent?: number | null;
  promoOverridePercent?: number | null;
}): number {
  const activeDiscount =
    ctx.promoOverridePercent || ctx.tierDefaultPercent || 0;
  const clamped = Math.min(100, Math.max(0, activeDiscount));
  return Math.round(ctx.subtotalCents * (1 - clamped / 100));
}

function discountCorrected(ctx: {
  subtotalCents: number;
  tierDefaultPercent?: number | null;
  promoOverridePercent?: number | null;
}): number {
  const activeDiscount =
    ctx.promoOverridePercent ?? ctx.tierDefaultPercent ?? 0;
  const clamped = Math.min(100, Math.max(0, activeDiscount));
  return Math.round(ctx.subtotalCents * (1 - clamped / 100));
}

// ---------------------------------------------------------------------------
// 2. Asynchronous Execution implementations
// ---------------------------------------------------------------------------

async function notifyOriginal(
  userIds: string[],
  send: (id: string) => Promise<void>
): Promise<{ dispatchedCount: number }> {
  let dispatchedCount = 0;

  userIds.forEach(async (id) => {
    await send(id);
    dispatchedCount += 1;
  });

  return { dispatchedCount };
}

async function notifyCorrected(
  userIds: string[],
  send: (id: string) => Promise<void>
): Promise<{ dispatchedCount: number }> {
  await Promise.all(userIds.map((id) => send(id)));
  return { dispatchedCount: userIds.length };
}

async function postLedgerOriginal(
  entryIds: string[],
  commit: (id: string) => Promise<void>
): Promise<string[]> {
  const posted: string[] = [];

  for (const id of entryIds) {
    await commit(id);
    posted.push(id);
  }

  return posted;
}

async function syncOrdersOriginal(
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
}

async function syncOrdersCorrected(
  orderIds: string[],
  deliver: (id: string) => Promise<void>
): Promise<{ succeededIds: string[]; failedIds: string[] }> {
  const outcomes = await Promise.allSettled(orderIds.map((id) => deliver(id)));
  const succeededIds: string[] = [];
  const failedIds: string[] = [];

  outcomes.forEach((outcome, index) => {
    const id = orderIds[index];
    if (!id) return;
    if (outcome.status === "fulfilled") {
      succeededIds.push(id);
    } else {
      failedIds.push(id);
    }
  });

  return { succeededIds, failedIds };
}

// ---------------------------------------------------------------------------
// 3. Reference Mutation & Immutability implementations
// ---------------------------------------------------------------------------

interface CartItem {
  sku: string;
  priceCents: number;
}

function sortCartOriginal(cartItems: CartItem[]): CartItem[] {
  return cartItems.sort((a, b) => a.priceCents - b.priceCents);
}

function sortCartCorrected(cartItems: CartItem[]): CartItem[] {
  return [...cartItems].sort((a, b) => a.priceCents - b.priceCents);
}

function normalizeTagsOriginal(rawTags: string[]): string[] {
  const unique = new Set<string>();
  for (const tag of rawTags) {
    const cleaned = tag.trim().toLowerCase();
    if (cleaned.length > 0) unique.add(cleaned);
  }
  const result = Array.from(unique);
  result.sort();
  return result;
}

interface UserPrefs {
  theme: "dark" | "light";
  notifications: { email: boolean; push: boolean };
}

function createPrefsFactory(variant: ExecutionVariant) {
  const defaultPrefs: UserPrefs = {
    theme: "dark",
    notifications: { email: true, push: false },
  };

  const createUserPrefs = (disableEmail: boolean): UserPrefs => {
    if (variant === "original") {
      const prefs = { ...defaultPrefs };
      if (disableEmail) {
        prefs.notifications.email = false;
      }
      return prefs;
    }
    return {
      ...defaultPrefs,
      notifications: {
        ...defaultPrefs.notifications,
        email: disableEmail ? false : defaultPrefs.notifications.email,
      },
    };
  };

  return { defaultPrefs, createUserPrefs };
}

// ---------------------------------------------------------------------------
// Fixture registry mapped by `${challengeId}:${fixtureId}`
// ---------------------------------------------------------------------------

const FIXTURE_RUNNERS: Record<string, FixtureRunner> = {
  "retry-count-zero:explicit-zero": async (variant) => {
    const fn = variant === "original" ? retryOriginal : retryCorrected;
    const input = { url: "/api/charge", maxRetries: 0 };
    const actual = fn(input);
    const passed = actual === 0;
    return {
      passed,
      expectedDisplay: "0",
      actualDisplay: String(actual),
      assertionMessage: passed
        ? "Explicit maxRetries: 0 was preserved."
        : `Expected 0 retries, but received ${actual} because || treated 0 as falsy.`,
      trace: [
        {
          step: 1,
          label: "Call resolveRetryLimit",
          detail: 'Input: { url: "/api/charge", maxRetries: 0 }',
          status: "info",
        },
        {
          step: 2,
          label: variant === "original" ? "Evaluate 0 || 3" : "Evaluate 0 ?? 3",
          detail:
            variant === "original"
              ? "0 is falsy, so logical OR discards 0 and substitutes DEFAULT_RETRIES (3)."
              : "0 is neither null nor undefined, so nullish coalescing preserves 0.",
          status: variant === "original" ? "warn" : "pass",
        },
        {
          step: 3,
          label: "Clamp & return",
          detail: `Math.max(0, ${actual}) => ${actual}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "retry-count-zero:omitted-option": async (variant) => {
    const fn = variant === "original" ? retryOriginal : retryCorrected;
    const actual = fn({ url: "/api/profile" });
    const passed = actual === 3;
    return {
      passed,
      expectedDisplay: "3",
      actualDisplay: String(actual),
      assertionMessage: passed
        ? "Omitted maxRetries defaulted to 3."
        : `Expected 3, received ${actual}.`,
      trace: [
        {
          step: 1,
          label: "Call resolveRetryLimit",
          detail: 'Input: { url: "/api/profile" } (maxRetries is undefined)',
          status: "info",
        },
        {
          step: 2,
          label: "Apply default fallback",
          detail: `undefined triggers DEFAULT_RETRIES => ${actual}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "greeting-display-name:whitespace-name": async () => {
    const input = { displayName: "   " };
    const actual = formatGreetingOriginal(input);
    const passed = actual === "Welcome, Guest";
    return {
      passed,
      expectedDisplay: '"Welcome, Guest"',
      actualDisplay: `"${actual}"`,
      assertionMessage: passed
        ? 'Trimmed empty string intentionally fell back to "Guest".'
        : `Unexpected output: "${actual}"`,
      trace: [
        {
          step: 1,
          label: "Nullish guard & trim",
          detail: '("   " ?? "").trim() => ""',
          status: "info",
        },
        {
          step: 2,
          label: 'Evaluate "" || "Guest"',
          detail: 'Empty string is falsy, so || correctly substitutes "Guest".',
          status: "pass",
        },
        {
          step: 3,
          label: "Return greeting",
          detail: `Output: "${actual}"`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "greeting-display-name:valid-name": async () => {
    const actual = formatGreetingOriginal({ displayName: "  Ananya  " });
    const passed = actual === "Welcome, Ananya";
    return {
      passed,
      expectedDisplay: '"Welcome, Ananya"',
      actualDisplay: `"${actual}"`,
      assertionMessage: passed
        ? "Trimmed display name was preserved."
        : `Unexpected output: "${actual}"`,
      trace: [
        {
          step: 1,
          label: "Trim displayName",
          detail: '"  Ananya  ".trim() => "Ananya"',
          status: "info",
        },
        {
          step: 2,
          label: "Return greeting",
          detail: `Output: "${actual}"`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "discount-rate-nullish:zero-override-beats-tier": async (variant) => {
    const fn = variant === "original" ? discountOriginal : discountCorrected;
    const actual = fn({
      subtotalCents: 10000,
      tierDefaultPercent: 20,
      promoOverridePercent: 0,
    });
    const passed = actual === 10000;
    return {
      passed,
      expectedDisplay: "10000",
      actualDisplay: String(actual),
      assertionMessage: passed
        ? "Explicit 0% override blocked the 20% tier discount."
        : `Expected 10000 cents, received ${actual} cents (20% discount leaked through).`,
      trace: [
        {
          step: 1,
          label: "Resolve activeDiscount",
          detail:
            variant === "original"
              ? "0 || 20 || 0 => 20 (explicit 0 was skipped!)"
              : "0 ?? 20 ?? 0 => 0 (explicit 0 stopped the fallback chain)",
          status: variant === "original" ? "warn" : "pass",
        },
        {
          step: 2,
          label: "Compute discounted total",
          detail: `Math.round(10000 * (1 - ${variant === "original" ? 20 : 0} / 100)) => ${actual}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "discount-rate-nullish:missing-override": async (variant) => {
    const fn = variant === "original" ? discountOriginal : discountCorrected;
    const actual = fn({ subtotalCents: 10000, tierDefaultPercent: 15 });
    const passed = actual === 8500;
    return {
      passed,
      expectedDisplay: "8500",
      actualDisplay: String(actual),
      assertionMessage: passed
        ? "Applied 15% tier default when promoOverridePercent was undefined."
        : `Expected 8500, received ${actual}.`,
      trace: [
        {
          step: 1,
          label: "Resolve activeDiscount",
          detail: "undefined falls back to tierDefaultPercent (15).",
          status: "info",
        },
        {
          step: 2,
          label: "Compute total",
          detail: `Result: ${actual} cents`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "parallel-notify-foreach:three-pending-sends": async (variant) => {
    const fn = variant === "original" ? notifyOriginal : notifyCorrected;
    const userIds = ["u1", "u2", "u3"];
    const deferreds = userIds.map(() => createDeferred<void>());
    const completed: string[] = [];

    const send = async (id: string) => {
      const idx = userIds.indexOf(id);
      const deferred = deferreds[idx];
      if (!deferred) return;
      await deferred.promise;
      completed.push(id);
    };

    const callPromise = fn(userIds, send);
    let resolvedEarly = false;
    let resolvedValue: { dispatchedCount: number } | null = null;

    callPromise.then((res) => {
      resolvedValue = res;
      if (completed.length < userIds.length) {
        resolvedEarly = true;
      }
    });

    await flushMicrotasks();

    // Now deterministically resolve all deferred sends
    for (const d of deferreds) d.resolve();
    const finalResult = await callPromise;
    await flushMicrotasks();

    const passed = finalResult.dispatchedCount === 3 && !resolvedEarly;
    return {
      passed,
      expectedDisplay: "{ dispatchedCount: 3 } (after all settle)",
      actualDisplay: `{ dispatchedCount: ${finalResult.dispatchedCount} }${
        resolvedEarly ? " (returned before sends settled!)" : ""
      }`,
      assertionMessage: passed
        ? "Function waited for all 3 deferred deliveries before returning 3."
        : `Returned dispatchedCount: ${finalResult.dispatchedCount} while 0/3 sends had settled.`,
      trace: [
        {
          step: 1,
          label: "Invoke notifyUsers with 3 deferred promises",
          detail: "None of u1, u2, u3 have resolved yet.",
          status: "info",
        },
        {
          step: 2,
          label:
            variant === "original"
              ? "forEach ignores returned promises"
              : "Promise.all holds function open",
          detail:
            variant === "original"
              ? `notifyUsers resolved immediately with ${JSON.stringify(resolvedValue)}.`
              : "Function remained pending until all 3 deferred sends resolved.",
          status: resolvedEarly ? "warn" : "pass",
        },
        {
          step: 3,
          label: "Verify return value after sends settle",
          detail: `Returned { dispatchedCount: ${finalResult.dispatchedCount} } (completed: ${completed.length}/3)`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "parallel-notify-foreach:empty-list": async (variant) => {
    const fn = variant === "original" ? notifyOriginal : notifyCorrected;
    let called = 0;
    const res = await fn([], async () => {
      called += 1;
    });
    const passed = res.dispatchedCount === 0 && called === 0;
    return {
      passed,
      expectedDisplay: "{ dispatchedCount: 0 }",
      actualDisplay: `{ dispatchedCount: ${res.dispatchedCount} }`,
      assertionMessage: passed
        ? "Empty list returned 0 with no send calls."
        : "Unexpected behavior for empty recipient list.",
      trace: [
        {
          step: 1,
          label: "Invoke notifyUsers([])",
          detail: `send() called ${called} times.`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "sequential-ledger-audit:ordered-commit-sequence": async () => {
    const entryIds = ["e1", "e2", "e3"];
    let inFlight = 0;
    let maxConcurrency = 0;
    const order: string[] = [];

    const result = await postLedgerOriginal(entryIds, async (id) => {
      inFlight += 1;
      maxConcurrency = Math.max(maxConcurrency, inFlight);
      await flushMicrotasks();
      order.push(id);
      inFlight -= 1;
    });

    const passed =
      maxConcurrency === 1 &&
      JSON.stringify(result) === JSON.stringify(["e1", "e2", "e3"]);

    return {
      passed,
      expectedDisplay: '["e1", "e2", "e3"] (max concurrency: 1)',
      actualDisplay: `${JSON.stringify(result)} (max concurrency: ${maxConcurrency})`,
      assertionMessage: passed
        ? "Entries committed strictly in sequence with max concurrency 1."
        : "Ordering or concurrency invariant failed.",
      trace: [
        {
          step: 1,
          label: "Execute for...of with await commit(id)",
          detail: `Committed order: ${JSON.stringify(order)}`,
          status: "info",
        },
        {
          step: 2,
          label: "Check peak concurrency",
          detail: `Max concurrent commits observed: ${maxConcurrency}`,
          status: maxConcurrency === 1 ? "pass" : "fail",
        },
        {
          step: 3,
          label: "Check returned list",
          detail: `Returned: ${JSON.stringify(result)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "sequential-ledger-audit:fail-fast-middle": async () => {
    const attempted: string[] = [];
    let rejected = false;
    try {
      await postLedgerOriginal(["e1", "e2", "e3"], async (id) => {
        attempted.push(id);
        await flushMicrotasks();
        if (id === "e2") throw new Error("Ledger lock conflict");
      });
    } catch {
      rejected = true;
    }

    const passed =
      rejected && JSON.stringify(attempted) === JSON.stringify(["e1", "e2"]);
    return {
      passed,
      expectedDisplay: 'Rejects; attempted: ["e1", "e2"]',
      actualDisplay: `${rejected ? "Rejects" : "Resolved"}; attempted: ${JSON.stringify(attempted)}`,
      assertionMessage: passed
        ? "Stopped immediately on e2 rejection without calling e3."
        : "Did not fail fast as required.",
      trace: [
        {
          step: 1,
          label: "e1 committed",
          detail: "Proceeded to e2 after e1 resolved.",
          status: "pass",
        },
        {
          step: 2,
          label: "e2 rejected",
          detail: `Loop aborted immediately. Attempted: ${JSON.stringify(attempted)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "order-batch-promise-all:one-webhook-fails": async (variant) => {
    const fn = variant === "original" ? syncOrdersOriginal : syncOrdersCorrected;
    const orderIds = ["o1", "o2", "o3"];
    let rejectedMessage: string | null = null;
    let output: { succeededIds: string[]; failedIds: string[] } | null = null;

    try {
      output = await fn(orderIds, async (id) => {
        await flushMicrotasks();
        if (id === "o2") throw new Error("HTTP 500 from webhook");
      });
    } catch (err) {
      rejectedMessage = err instanceof Error ? err.message : String(err);
    }

    const passed =
      rejectedMessage === null &&
      output !== null &&
      JSON.stringify(output.succeededIds) === JSON.stringify(["o1", "o3"]) &&
      JSON.stringify(output.failedIds) === JSON.stringify(["o2"]);

    return {
      passed,
      expectedDisplay: '{ succeededIds: ["o1", "o3"], failedIds: ["o2"] }',
      actualDisplay: rejectedMessage
        ? `Rejected: "${rejectedMessage}"`
        : JSON.stringify(output),
      assertionMessage: passed
        ? "Reported both succeededIds and failedIds without aborting the batch."
        : `Promise rejected ("${rejectedMessage}"), losing o1 and o3 outcomes.`,
      trace: [
        {
          step: 1,
          label: "Dispatch o1, o2, o3 concurrently",
          detail: "o2 rejects with HTTP 500 while o1 and o3 resolve.",
          status: "info",
        },
        {
          step: 2,
          label:
            variant === "original"
              ? "Promise.all fails fast"
              : "Promise.allSettled waits for every item",
          detail:
            variant === "original"
              ? `Entire call rejected with "${rejectedMessage}".`
              : "Partitioned fulfilled and rejected outcomes cleanly.",
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "order-batch-promise-all:all-succeed": async (variant) => {
    const fn = variant === "original" ? syncOrdersOriginal : syncOrdersCorrected;
    const output = await fn(["o1", "o2"], async () => {
      await flushMicrotasks();
    });
    const passed =
      JSON.stringify(output.succeededIds) === JSON.stringify(["o1", "o2"]) &&
      output.failedIds.length === 0;
    return {
      passed,
      expectedDisplay: '{ succeededIds: ["o1", "o2"], failedIds: [] }',
      actualDisplay: JSON.stringify(output),
      assertionMessage: passed
        ? "All orders recorded as succeeded."
        : "Unexpected output when all webhooks succeed.",
      trace: [
        {
          step: 1,
          label: "All deliveries fulfilled",
          detail: `Output: ${JSON.stringify(output)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "shared-cart-sort-mutate:preserve-caller-order": async (variant) => {
    const fn = variant === "original" ? sortCartOriginal : sortCartCorrected;
    const cart: CartItem[] = [
      { sku: "B", priceCents: 500 },
      { sku: "A", priceCents: 200 },
      { sku: "C", priceCents: 300 },
    ];
    const preview = fn(cart);
    const originalOrder = cart.map((i) => i.sku);
    const previewOrder = preview.map((i) => i.sku);
    const sameRef = cart === preview;
    const passed =
      !sameRef &&
      JSON.stringify(originalOrder) === JSON.stringify(["B", "A", "C"]) &&
      JSON.stringify(previewOrder) === JSON.stringify(["A", "C", "B"]);

    return {
      passed,
      expectedDisplay: 'original: ["B", "A", "C"] | preview: ["A", "C", "B"]',
      actualDisplay: `original: ${JSON.stringify(originalOrder)} | preview: ${JSON.stringify(previewOrder)}`,
      assertionMessage: passed
        ? "Preview is sorted and caller cart order was preserved."
        : "cartItems was mutated in place (same array reference returned).",
      trace: [
        {
          step: 1,
          label: "Initial cartItems",
          detail: '["B", "A", "C"]',
          status: "info",
        },
        {
          step: 2,
          label: "Check reference identity (preview === cartItems)",
          detail: sameRef
            ? "true — same array reference was mutated in place!"
            : "false — fresh array copy was sorted.",
          status: sameRef ? "warn" : "pass",
        },
        {
          step: 3,
          label: "Inspect caller array after call",
          detail: `original is now ${JSON.stringify(originalOrder)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "shared-cart-sort-mutate:preview-sorted": async (variant) => {
    const fn = variant === "original" ? sortCartOriginal : sortCartCorrected;
    const preview = fn([
      { sku: "B", priceCents: 500 },
      { sku: "A", priceCents: 200 },
    ]);
    const previewOrder = preview.map((i) => i.sku);
    const passed =
      JSON.stringify(previewOrder) === JSON.stringify(["A", "B"]);
    return {
      passed,
      expectedDisplay: 'preview: ["A", "B"]',
      actualDisplay: `preview: ${JSON.stringify(previewOrder)}`,
      assertionMessage: passed
        ? "Returned preview is sorted ascending by price."
        : "Preview order is incorrect.",
      trace: [
        {
          step: 1,
          label: "Sort by priceCents ascending",
          detail: `Result: ${JSON.stringify(previewOrder)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "local-buffer-normalize:input-stays-intact": async () => {
    const rawTags = [" React ", "api", "react", "  ", "CSS"];
    const snapshot = [...rawTags];
    const result = normalizeTagsOriginal(rawTags);
    const intact = JSON.stringify(rawTags) === JSON.stringify(snapshot);
    const passed =
      intact &&
      JSON.stringify(result) === JSON.stringify(["api", "css", "react"]);
    return {
      passed,
      expectedDisplay: 'rawTags unchanged | result: ["api", "css", "react"]',
      actualDisplay: `${intact ? "rawTags unchanged" : "rawTags MUTATED"} | result: ${JSON.stringify(result)}`,
      assertionMessage: passed
        ? "Local result.sort() kept rawTags completely untouched."
        : "Unexpected mutation or normalization output.",
      trace: [
        {
          step: 1,
          label: "Allocate new local array via Array.from(unique)",
          detail: "No external reference points to `result`.",
          status: "info",
        },
        {
          step: 2,
          label: "Sort local buffer & verify caller array",
          detail: `rawTags stayed ${JSON.stringify(rawTags)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "local-buffer-normalize:only-blanks": async () => {
    const result = normalizeTagsOriginal(["", "   "]);
    const passed = result.length === 0;
    return {
      passed,
      expectedDisplay: "[]",
      actualDisplay: JSON.stringify(result),
      assertionMessage: passed
        ? "Whitespace-only tags were ignored."
        : "Blank tags leaked into output.",
      trace: [
        {
          step: 1,
          label: "Trim & filter blank tags",
          detail: `Result: ${JSON.stringify(result)}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "nested-prefs-shallow-copy:second-user-affected": async (variant) => {
    const { defaultPrefs, createUserPrefs } = createPrefsFactory(variant);
    const userA = createUserPrefs(true);
    const userB = createUserPrefs(false);
    const sharedRef = userA.notifications === defaultPrefs.notifications;
    const passed =
      !sharedRef &&
      defaultPrefs.notifications.email === true &&
      userB.notifications.email === true &&
      userA.notifications.email === false;

    return {
      passed,
      expectedDisplay:
        "DEFAULT_PREFS.notifications.email: true | userB.email: true",
      actualDisplay: `DEFAULT_PREFS.notifications.email: ${defaultPrefs.notifications.email} | userB.email: ${userB.notifications.email}`,
      assertionMessage: passed
        ? "Nested notifications object was cloned independently for each user."
        : "User A mutated the shared DEFAULT_PREFS.notifications reference, turning off email for User B.",
      trace: [
        {
          step: 1,
          label: "User A calls createUserPrefs(true)",
          detail: `userA.notifications.email => ${userA.notifications.email}`,
          status: "info",
        },
        {
          step: 2,
          label: "Check nested reference sharing",
          detail: sharedRef
            ? "userA.notifications === DEFAULT_PREFS.notifications (shared reference!)"
            : "userA.notifications is a distinct cloned object.",
          status: sharedRef ? "warn" : "pass",
        },
        {
          step: 3,
          label: "User B calls createUserPrefs(false)",
          detail: `userB.notifications.email => ${userB.notifications.email}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
  "nested-prefs-shallow-copy:opt-out-user": async (variant) => {
    const { createUserPrefs } = createPrefsFactory(variant);
    const userA = createUserPrefs(true);
    const passed = userA.notifications.email === false;
    return {
      passed,
      expectedDisplay: "userA.notifications.email: false",
      actualDisplay: `userA.notifications.email: ${userA.notifications.email}`,
      assertionMessage: passed
        ? "User A's email notification preference is false."
        : "Expected false for opt-out user.",
      trace: [
        {
          step: 1,
          label: "Call createUserPrefs(true)",
          detail: `userA.notifications.email => ${userA.notifications.email}`,
          status: passed ? "pass" : "fail",
        },
      ],
    };
  },
};

export async function runChallengeFixture(
  challengeId: string,
  fixtureId: string,
  variant: ExecutionVariant = "original"
): Promise<ExecutionResult> {
  const challenge = getChallengeById(challengeId);
  if (!challenge) {
    throw new Error(`Challenge not found: ${challengeId}`);
  }
  const fixture = challenge.testFixtures.find((f) => f.id === fixtureId);
  if (!fixture) {
    throw new Error(
      `Fixture "${fixtureId}" not found for challenge "${challengeId}"`
    );
  }
  if (variant === "corrected" && !challenge.verifiedCorrectionCode) {
    throw new Error(
      `Challenge "${challengeId}" is an acceptable contrast case and has no corrected variant.`
    );
  }

  const runner = FIXTURE_RUNNERS[`${challengeId}:${fixtureId}`];
  if (!runner) {
    throw new Error(`Missing execution runner for ${challengeId}:${fixtureId}`);
  }

  const output = await runner(variant);

  return {
    challengeId,
    fixtureId,
    variant,
    passed: output.passed,
    expectedDisplay: output.expectedDisplay,
    actualDisplay: output.actualDisplay,
    assertionMessage: output.assertionMessage,
    trace: output.trace,
    executedAt: new Date().toISOString(),
    engineNote:
      "Executed against the trusted, deterministic fixture implementation. Passing finite tests verifies these cases only, not complete production correctness.",
  };
}

export function getRegisteredRunnerKeys(): string[] {
  return Object.keys(FIXTURE_RUNNERS);
}
