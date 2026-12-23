import {
  ChallengeSchema,
  type Challenge,
  type ConceptFamilyId,
  type Difficulty,
  type MisconceptionDefinition,
} from "./schema";
import { ALL_CHALLENGES } from "./challenges";

export interface ConceptFamilyMeta {
  id: ConceptFamilyId;
  title: string;
  shortTitle: string;
  description: string;
  status: "available";
}

export interface PlannedTrackMeta {
  id: string;
  title: string;
  description: string;
  status: "planned";
}

export const CONCEPT_FAMILIES: ConceptFamilyMeta[] = [
  {
    id: "falsy-nullish",
    title: "Falsy vs. Nullish Values",
    shortTitle: "Nullish Semantics",
    description:
      "Distinguish intentional zero, empty-string, and false inputs from absent values across default chains.",
    status: "available",
  },
  {
    id: "async-execution",
    title: "Asynchronous Execution",
    shortTitle: "Async Flow",
    description:
      "Reason about promise ownership, sequential vs. concurrent execution, and partial-failure semantics.",
    status: "available",
  },
  {
    id: "reference-immutability",
    title: "Reference Mutation & Immutability",
    shortTitle: "Immutability",
    description:
      "Spot shared-reference mutations, recognize safe local mutations, and handle shallow vs. deep copies.",
    status: "available",
  },
];

export const PLANNED_TRACKS: PlannedTrackMeta[] = [
  {
    id: "react-rendering",
    title: "React",
    description:
      "Effect dependencies, stale closures, render purity, and key identity trade-offs.",
    status: "planned",
  },
  {
    id: "nodejs-runtime",
    title: "Node.js",
    description:
      "Event loop blocking, stream backpressure, abort signals, and error propagation.",
    status: "planned",
  },
  {
    id: "nextjs-boundaries",
    title: "Next.js",
    description:
      "Server/client boundaries, cache revalidation semantics, and request-time data exposure.",
    status: "planned",
  },
];

export const MISCONCEPTION_CATALOG: Record<string, MisconceptionDefinition> = {
  "falsy-vs-nullish": {
    id: "falsy-vs-nullish",
    conceptId: "falsy-nullish",
    label: "Conflating falsy values with null/undefined",
    shortDescription:
      "Treating `||` as if it only triggers on `null` or `undefined`, overlooking valid `0`, `\"\"`, or `false` inputs.",
    remediationHint:
      "Check domain invariants before choosing a fallback operator: use `??` when `0`/`\"\"`/`false` are meaningful.",
  },
  "missed-boundary-case": {
    id: "missed-boundary-case",
    conceptId: "falsy-nullish",
    label: "Missing boundary-value override",
    shortDescription:
      "Verifying the happy path without tracing explicit boundary values such as `0` or empty input.",
    remediationHint:
      "Always trace the lowest valid value (`0`, `\"\"`, `[]`) through every default or clamp expression.",
  },
  "overcorrecting-nullish": {
    id: "overcorrecting-nullish",
    conceptId: "falsy-nullish",
    label: "Over-correcting to `??` everywhere",
    shortDescription:
      "Assuming `||` is always defective even when empty strings or falsy values *should* fall back.",
    remediationHint:
      "Ask whether `\"\"` or `0` is a valid output for the requirement before replacing `||` with `??`.",
  },
  "foreach-awaits-async": {
    id: "foreach-awaits-async",
    conceptId: "async-execution",
    label: "Assuming `forEach` awaits async callbacks",
    shortDescription:
      "Expecting an enclosing `async` function to pause for promises returned inside `Array.prototype.forEach`.",
    remediationHint:
      "Collect promises with `.map()` and await them with `Promise.all`/`Promise.allSettled`, or use `for...of`.",
  },
  "blind-parallelization": {
    id: "blind-parallelization",
    conceptId: "async-execution",
    label: "Treating sequential `await` as always wrong",
    shortDescription:
      "Flagging `await` inside `for...of` without verifying whether ordering or fail-fast semantics require it.",
    remediationHint:
      "Only parallelize independent operations. Sequential `await` is correct when step N+1 depends on step N.",
  },
  "unhandled-partial-failure": {
    id: "unhandled-partial-failure",
    conceptId: "async-execution",
    label: "Assuming `Promise.all` reports partial failures",
    shortDescription:
      "Expecting `Promise.all` to wait for all results and return failures instead of rejecting immediately.",
    remediationHint:
      "Use `Promise.allSettled` when independent tasks must report both successes and failures.",
  },
  "sort-returns-copy": {
    id: "sort-returns-copy",
    conceptId: "reference-immutability",
    label: "Assuming `.sort()` returns a new array",
    shortDescription:
      "Confusing in-place mutating methods (`sort`, `reverse`, `splice`) with copying methods (`map`, `filter`).",
    remediationHint:
      "Clone borrower-owned arrays with `[...arr]` (or use `.toSorted()`) before sorting.",
  },
  "overcorrecting-immutability": {
    id: "overcorrecting-immutability",
    conceptId: "reference-immutability",
    label: "Flagging safe local mutation as a defect",
    shortDescription:
      "Treating any mutating method as unsafe even when the mutated object was freshly allocated inside the function.",
    remediationHint:
      "Trace reference ownership: mutating a local array you just created cannot leak to the caller.",
  },
  "shallow-copy-assumes-deep": {
    id: "shallow-copy-assumes-deep",
    conceptId: "reference-immutability",
    label: "Assuming object spread performs a deep copy",
    shortDescription:
      "Expecting `{ ...obj }` to clone nested objects, missing shared references below the top level.",
    remediationHint:
      "Spread syntax copies only one level deep. Clone nested objects explicitly or use `structuredClone`.",
  },
};

