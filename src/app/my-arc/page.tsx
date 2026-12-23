"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, RotateCcw, Trash2 } from "lucide-react";
import { useLearning } from "@/components/providers";
import { BottomSheet } from "@/components/bottom-sheet";
import { cn, formatShortDate } from "@/lib/utils";

const STATE_STYLES = {
  unassessed: {
    label: "Unassessed",
    badge: "text-[#A1A1AA] border-[#26262A] bg-[#171719]",
    bar: "bg-[#3F3F46]",
  },
  needs_practice: {
    label: "Needs practice",
    badge: "text-[#FBBF24] border-[#FBBF24]/25 bg-[#FBBF24]/10",
    bar: "bg-[#FBBF24]",
  },
  developing: {
    label: "Developing",
    badge: "text-[#A3E635] border-[#A3E635]/25 bg-[#A3E635]/10",
    bar: "bg-[#A3E635]",
  },
  demonstrated: {
    label: "Demonstrated",
    badge: "text-[#34D399] border-[#34D399]/25 bg-[#34D399]/10",
    bar: "bg-[#34D399]",
  },
} as const;

export default function MyArcPage() {
  const {
    hydrated,
    attempts,
    conceptProfiles,
    misconceptions,
    recommendation,
    resetAllData,
  } = useLearning();
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-pulse" aria-busy="true">
        <div className="h-32 rounded-xl bg-[#101012] border border-[#26262A]" />
        <div className="h-32 rounded-xl bg-[#101012] border border-[#26262A]" />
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
            My Arc
          </h2>
          <p className="text-[13.5px] text-[#A1A1AA] max-w-[58ch]">
            Evidence-based concept states derived strictly from your completed reviews. Demonstrating a concept requires two distinct challenges without unresolved misconceptions.
          </p>
        </div>
        {attempts.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#26262A] text-[12.5px] text-[#A1A1AA] hover:text-[#F87171] hover:border-[#F87171]/30 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reset local data
          </button>
        )}
      </div>

      {/* Concept States */}
      <section aria-labelledby="concept-states-heading" className="space-y-3">
        <h3
          id="concept-states-heading"
          className="text-[13px] font-medium text-[#F4F4F5]"
        >
          Concept states
        </h3>

        <div className="grid grid-cols-1 gap-3">
          {conceptProfiles.map((profile) => {
            const style = STATE_STYLES[profile.state];
            const ratio = Math.min(
              1,
              profile.distinctDemonstrations / profile.requiredDemonstrations
            );

            return (
              <div
                key={profile.conceptId}
                className="rounded-xl border border-[#26262A] bg-[#101012] p-4 md:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h4 className="text-[15px] font-medium text-[#F4F4F5]">
                      {profile.label}
                    </h4>
                    {profile.reopened && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#FBBF24]">
                        <RotateCcw className="w-3 h-3" />
                        Reopened
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border",
                      style.badge
                    )}
                  >
                    {style.label}
                  </span>
                </div>

                <p className="text-[13px] text-[#A1A1AA] leading-relaxed">
                  {profile.evidenceSummary}
                </p>

                <div className="space-y-1.5">
                  <div
                    className="h-1.5 w-full rounded-full bg-[#1C1C20] overflow-hidden"
                    role="progressbar"
                    aria-valuenow={profile.distinctDemonstrations}
                    aria-valuemin={0}
                    aria-valuemax={profile.requiredDemonstrations}
                    aria-label={`${profile.label} independent demonstrations`}
                  >
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        style.bar
                      )}
                      style={{ width: `${Math.round(ratio * 100)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11.5px] text-[#71717A] tabular-nums">
                    <span>
                      {profile.distinctDemonstrations} of {profile.requiredDemonstrations} independent demonstrations
                    </span>
                    <span>
                      {profile.attemptsCount} total attempt{profile.attemptsCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recurring Misconceptions with Quoted Evidence */}
      <section aria-labelledby="misconceptions-heading" className="space-y-3">
        <h3
          id="misconceptions-heading"
          className="text-[13px] font-medium text-[#F4F4F5]"
        >
          Recorded misconceptions
        </h3>

        {misconceptions.length === 0 ? (
          <div className="rounded-xl border border-[#26262A] bg-[#101012] p-6">
            <p className="text-[13.5px] text-[#A1A1AA]">
              {attempts.length === 0
                ? "Complete your first review to begin building an evidence-based misconception profile."
                : "No recurring misconceptions have been supported by your completed attempts so far."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {misconceptions.map((item) => (
              <div
                key={item.misconceptionId}
                className="rounded-xl border border-[#26262A] bg-[#101012] p-4 md:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-medium text-[#F4F4F5]">
                      {item.label}
                    </p>
                    <p className="text-[12.5px] text-[#A1A1AA] mt-0.5 leading-relaxed">
                      {item.shortDescription}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "text-[11.5px] font-medium px-2 py-0.5 rounded-md border",
                      item.resolved
                        ? "text-[#34D399] border-[#34D399]/25 bg-[#34D399]/10"
                        : "text-[#FBBF24] border-[#FBBF24]/25 bg-[#FBBF24]/10"
                    )}
                  >
                    {item.resolved ? "Resolved" : `${item.occurrences}× observed`}
                  </span>
                </div>

                {item.quotes.length > 0 && (
                  <div className="space-y-1.5 border-l-2 border-[#26262A] pl-3">
                    {item.quotes.map((q, idx) => (
                      <div key={`${item.misconceptionId}-${idx}`}>
                        <p className="text-[12.5px] text-[#E4E4E7] italic">
                          &ldquo;{q.quote}&rdquo;
                        </p>
                        <p className="text-[11px] text-[#71717A]">
                          {q.challengeTitle} · {formatShortDate(q.date)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[12.5px] text-[#A1A1AA]">
                  <span className="text-[#F4F4F5] font-medium">Next cue: </span>
                  {item.remediationHint}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Next Recommended Practice */}
      <section className="rounded-xl border border-[#26262A] bg-[#101012] p-4 md:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-wider text-[#71717A]">
            Recommended next
          </p>
          <p className="text-[15px] font-medium text-[#F4F4F5] mt-0.5">
            {recommendation.challenge.title}
          </p>
          <p className="text-[12.5px] text-[#A1A1AA] mt-0.5">
            {recommendation.reason}
          </p>
        </div>
        <Link
          href={`/challenge/${recommendation.challenge.id}`}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#A3E635] text-[#080809] text-[13.5px] font-semibold shrink-0 hover:bg-[#bef264] transition-colors"
        >
          Start
          <ArrowRight className="w-4 h-4" />
        </Link>
      </section>

      <BottomSheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Reset local learning data?"
        description="This clears all completed attempts, concept states, misconception evidence, and unfinished drafts stored in this browser."
      >
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="min-h-[44px] px-4 rounded-xl border border-[#26262A] text-[13.5px] font-medium text-[#F4F4F5] hover:bg-[#171719] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              resetAllData();
              setConfirmOpen(false);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#F87171] text-[#080809] text-[13.5px] font-semibold hover:bg-[#fca5a5] cursor-pointer"
          >
            Reset all data
          </button>
        </div>
      </BottomSheet>
    </motion.div>
  );
}
