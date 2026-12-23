import type { Challenge } from "../schema";
import { falsyNullishChallenges } from "./falsy-nullish";
import { asyncExecutionChallenges } from "./async-execution";
import { referenceImmutabilityChallenges } from "./reference-immutability";

export const ALL_CHALLENGES: Challenge[] = [
  ...falsyNullishChallenges,
  ...asyncExecutionChallenges,
  ...referenceImmutabilityChallenges,
];

export {
  falsyNullishChallenges,
  asyncExecutionChallenges,
  referenceImmutabilityChallenges,
};