function validateRegistry(challenges: Challenge[]): Challenge[] {
  const seen = new Set<string>();
  return challenges.map((challenge) => {
    const parsed = ChallengeSchema.parse(challenge);
    if (seen.has(parsed.id)) {
      throw new Error(`Duplicate challenge id in registry: ${parsed.id}`);
    }
    seen.add(parsed.id);
    for (const misconceptionId of parsed.allowedMisconceptionIds) {
      if (!MISCONCEPTION_CATALOG[misconceptionId]) {
        throw new Error(
          `Unknown misconception id "${misconceptionId}" in challenge "${parsed.id}"`
        );
      }
    }
    return parsed;
  });
}

const VALIDATED_CHALLENGES: Challenge[] = validateRegistry(ALL_CHALLENGES);

export function getAllChallenges(): Challenge[] {
  return VALIDATED_CHALLENGES;
}

export function getChallengeById(id: string): Challenge | undefined {
  return VALIDATED_CHALLENGES.find((c) => c.id === id);
}

export function getChallengesByConcept(conceptId: ConceptFamilyId): Challenge[] {
  return VALIDATED_CHALLENGES.filter((c) => c.conceptId === conceptId);
}

export function filterChallenges(options: {
  conceptId?: ConceptFamilyId | "all";
  difficulty?: Difficulty | "all";
  query?: string;
}): Challenge[] {
  const normalizedQuery = (options.query ?? "").trim().toLowerCase();
  return VALIDATED_CHALLENGES.filter((challenge) => {
    if (
      options.conceptId &&
      options.conceptId !== "all" &&
      challenge.conceptId !== options.conceptId
    ) {
      return false;
    }
    if (
      options.difficulty &&
      options.difficulty !== "all" &&
      challenge.difficulty !== options.difficulty
    ) {
      return false;
    }
    if (normalizedQuery) {
      const haystack = [
        challenge.title,
        challenge.subtitle,
        challenge.scenarioTag,
        challenge.principleTitle,
        challenge.conceptId,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }
    return true;
  });
}

export function getConceptMeta(conceptId: ConceptFamilyId): ConceptFamilyMeta {
  const meta = CONCEPT_FAMILIES.find((item) => item.id === conceptId);
  if (!meta) {
    throw new Error(`Unknown concept id: ${conceptId}`);
  }
  return meta;
}
