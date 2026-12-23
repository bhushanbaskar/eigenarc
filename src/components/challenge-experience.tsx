"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  GitCompareArrows,
  HelpCircle,
  Lightbulb,
  Loader2,
  Play,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import type {
  AssessmentApiResponse,
  Challenge,
  DraftSession,
  ReviewVerdict,
} from "@/domain/schema";
import { getConceptMeta } from "@/domain/challenge-registry";
import { runChallengeFixture } from "@/domain/execution-engine";
import { evaluateReasoningDeterministically } from "@/domain/assessment-engine";
import {
  buildAttemptRecord,
  canCommitReview,
  canRunTest,
  createInitialDraft,
  transitionDraft,
} from "@/domain/review-machine";
import { recommendNextChallenge } from "@/domain/adaptive-scheduler";
import { useLearning } from "./providers";
import { CodeViewer } from "./code-viewer";
import { BottomSheet } from "./bottom-sheet";
import { cn, formatVerdictLabel } from "@/lib/utils";

const STAGES = [
  { id: "review", label: "Review" },
  { id: "prove", label: "Prove" },
  { id: "understand", label: "Understand" },
] as const;

export function ChallengeExperience({ challenge }: { challenge: Challenge }) {
  const {
    hydrated,
    attempts,
    getDraft,
    saveDraft,
    recordAttempt,
    conceptProfiles,
  } = useLearning();

  const conceptMeta = useMemo(
    () => getConceptMeta(challenge.conceptId),
    [challenge.conceptId]
  );

  const [draft, setDraft] = useState<DraftSession>(() =>
    createInitialDraft(challenge)
  );
  const restoredRef = useRef(false);
  const recordedKeyRef = useRef<string | null>(null);

  const [runningTest, setRunningTest] = useState(false);
  const [runningFix, setRunningFix] = useState(false);
  const [assessing, setAssessing] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [diffOpen, setDiffOpen] = useState(false);
  const [copiedComment, setCopiedComment] = useState(false);
  const [execError, setExecError] = useState<string | null>(null);

  // Restore unfinished draft session once localStorage hydrates
  useEffect(() => {
    if (!hydrated || restoredRef.current) return;
    restoredRef.current = true;
    const saved = getDraft(challenge.id);
    if (saved && saved.challengeVersion === challenge.version) {
      setDraft(saved);
      if (saved.usedHint) setShowHint(true);
    }
  }, [hydrated, challenge.id, challenge.version, getDraft]);

  // Persist draft updates automatically while unfinished
  useEffect(() => {
    if (!hydrated || !restoredRef.current) return;
    if (draft.stage === "complete") return;
    saveDraft(draft);
  }, [draft, hydrated, saveDraft]);

  const dispatch = (event: Parameters<typeof transitionDraft>[1]) => {
    setDraft((prev) => transitionDraft(prev, event));
  };

  const activeFixture = useMemo(
    () =>
      challenge.testFixtures.find((f) => f.id === draft.selectedFixtureId) ??
      challenge.testFixtures[0]!,
    [challenge.testFixtures, draft.selectedFixtureId]
  );

  const activeStageIndex =
    draft.stage === "review"
      ? 0
      : draft.stage === "prove"
      ? 1
      : 2;

  const predictionCorrect =
    draft.predictedOptionId !== null &&
    draft.predictedOptionId === activeFixture.correctPredictionOptionId;

  const handleRunOriginalTest = async () => {
    if (!canRunTest(draft) || runningTest) return;
    setExecError(null);
    setRunningTest(true);
    try {
      const result = await runChallengeFixture(
        challenge.id,
        activeFixture.id,
        "original"
      );
      dispatch({ type: "RECORD_ORIGINAL_TEST", result });
    } catch (err) {
      setExecError(
        err instanceof Error ? err.message : "Failed to run test fixture."
      );
    } finally {
      setRunningTest(false);
    }
  };

  const handleRunCorrectedTest = async () => {
    if (!challenge.verifiedCorrectionCode || runningFix) return;
    setExecError(null);
    setRunningFix(true);
    try {
      const result = await runChallengeFixture(
        challenge.id,
        activeFixture.id,
        "corrected"
      );
      dispatch({ type: "RECORD_CORRECTED_TEST", result });
    } catch (err) {
      setExecError(
        err instanceof Error ? err.message : "Failed to run corrected fixture."
      );
    } finally {
      setRunningFix(false);
    }
  };

  const handleProceedToUnderstand = async () => {
    if (!draft.verdict || !draft.originalTestResult || assessing) return;
    setAssessing(true);
    setExecError(null);

    const testResults = [
      {
        fixtureId: draft.originalTestResult.fixtureId,
        variant: draft.originalTestResult.variant,
        passed: draft.originalTestResult.passed,
        expectedDisplay: draft.originalTestResult.expectedDisplay,
        actualDisplay: draft.originalTestResult.actualDisplay,
      },
      ...(draft.correctedTestResult
        ? [
            {
              fixtureId: draft.correctedTestResult.fixtureId,
              variant: draft.correctedTestResult.variant,
              passed: draft.correctedTestResult.passed,
              expectedDisplay: draft.correctedTestResult.expectedDisplay,
              actualDisplay: draft.correctedTestResult.actualDisplay,
            },
          ]
        : []),
    ];

    const payload = {
      challengeId: challenge.id,
      verdict: draft.verdict,
      selectedLines: draft.selectedLines,
      reasoning: draft.reasoning.trim(),
      selectedFixtureId: activeFixture.id,
      predictedOptionId: draft.predictedOptionId ?? "",
      predictionCorrect,
      testResults,
    };

    let response: AssessmentApiResponse;
    try {
      const res = await fetch("/api/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      response = (await res.json()) as AssessmentApiResponse;
    } catch {
      response = {
        source: "fallback",
        fallbackReason: "provider_error",
        assessment: evaluateReasoningDeterministically(challenge, payload),
      };
    }

    const updatedDraft = transitionDraft(draft, {
      type: "COMPLETE_ASSESSMENT",
      response,
    });
    setDraft(updatedDraft);

    // Record attempt once (deduplicated by submissionKey)
    if (recordedKeyRef.current !== updatedDraft.submissionKey) {
      const attempt = buildAttemptRecord(challenge, updatedDraft);
      if (attempt) {
        recordedKeyRef.current = updatedDraft.submissionKey;
        recordAttempt(attempt);
      }
    }

    setAssessing(false);
  };

  const handleCopyComment = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedComment(true);
      setTimeout(() => setCopiedComment(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  const nextRecommendation = useMemo(
    () => recommendNextChallenge(attempts, challenge.id),
    [attempts, challenge.id]
  );

  const conceptProfile = conceptProfiles.find(
    (p) => p.conceptId === challenge.conceptId
  );

  const verdictOptions: Array<{
    value: ReviewVerdict;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { value: "approve", label: "Approve", icon: ThumbsUp },
    { value: "request_changes", label: "Request changes", icon: ThumbsDown },
    { value: "not_sure", label: "Not sure", icon: HelpCircle },
  ];

  const primaryActionDisabled =
    draft.stage === "review"
      ? !canCommitReview(draft)
      : draft.stage === "prove"
      ? !draft.originalTestResult
        ? !canRunTest(draft) || runningTest
        : assessing
      : false;

  const handlePrimaryAction = () => {
    if (draft.stage === "review") {
      dispatch({ type: "COMMIT_REVIEW" });
    } else if (draft.stage === "prove") {
      if (!draft.originalTestResult) {
        void handleRunOriginalTest();
      } else {
        void handleProceedToUnderstand();
      }
    } else if (draft.stage === "understand") {
      dispatch({ type: "MARK_COMPLETE" });
    }
  };

  const primaryActionLabel =
    draft.stage === "review"
      ? "Commit judgment"
      : draft.stage === "prove"
      ? !draft.originalTestResult
        ? runningTest
          ? "Running test…"
          : "Run test fixture"
        : assessing
        ? "Evaluating…"
        : "See explanation"
      : "Finish review";

  return (
    <div className="flex flex-col min-h-[100dvh] bg-[#080809]">
      {/* Focused distraction-free top bar */}
      <header className="sticky top-0 z-30 pt-safe border-b border-[#26262A] bg-[#080809]/95 backdrop-blur-md">
        <div className="h-14 max-w-[1160px] mx-auto px-4 md:px-6 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[40px] px-2 -ml-2 rounded-lg text-[13.5px] font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#171719] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit</span>
          </Link>

          {/* Compact stage progress indicator */}
          <ol
            aria-label="Challenge stages"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            {STAGES.map((stage, idx) => {
              const isCurrent = idx === activeStageIndex && draft.stage !== "complete";
              const isDone = idx < activeStageIndex || draft.stage === "complete";
              return (
                <li key={stage.id} className="flex items-center gap-1.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[12px] font-medium px-2 py-1 rounded-md transition-colors",
                      isCurrent
                        ? "bg-[#171719] text-[#F4F4F5] border border-[#26262A]"
                        : isDone
                        ? "text-[#34D399]"
                        : "text-[#52525B]"
                    )}
                  >
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        isCurrent
                          ? "bg-[#A3E635]"
                          : isDone
                          ? "bg-[#34D399]"
                          : "bg-[#3F3F46]"
                      )}
                    />
                    <span className="hidden xs:inline sm:inline">{stage.label}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <span className="text-[12px] text-[#71717A] shrink-0 hidden sm:inline">
            {conceptMeta.shortTitle}
          </span>
        </div>
      </header>

      {/* Main content area */}
      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 md:px-6 pt-5 pb-28 md:pb-12">
        <AnimatePresence mode="wait">
          {/* STAGE 1: REVIEW */}
          {draft.stage === "review" && (
            <motion.div
              key="stage-review"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left: Requirements + Code */}
              <div className="lg:col-span-7 space-y-4 min-w-0">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#A1A1AA] mb-1.5">
                    <span>{conceptMeta.title}</span>
                    <span className="text-[#52525B]">·</span>
                    <span>{challenge.difficulty}</span>
                    <span className="text-[#52525B]">·</span>
                    <span>{challenge.estimatedMinutes} min</span>
                  </div>
                  <h1 className="text-[20px] md:text-[24px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                    {challenge.title}
                  </h1>
                </div>

                <div className="rounded-xl border border-[#26262A] bg-[#101012] p-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-2">
                    Requirements
                  </p>
                  <ul className="space-y-1.5 text-[13.5px] text-[#E4E4E7] leading-relaxed">
                    {challenge.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="text-[#A3E635] mt-1.5 w-1 h-1 rounded-full shrink-0 bg-[#A3E635]" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <CodeViewer
                  code={challenge.sourceCode}
                  fileName={challenge.fileName}
                  language={challenge.language}
                  interactive
                  selectedLines={draft.selectedLines}
                  onToggleLine={(line) => dispatch({ type: "TOGGLE_LINE", line })}
                />

                {draft.selectedLines.length > 0 && (
                  <p className="text-[12px] text-[#A1A1AA]">
                    Flagged lines:{" "}
                    <span className="font-mono text-[#A3E635]">
                      {draft.selectedLines.join(", ")}
                    </span>
                  </p>
                )}
              </div>

              {/* Right: Verdict & Reasoning */}
              <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-20">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[13px] font-medium text-[#F4F4F5]">
                      Would you approve this change?
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowHint((v) => !v);
                        dispatch({ type: "USE_HINT" });
                      }}
                      className="inline-flex items-center gap-1 text-[12px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      {showHint ? "Hide hint" : "Hint"}
                    </button>
                  </div>

                  <AnimatePresence>
                    {showHint && (
                      <motion.p
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="text-[12.5px] text-[#FBBF24] bg-[#FBBF24]/8 border border-[#FBBF24]/20 rounded-lg px-3 py-2 leading-relaxed overflow-hidden"
                      >
                        {challenge.hintText}
                      </motion.p>
                    )}
                  </AnimatePresence>

                  <div
                    role="radiogroup"
                    aria-label="Review decision"
                    className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2"
                  >
                    {verdictOptions.map((opt) => {
                      const selected = draft.verdict === opt.value;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() =>
                            dispatch({ type: "SET_VERDICT", verdict: opt.value })
                          }
                          className={cn(
                            "flex items-center gap-2.5 min-h-[46px] px-3.5 rounded-xl border text-[13.5px] font-medium transition-all active:scale-[0.98] cursor-pointer",
                            selected
                              ? "border-[#A3E635] bg-[#A3E635]/10 text-[#F4F4F5]"
                              : "border-[#26262A] bg-[#101012] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#323238]"
                          )}
                        >
                          <Icon
                            className={cn(
                              "w-4 h-4 shrink-0",
                              selected ? "text-[#A3E635]" : "text-[#71717A]"
                            )}
                          />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="reasoning-input"
                    className="block text-[13px] font-medium text-[#F4F4F5]"
                  >
                    Why? Explain your reasoning briefly
                  </label>
                  <textarea
                    id="reasoning-input"
                    rows={4}
                    value={draft.reasoning}
                    onChange={(e) =>
                      dispatch({ type: "SET_REASONING", reasoning: e.target.value })
                    }
                    placeholder="What happens at runtime with edge cases or shared state?"
                    className="w-full rounded-xl border border-[#26262A] bg-[#101012] px-3.5 py-2.5 text-[14px] text-[#F4F4F5] placeholder:text-[#52525B] focus:border-[#A3E635] focus:outline-none resize-none leading-relaxed"
                  />
                  <div className="flex items-center justify-between text-[11.5px] text-[#71717A]">
                    <span>Your initial judgment is locked before tests reveal results.</span>
                    <span className="tabular-nums">{draft.reasoning.length}/1200</span>
                  </div>
                </div>

                {/* Desktop CTA */}
                <button
                  type="button"
                  disabled={!canCommitReview(draft)}
                  onClick={() => dispatch({ type: "COMMIT_REVIEW" })}
                  className={cn(
                    "hidden md:flex w-full items-center justify-center gap-2 min-h-[46px] rounded-xl text-[14px] font-semibold transition-all cursor-pointer",
                    canCommitReview(draft)
                      ? "bg-[#A3E635] text-[#080809] hover:bg-[#bef264] active:scale-[0.98]"
                      : "bg-[#171719] text-[#52525B] border border-[#26262A] cursor-not-allowed"
                  )}
                >
                  Commit judgment & prove it
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STAGE 2: PROVE */}
          {draft.stage === "prove" && (
            <motion.div
              key="stage-prove"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left: Fixture Picker + Prediction */}
              <div className="lg:col-span-6 space-y-5 min-w-0">
                <div>
                  <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#A3E635] mb-1">
                    Stage 2 · Prove
                  </p>
                  <h1 className="text-[20px] md:text-[22px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                    Test an edge case against real execution
                  </h1>
                  <p className="text-[13px] text-[#A1A1AA] mt-1">
                    Your locked judgment:{" "}
                    <span className="text-[#F4F4F5] font-medium">
                      {draft.verdict ? formatVerdictLabel(draft.verdict) : ""}
                    </span>
                  </p>
                </div>

                {/* Edge case selector */}
                <div className="space-y-2">
                  <p className="text-[12.5px] font-medium text-[#A1A1AA]">
                    1. Choose a scenario to run
                  </p>
                  <div className="space-y-2">
                    {challenge.testFixtures.map((fixture) => {
                      const active = fixture.id === activeFixture.id;
                      return (
                        <button
                          key={fixture.id}
                          type="button"
                          onClick={() =>
                            dispatch({
                              type: "SELECT_FIXTURE",
                              fixtureId: fixture.id,
                            })
                          }
                          className={cn(
                            "w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer",
                            active
                              ? "border-[#A3E635]/60 bg-[#141512]"
                              : "border-[#26262A] bg-[#101012] hover:bg-[#141417]"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-medium text-[#F4F4F5]">
                              {fixture.label}
                            </span>
                            {fixture.isRegressionCase && (
                              <span className="text-[11px] font-mono text-[#A3E635]">
                                Key case
                              </span>
                            )}
                          </div>
                          <p className="text-[12.5px] text-[#A1A1AA] mt-1">
                            {fixture.scenario}
                          </p>
                          <p className="mt-2 font-mono text-[12px] text-[#E4E4E7] bg-[#080809] border border-[#26262A] rounded-lg px-2.5 py-1.5 overflow-x-auto">
                            {fixture.inputDisplay}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prediction selector */}
                <div className="space-y-2">
                  <p className="text-[12.5px] font-medium text-[#A1A1AA]">
                    2. Predict what the code will actually do
                  </p>
                  <div className="space-y-2">
                    {activeFixture.predictionOptions.map((opt) => {
                      const selected = draft.predictedOptionId === opt.id;
                      const locked = draft.predictionLocked;
                      const isCorrectOpt =
                        opt.id === activeFixture.correctPredictionOptionId;

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={locked}
                          onClick={() =>
                            dispatch({
                              type: "SELECT_PREDICTION",
                              optionId: opt.id,
                            })
                          }
                          className={cn(
                            "w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer disabled:cursor-default",
                            !locked &&
                              selected &&
                              "border-[#A3E635] bg-[#A3E635]/10",
                            !locked &&
                              !selected &&
                              "border-[#26262A] bg-[#101012] hover:border-[#323238]",
                            locked &&
                              isCorrectOpt &&
                              "border-[#34D399]/50 bg-[#34D399]/8",
                            locked &&
                              selected &&
                              !isCorrectOpt &&
                              "border-[#F87171]/50 bg-[#F87171]/8",
                            locked &&
                              !selected &&
                              !isCorrectOpt &&
                              "border-[#26262A] bg-[#0D0D0F] opacity-60"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13.5px] font-medium text-[#F4F4F5]">
                              {opt.label}
                            </span>
                            {locked && isCorrectOpt && (
                              <span className="text-[11px] font-medium text-[#34D399]">
                                Observed
                              </span>
                            )}
                            {locked && selected && !isCorrectOpt && (
                              <span className="text-[11px] font-medium text-[#F87171]">
                                Your pick
                              </span>
                            )}
                          </div>
                          <p className="text-[12px] text-[#A1A1AA] mt-0.5">
                            {opt.detail}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right: Test Execution Console + Visual Trace */}
              <div className="lg:col-span-6 space-y-4 min-w-0 lg:sticky lg:top-20">
                <div className="rounded-xl border border-[#26262A] bg-[#101012] overflow-hidden">
                  <div className="flex items-center justify-between px-4 h-11 border-b border-[#26262A] bg-[#121215]">
                    <span className="text-[12.5px] font-medium text-[#F4F4F5]">
                      Deterministic test runner
                    </span>
                    <button
                      type="button"
                      disabled={!canRunTest(draft) || runningTest}
                      onClick={() => void handleRunOriginalTest()}
                      className={cn(
                        "inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer",
                        canRunTest(draft)
                          ? "bg-[#A3E635] text-[#080809] hover:bg-[#bef264]"
                          : "bg-[#1C1C20] text-[#52525B] cursor-not-allowed"
                      )}
                    >
                      {runningTest ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3 fill-current" />
                      )}
                      {draft.originalTestResult ? "Re-run" : "Run test"}
                    </button>
                  </div>

                  <div className="p-4 space-y-4">
                    {execError && (
                      <p className="text-[12.5px] text-[#F87171] bg-[#F87171]/10 border border-[#F87171]/25 rounded-lg p-3">
                        {execError}
                      </p>
                    )}

                    {!draft.originalTestResult ? (
                      <div className="py-10 text-center space-y-2">
                        <p className="text-[13.5px] text-[#A1A1AA]">
                          {canRunTest(draft)
                            ? "Ready to execute the real fixture implementation."
                            : "Select a prediction on the left to unlock test execution."}
                        </p>
                        <p className="text-[11.5px] text-[#71717A]">
                          Runs trusted TypeScript fixtures deterministically — never simulated.
                        </p>
                      </div>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22 }}
                        className="space-y-4"
                      >
                        {/* Verdict Banner */}
                        <div
                          className={cn(
                            "flex items-start gap-2.5 rounded-xl border p-3.5",
                            draft.originalTestResult.passed
                              ? "border-[#34D399]/30 bg-[#34D399]/8"
                              : "border-[#F87171]/30 bg-[#F87171]/8"
                          )}
                        >
                          {draft.originalTestResult.passed ? (
                            <CheckCircle2 className="w-4.5 h-4.5 text-[#34D399] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4.5 h-4.5 text-[#F87171] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "text-[13.5px] font-semibold",
                                draft.originalTestResult.passed
                                  ? "text-[#34D399]"
                                  : "text-[#F87171]"
                              )}
                            >
                              {draft.originalTestResult.passed
                                ? "Test passed"
                                : "Test failed"}
                            </p>
                            <p className="text-[12.5px] text-[#E4E4E7] mt-0.5 leading-relaxed">
                              {draft.originalTestResult.assertionMessage}
                            </p>
                          </div>
                        </div>

                        {/* Expected vs Actual */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="rounded-lg border border-[#26262A] bg-[#0B0B0D] p-3">
                            <p className="text-[10.5px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                              Expected
                            </p>
                            <p className="font-mono text-[12px] text-[#34D399] break-words">
                              {draft.originalTestResult.expectedDisplay}
                            </p>
                          </div>
                          <div className="rounded-lg border border-[#26262A] bg-[#0B0B0D] p-3">
                            <p className="text-[10.5px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                              Actual observed
                            </p>
                            <p
                              className={cn(
                                "font-mono text-[12px] break-words",
                                draft.originalTestResult.passed
                                  ? "text-[#34D399]"
                                  : "text-[#F87171]"
                              )}
                            >
                              {draft.originalTestResult.actualDisplay}
                            </p>
                          </div>
                        </div>

                        {/* Execution Trace */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                            Execution trace
                          </p>
                          <ol className="space-y-2">
                            {draft.originalTestResult.trace.map((step) => (
                              <li
                                key={step.step}
                                className="flex items-start gap-2.5 text-[12.5px]"
                              >
                                <span
                                  className={cn(
                                    "mt-1.5 w-1.5 h-1.5 rounded-full shrink-0",
                                    step.status === "pass"
                                      ? "bg-[#34D399]"
                                      : step.status === "fail"
                                      ? "bg-[#F87171]"
                                      : step.status === "warn"
                                      ? "bg-[#FBBF24]"
                                      : "bg-[#71717A]"
                                  )}
                                />
                                <div>
                                  <p className="text-[#F4F4F5] font-medium">
                                    {step.label}
                                  </p>
                                  <p className="text-[#A1A1AA] font-mono text-[11.5px] mt-0.5 break-words">
                                    {step.detail}
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* Verified Correction Runner */}
                        {challenge.verifiedCorrectionCode && (
                          <div className="pt-3 border-t border-[#26262A] space-y-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleRunCorrectedTest()}
                                disabled={runningFix}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399] text-[12.5px] font-medium hover:bg-[#34D399]/15 transition-colors cursor-pointer"
                              >
                                {runningFix ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Play className="w-3 h-3 fill-current" />
                                )}
                                Run verified fix
                              </button>
                              <button
                                type="button"
                                onClick={() => setDiffOpen(true)}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#26262A] bg-[#171719] text-[#F4F4F5] text-[12.5px] font-medium hover:bg-[#202024] transition-colors cursor-pointer"
                              >
                                <GitCompareArrows className="w-3.5 h-3.5 text-[#A1A1AA]" />
                                Compare fix
                              </button>
                            </div>

                            {draft.correctedTestResult && (
                              <div className="rounded-lg border border-[#34D399]/30 bg-[#34D399]/8 p-3 text-[12.5px]">
                                <p className="font-semibold text-[#34D399]">
                                  Verified fix {draft.correctedTestResult.passed ? "passed" : "failed"}
                                </p>
                                <p className="text-[#E4E4E7] mt-0.5 font-mono text-[11.5px]">
                                  Actual: {draft.correctedTestResult.actualDisplay}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        <p className="text-[11px] text-[#71717A] leading-relaxed">
                          {draft.originalTestResult.engineNote}
                        </p>
                      </motion.div>
                    )}
                  </div>
                </div>

                {/* Desktop Next Stage Button */}
                {draft.originalTestResult && (
                  <button
                    type="button"
                    disabled={assessing}
                    onClick={() => void handleProceedToUnderstand()}
                    className="hidden md:flex w-full items-center justify-center gap-2 min-h-[46px] rounded-xl bg-[#A3E635] text-[#080809] text-[14px] font-semibold hover:bg-[#bef264] active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {assessing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Evaluating your reasoning…
                      </>
                    ) : (
                      <>
                        Understand why & get feedback
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* STAGE 3: UNDERSTAND */}
          {draft.stage === "understand" && draft.assessmentResponse && (
            <motion.div
              key="stage-understand"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="max-w-[780px] mx-auto space-y-6"
            >
              {/* Summary Header */}
              <div className="space-y-2">
                <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#A3E635]">
                  Stage 3 · Understand
                </p>
                <h1 className="text-[22px] md:text-[26px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                  {challenge.principleTitle}
                </h1>
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[12.5px]">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-medium",
                      draft.verdict === challenge.correctVerdict
                        ? "border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]"
                        : "border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]"
                    )}
                  >
                    {draft.verdict === challenge.correctVerdict ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    Correct verdict: {formatVerdictLabel(challenge.correctVerdict)}
                  </span>
                  <span className="px-2.5 py-1 rounded-full border border-[#26262A] bg-[#101012] text-[#A1A1AA]">
                    Prediction: {predictionCorrect ? "accurate" : "surprising"}
                  </span>
                </div>
              </div>

              {/* Personalized Feedback Card */}
              <section className="rounded-2xl border border-[#26262A] bg-[#101012] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h2 className="text-[13px] font-medium text-[#F4F4F5]">
                    Feedback on your reasoning
                  </h2>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#171719] border border-[#26262A] text-[#A1A1AA]">
                    {draft.assessmentResponse.source === "ai"
                      ? `AI feedback · ${draft.assessmentResponse.model ?? "model"}`
                      : "Standard feedback (AI unavailable)"}
                  </span>
                </div>

                <p className="text-[14px] text-[#E4E4E7] leading-relaxed">
                  {draft.assessmentResponse.assessment.personalizedExplanation}
                </p>

                {draft.assessmentResponse.assessment.evidenceQuoted.length > 0 && (
                  <div className="border-l-2 border-[#A3E635]/50 pl-3 py-0.5 space-y-1">
                    <p className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium">
                      Quoted from your reasoning
                    </p>
                    {draft.assessmentResponse.assessment.evidenceQuoted.map((q, idx) => (
                      <p key={idx} className="text-[13px] text-[#A1A1AA] italic">
                        &ldquo;{q}&rdquo;
                      </p>
                    ))}
                  </div>
                )}
              </section>

              {/* What Happened + Code Highlight */}
              <section className="space-y-3">
                <h2 className="text-[14px] font-semibold text-[#F4F4F5]">
                  What happened at runtime
                </h2>
                <p className="text-[13.5px] text-[#A1A1AA] leading-relaxed">
                  {challenge.whatHappened}
                </p>
                <CodeViewer
                  code={challenge.sourceCode}
                  fileName={challenge.fileName}
                  language={challenge.language}
                  highlightedLines={challenge.relevantLines}
                  highlightTone={
                    challenge.correctVerdict === "approve" ? "success" : "error"
                  }
                  compact
                />
                {challenge.verifiedCorrectionCode && (
                  <button
                    type="button"
                    onClick={() => setDiffOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#A3E635] hover:underline cursor-pointer"
                  >
                    <GitCompareArrows className="w-4 h-4" />
                    Compare original and verified fix
                  </button>
                )}
              </section>

              {/* Suggested PR Comment */}
              <section className="rounded-xl border border-[#26262A] bg-[#101012] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12.5px] font-medium text-[#A1A1AA]">
                    Suggested review comment
                  </h2>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyComment(
                        draft.assessmentResponse?.assessment
                          .suggestedReviewComment ??
                          challenge.suggestedReviewComment
                      )
                    }
                    className="inline-flex items-center gap-1 text-[12px] text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                  >
                    {copiedComment ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#34D399]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="text-[13.5px] text-[#E4E4E7] leading-relaxed">
                  {draft.assessmentResponse.assessment.suggestedReviewComment}
                </p>
              </section>

              {/* Authoritative Doc Reference & Profile Delta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={challenge.docReference.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-xl border border-[#26262A] bg-[#101012] p-4 hover:border-[#323238] transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                      {challenge.docReference.source}
                    </p>
                    <p className="text-[14px] font-medium text-[#F4F4F5] mt-1 inline-flex items-center gap-1.5">
                      {challenge.docReference.title}
                      <ExternalLink className="w-3.5 h-3.5 text-[#71717A] group-hover:text-[#A3E635]" />
                    </p>
                    <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed">
                      {challenge.docReference.summary}
                    </p>
                  </div>
                </a>

                <Link
                  href="/my-arc"
                  className="rounded-xl border border-[#26262A] bg-[#101012] p-4 hover:border-[#323238] transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                      My Arc update
                    </p>
                    <p className="text-[14px] font-medium text-[#F4F4F5] mt-1">
                      {conceptMeta.shortTitle}:{" "}
                      <span className="capitalize text-[#A3E635]">
                        {(conceptProfile?.state ?? "developing").replace("_", " ")}
                      </span>
                    </p>
                    <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed">
                      {conceptProfile?.evidenceSummary ??
                        "Your attempt has been added to your local evidence profile."}
                    </p>
                  </div>
                </Link>
              </div>

              {/* Desktop Complete Button */}
              <div className="hidden md:flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => dispatch({ type: "MARK_COMPLETE" })}
                  className="inline-flex items-center gap-2 min-h-[46px] px-6 rounded-xl bg-[#A3E635] text-[#080809] text-[14px] font-semibold hover:bg-[#bef264] transition-colors cursor-pointer"
                >
                  Finish review
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* COMPLETE STATE */}
          {draft.stage === "complete" && (
            <motion.div
              key="stage-complete"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24, ease: "easeOut" }}
              className="max-w-[520px] mx-auto py-10 md:py-16 text-center space-y-6"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#A3E635]/12 border border-[#A3E635]/30 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-[#A3E635]" />
              </div>

              <div className="space-y-2">
                <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
                  Review saved
                </h1>
                <p className="text-[14px] text-[#A1A1AA] leading-relaxed">
                  You completed <span className="text-[#F4F4F5]">{challenge.title}</span>. Your evidence profile has been updated locally.
                </p>
              </div>

              <div className="rounded-xl border border-[#26262A] bg-[#101012] p-4 text-left space-y-1.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A]">
                  Recommended next
                </p>
                <p className="text-[15px] font-medium text-[#F4F4F5]">
                  {nextRecommendation.challenge.title}
                </p>
                <p className="text-[12.5px] text-[#A1A1AA]">
                  {nextRecommendation.reason}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <Link
                  href={`/challenge/${nextRecommendation.challenge.id}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl bg-[#A3E635] text-[#080809] text-[14px] font-semibold hover:bg-[#bef264] transition-colors"
                >
                  Next challenge
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/my-arc"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-5 rounded-xl border border-[#26262A] text-[#F4F4F5] text-[14px] font-medium hover:bg-[#171719] transition-colors"
                >
                  View My Arc
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Sticky Contextual Action Bar */}
      {draft.stage !== "complete" && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#26262A] bg-[#0B0B0D]/95 backdrop-blur-md px-4 pt-3 pb-safe">
          <button
            type="button"
            disabled={primaryActionDisabled}
            onClick={handlePrimaryAction}
            className={cn(
              "w-full flex items-center justify-center gap-2 min-h-[48px] rounded-xl text-[14.5px] font-semibold transition-all active:scale-[0.98]",
              primaryActionDisabled
                ? "bg-[#171719] text-[#52525B] border border-[#26262A]"
                : "bg-[#A3E635] text-[#080809]"
            )}
          >
            {(runningTest || assessing) && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            <span>{primaryActionLabel}</span>
            {!runningTest && !assessing && <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      )}

      {/* Diff Comparison Bottom Sheet / Modal */}
      {challenge.verifiedCorrectionCode && (
        <BottomSheet
          open={diffOpen}
          onClose={() => setDiffOpen(false)}
          title="Original vs. verified correction"
          description={challenge.correctionSummary ?? undefined}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#F87171]">
                Original implementation
              </p>
              <CodeViewer
                code={challenge.sourceCode}
                language={challenge.language}
                highlightedLines={challenge.relevantLines}
                highlightTone="error"
                compact
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#34D399]">
                Verified correction
              </p>
              <CodeViewer
                code={challenge.verifiedCorrectionCode}
                language={challenge.language}
                highlightedLines={challenge.relevantLines}
                highlightTone="success"
                compact
              />
            </div>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
