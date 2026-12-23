import {
  StorageEnvelopeSchema,
  type AttemptRecord,
  type DraftSession,
  type StorageEnvelope,
} from "./schema";

export const STORAGE_KEY = "eigenarc.learning.v1";

export function createEmptyEnvelope(): StorageEnvelope {
  return {
    schemaVersion: 1,
    attempts: [],
    draftSessions: {},
    dailyChallengeId: null,
    updatedAt: new Date().toISOString(),
  };
}

export interface LearningStoreAdapter {
  read(): StorageEnvelope;
  write(envelope: StorageEnvelope): void;
  clear(): void;
}

export function parseEnvelope(raw: string | null): StorageEnvelope {
  if (!raw) return createEmptyEnvelope();
  try {
    const parsed = JSON.parse(raw);
    const result = StorageEnvelopeSchema.safeParse(parsed);
    if (result.success) {
      return result.data;
    }
    return createEmptyEnvelope();
  } catch {
    return createEmptyEnvelope();
  }
}

export function createBrowserStorageAdapter(): LearningStoreAdapter {
  return {
    read(): StorageEnvelope {
      if (typeof window === "undefined") return createEmptyEnvelope();
      try {
        return parseEnvelope(window.localStorage.getItem(STORAGE_KEY));
      } catch {
        return createEmptyEnvelope();
      }
    },
    write(envelope: StorageEnvelope): void {
      if (typeof window === "undefined") return;
      try {
        const next: StorageEnvelope = {
          ...envelope,
          updatedAt: new Date().toISOString(),
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota / privacy mode write errors gracefully
      }
    },
    clear(): void {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    },
  };
}

/**
 * Pure helper to append an attempt with submissionKey deduplication.
 */
export function appendAttemptDeduplicated(
  envelope: StorageEnvelope,
  attempt: AttemptRecord
): StorageEnvelope {
  const alreadyExists = envelope.attempts.some(
    (item) => item.submissionKey === attempt.submissionKey
  );
  if (alreadyExists) {
    return envelope;
  }
  const nextDrafts = { ...envelope.draftSessions };
  delete nextDrafts[attempt.challengeId];

  return {
    ...envelope,
    attempts: [attempt, ...envelope.attempts].slice(0, 200),
    draftSessions: nextDrafts,
    updatedAt: new Date().toISOString(),
  };
}

export function upsertDraftSession(
  envelope: StorageEnvelope,
  draft: DraftSession
): StorageEnvelope {
  return {
    ...envelope,
    draftSessions: {
      ...envelope.draftSessions,
      [draft.challengeId]: draft,
    },
    updatedAt: new Date().toISOString(),
  };
}

export function removeDraftSession(
  envelope: StorageEnvelope,
  challengeId: string
): StorageEnvelope {
  if (!envelope.draftSessions[challengeId]) return envelope;
  const nextDrafts = { ...envelope.draftSessions };
  delete nextDrafts[challengeId];
  return {
    ...envelope,
    draftSessions: nextDrafts,
    updatedAt: new Date().toISOString(),
  };
}
