"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MotionConfig } from "motion/react";
import type {
  AttemptRecord,
  ConceptProfile,
  DraftSession,
  MisconceptionEvidence,
  StorageEnvelope,
} from "@/domain/schema";
import {
  appendAttemptDeduplicated,
  createBrowserStorageAdapter,
  createEmptyEnvelope,
  removeDraftSession,
  upsertDraftSession,
} from "@/domain/storage";
import {
  computeConceptProfiles,
  computeMisconceptionEvidence,
  recommendNextChallenge,
  type AdaptiveRecommendation,
} from "@/domain/adaptive-scheduler";

interface LearningContextValue {
  hydrated: boolean;
  attempts: AttemptRecord[];
  draftSessions: Record<string, DraftSession>;
  conceptProfiles: ConceptProfile[];
  misconceptions: MisconceptionEvidence[];
  recommendation: AdaptiveRecommendation;
  getDraft: (challengeId: string) => DraftSession | undefined;
  saveDraft: (draft: DraftSession) => void;
  clearDraft: (challengeId: string) => void;
  recordAttempt: (attempt: AttemptRecord) => void;
  resetAllData: () => void;
}

const LearningContext = createContext<LearningContextValue | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const adapterRef = useRef(createBrowserStorageAdapter());
  const [envelope, setEnvelope] = useState<StorageEnvelope>(() =>
    createEmptyEnvelope()
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = adapterRef.current.read();
    setEnvelope(loaded);
    setHydrated(true);
  }, []);

  const persist = useCallback((updater: (prev: StorageEnvelope) => StorageEnvelope) => {
    setEnvelope((prev) => {
      const next = updater(prev);
      adapterRef.current.write(next);
      return next;
    });
  }, []);

  const saveDraft = useCallback(
    (draft: DraftSession) => {
      persist((prev) => upsertDraftSession(prev, draft));
    },
    [persist]
  );

  const clearDraft = useCallback(
    (challengeId: string) => {
      persist((prev) => removeDraftSession(prev, challengeId));
    },
    [persist]
  );

  const recordAttempt = useCallback(
    (attempt: AttemptRecord) => {
      persist((prev) => appendAttemptDeduplicated(prev, attempt));
    },
    [persist]
  );

  const resetAllData = useCallback(() => {
    adapterRef.current.clear();
    setEnvelope(createEmptyEnvelope());
  }, []);

  const getDraft = useCallback(
    (challengeId: string) => envelope.draftSessions[challengeId],
    [envelope.draftSessions]
  );

  const conceptProfiles = useMemo(
    () => computeConceptProfiles(envelope.attempts),
    [envelope.attempts]
  );

  const misconceptions = useMemo(
    () => computeMisconceptionEvidence(envelope.attempts, conceptProfiles),
    [envelope.attempts, conceptProfiles]
  );

  const recommendation = useMemo(
    () => recommendNextChallenge(envelope.attempts),
    [envelope.attempts]
  );

  const value = useMemo<LearningContextValue>(
    () => ({
      hydrated,
      attempts: envelope.attempts,
      draftSessions: envelope.draftSessions,
      conceptProfiles,
      misconceptions,
      recommendation,
      getDraft,
      saveDraft,
      clearDraft,
      recordAttempt,
      resetAllData,
    }),
    [
      hydrated,
      envelope.attempts,
      envelope.draftSessions,
      conceptProfiles,
      misconceptions,
      recommendation,
      getDraft,
      saveDraft,
      clearDraft,
      recordAttempt,
      resetAllData,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <LearningContext.Provider value={value}>
        {children}
      </LearningContext.Provider>
    </MotionConfig>
  );
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) {
    throw new Error("useLearning must be used inside Providers");
  }
  return ctx;
}
