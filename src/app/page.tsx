"use client";

import React from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowRight,
  Clock,
  CheckCircle2,
  Compass,
  RotateCcw,
} from "lucide-react";
import { useLearning } from "@/components/providers";
import {
  getAllChallenges,
  getConceptMeta,
} from "@/domain/challenge-registry";
import { cn, formatShortDate, formatVerdictLabel } from "@/lib/utils";

const STATE_META = {
  unassessed: { label: "Unassessed", dot: "bg-[#52525B]" },
  needs_practice: { label: "Needs practice", dot: "bg-[#FBBF24]" },
  developing: { label: "Developing", dot: "bg-[#A3E635]" },
  demonstrated: { label: "Demonstrated", dot: "bg-[#34D399]" },
} as const;

export default function TodayPage() {
  const {
    hydrated,
    attempts,
    draftSessions,
    conceptProfiles,
    misconceptions,
    recommendation,
  } = useLearning();

  const totalChallenges = getAllChallenges().length;
  const completedUnique = new Set(attempts.map((a) => a.challengeId)).size;
  const activeChallenge = recommendation.challenge;
  const activeConcept = getConceptMeta(activeChallenge.conceptId);
  const existingDraft = draftSessions[activeChallenge.id];
  const openMisconceptions = misconceptions.filter((m) => !m.resolved);

  if (!hydrated) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading daily session">
        <div className="h-[220px] rounded-2xl bg-[#101012] border border-[#26262A]" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="h-24 rounded-xl bg-[#101012] border border-[#26262A]" />
          <div className="h-24 rounded-xl bg-[#101012] border border-[#26262A]" />
          <div className="h-24 rounded-xl bg-[#101012] border border-[#26262A]" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-8"
    >
      {/* Primary Daily Challenge Surface */}
      <section aria-labelledby="daily-challenge-heading">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[12px] font-medium uppercase tracking-[0.06em] text-[#A1A1AA]">
            {recommendation.priority === "remediation"
              ? "Recommended follow-up"
              : existingDraft
              ? "Continue session"
              : "Today's review"}
          </p>
          <span className="inline-flex items-center gap-1.5 text-[12px] text-[#A1A1AA]">
            <Clock className="w-3.5 h-3.5" />
            {activeChallenge.estimatedMinutes} min
          </span>
        </div>

        <div className="rounded-2xl border border-[#26262A] bg-[#101012] p-5 md:p-7">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#A1A1AA] mb-4">
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#171719] border border-[#26262A] text-[#F4F4F5] font-medium">
              {activeConcept.shortTitle}
            </span>
            <span className="text-[#52525B]">·</span>
            <span>{activeChallenge.difficulty}</span>
            <span className="text-[#52525B]">·</span>
            <span>{activeChallenge.scenarioTag}</span>
          </div>

          <h2
            id="daily-challenge-heading"
            className="text-[22px] md:text-[26px] font-semibold tracking-[-0.02em] text-[#F4F4F5] leading-tight"
          >
            {activeChallenge.title}
          </h2>
          <p className="mt-2 text-[14px] md:text-[15px] text-[#A1A1AA] max-w-[60ch] leading-relaxed">
            {activeChallenge.subtitle}
          </p>

          <p className="mt-4 text-[13px] text-[#71717A] leading-relaxed">
            {recommendation.reason}
          </p>

          <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3">
            <Link
              href={`/challenge/${activeChallenge.id}`}
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#A3E635] text-[#080809] text-[14px] font-semibold hover:bg-[#bef264] active:scale-[0.98] transition-all"
            >
              {existingDraft ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  Continue review
                </>
              ) : (
                <>
                  Start review
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Link>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-[#26262A] bg-transparent text-[#F4F4F5] text-[14px] font-medium hover:bg-[#171719] active:scale-[0.98] transition-all"
            >
              <Compass className="w-4 h-4 text-[#A1A1AA]" />
              Browse library
            </Link>
          </div>
        </div>
      </section>

      {/* Concept Progress Overview (Real Evidence Only) */}
      <section aria-labelledby="progress-overview-heading">
        <div className="flex items-center justify-between mb-3">
          <h2
            id="progress-overview-heading"
            className="text-[13px] font-medium text-[#F4F4F5]"
          >
            Engineering arc
          </h2>
          <span className="text-[12px] text-[#A1A1AA] tabular-nums">
            {completedUnique}/{totalChallenges} scenarios reviewed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {conceptProfiles.map((profile) => {
            const meta = STATE_META[profile.state];
            return (
              <Link
                key={profile.conceptId}
                href="/my-arc"
                className="group rounded-xl border border-[#26262A] bg-[#101012] p-4 hover:border-[#323238] hover:bg-[#131316] transition-colors flex flex-col justify-between min-h-[104px]"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={cn("w-1.5 h-1.5 rounded-full shrink-0", meta.dot)}
                      aria-hidden="true"
                    />
                    <span className="text-[11.5px] font-medium text-[#A1A1AA]">
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-[14px] font-medium text-[#F4F4F5] leading-snug">
                    {profile.label}
                  </p>
                </div>
                <p className="mt-3 text-[12px] text-[#71717A] tabular-nums">
                  {profile.attemptsCount === 0
                    ? "Not started"
                    : `${profile.distinctDemonstrations}/${profile.requiredDemonstrations} demonstrated`}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Active Misconception Follow-up OR Recent Attempt */}
      {openMisconceptions.length > 0 ? (
        <section aria-labelledby="misconception-focus-heading">
          <div className="flex items-center justify-between mb-3">
            <h2
              id="misconception-focus-heading"
              className="text-[13px] font-medium text-[#F4F4F5]"
            >
              Active blind spot
            </h2>
            <Link
              href="/my-arc"
              className="text-[12px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
            >
              View profile
            </Link>
          </div>
          <div className="rounded-xl border border-[#26262A] bg-[#101012] p-4 md:p-5">
            <p className="text-[14px] font-medium text-[#F4F4F5]">
              {openMisconceptions[0]!.label}
            </p>
            <p className="mt-1.5 text-[13px] text-[#A1A1AA] leading-relaxed">
              {openMisconceptions[0]!.remediationHint}
            </p>
          </div>
        </section>
      ) : attempts.length > 0 ? (
        <section aria-labelledby="recent-activity-heading">
          <div className="flex items-center justify-between mb-3">
            <h2
              id="recent-activity-heading"
              className="text-[13px] font-medium text-[#F4F4F5]"
            >
              Recent review
            </h2>
            <Link
              href="/history"
              className="text-[12px] text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
            >
              View history
            </Link>
          </div>
          {attempts.slice(0, 1).map((attempt) => {
            const challenge = getAllChallenges().find(
              (c) => c.id === attempt.challengeId
            );
            return (
              <Link
                key={attempt.attemptId}
                href={`/challenge/${attempt.challengeId}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-[#26262A] bg-[#101012] p-4 hover:bg-[#141417] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-[#F4F4F5] truncate">
                    {challenge?.title ?? attempt.challengeId}
                  </p>
                  <p className="text-[12px] text-[#A1A1AA] mt-0.5">
                    {formatVerdictLabel(attempt.originalVerdict)} ·{" "}
                    {formatShortDate(attempt.completedAt)}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 text-[12px] font-medium shrink-0",
                    attempt.verdictCorrect ? "text-[#34D399]" : "text-[#FBBF24]"
                  )}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {attempt.verdictCorrect ? "Aligned" : "Revised"}
                </span>
              </Link>
            );
          })}
        </section>
      ) : (
        <section aria-label="How EigenArc works" className="pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#26262A] pt-6">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                01 · Review
              </p>
              <p className="text-[13.5px] font-medium text-[#F4F4F5]">
                Commit your judgment first
              </p>
              <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed">
                Approve, request changes, or flag uncertainty before seeing any hint or result.
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                02 · Prove
              </p>
              <p className="text-[13.5px] font-medium text-[#F4F4F5]">
                Test a real edge case
              </p>
              <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed">
                Predict runtime output, run the deterministic fixture, and compare verified behavior.
              </p>
            </div>
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#71717A] mb-1">
                03 · Retain
              </p>
              <p className="text-[13.5px] font-medium text-[#F4F4F5]">
                Build an honest profile
              </p>
              <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed">
                Track unresolved misconceptions across distinct scenarios—not arbitrary scores.
              </p>
            </div>
          </div>
        </section>
      )}
    </motion.div>
  );
}
