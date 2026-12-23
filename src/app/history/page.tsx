"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, ChevronDown, CheckCircle2, AlertCircle } from "lucide-react";
import { useLearning } from "@/components/providers";
import { getChallengeById } from "@/domain/challenge-registry";
import { cn, formatShortDate, formatVerdictLabel } from "@/lib/utils";

export default function HistoryPage() {
  const { hydrated, attempts } = useLearning();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!hydrated) {
    return (
      <div className="space-y-3 animate-pulse" aria-busy="true">
        <div className="h-20 rounded-xl bg-[#101012] border border-[#26262A]" />
        <div className="h-20 rounded-xl bg-[#101012] border border-[#26262A]" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-6"
    >
      <div className="space-y-1">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Review history
        </h2>
        <p className="text-[13.5px] text-[#A1A1AA]">
          Revisit your original judgments, test predictions, and learned principles.
        </p>
      </div>

      {attempts.length === 0 ? (
        <div className="rounded-2xl border border-[#26262A] bg-[#101012] p-8 text-center space-y-3">
          <p className="text-[15px] font-medium text-[#F4F4F5]">
            No completed reviews yet
          </p>
          <p className="text-[13px] text-[#A1A1AA] max-w-sm mx-auto">
            After you complete your first challenge, every decision and explanation will be saved here locally.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#A3E635] text-[#080809] text-[13.5px] font-semibold hover:bg-[#bef264] transition-colors mt-1"
          >
            Go to Today
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-[#26262A] rounded-xl border border-[#26262A] bg-[#101012] overflow-hidden">
          {attempts.map((attempt) => {
            const challenge = getChallengeById(attempt.challengeId);
            const isOpen = expandedId === attempt.attemptId;

            return (
              <div key={attempt.attemptId}>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId(isOpen ? null : attempt.attemptId)
                  }
                  aria-expanded={isOpen}
                  className="w-full text-left p-4 flex items-start justify-between gap-4 hover:bg-[#151518] transition-colors cursor-pointer"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-medium text-[#F4F4F5]">
                        {challenge?.title ?? attempt.challengeId}
                      </span>
                      <span className="text-[11.5px] text-[#71717A]">
                        {formatShortDate(attempt.completedAt)}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#A1A1AA]">
                      {challenge?.principleTitle ?? attempt.conceptId}
                    </p>
                    <div className="flex items-center gap-3 pt-0.5 text-[11.5px]">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          attempt.verdictCorrect
                            ? "text-[#34D399]"
                            : "text-[#FBBF24]"
                        )}
                      >
                        {attempt.verdictCorrect ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <AlertCircle className="w-3.5 h-3.5" />
                        )}
                        Verdict: {formatVerdictLabel(attempt.originalVerdict)}
                      </span>
                      <span className="text-[#71717A]">
                        Prediction:{" "}
                        {attempt.predictionCorrect ? "accurate" : "missed"}
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "w-4 h-4 shrink-0 text-[#71717A] transition-transform duration-200 mt-1",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2, ease: "easeOut" }}
                      className="overflow-hidden border-t border-[#26262A]/70 bg-[#0D0D0F]"
                    >
                      <div className="p-4 space-y-3 text-[13px]">
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium mb-1">
                            Your original reasoning
                          </p>
                          <p className="text-[#E4E4E7] leading-relaxed">
                            {attempt.reasoning}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase tracking-wider text-[#71717A] font-medium mb-1">
                            Feedback ({attempt.assessmentSource === "ai" ? "AI-assisted" : "Standard rubric"})
                          </p>
                          <p className="text-[#A1A1AA] leading-relaxed">
                            {attempt.assessment.personalizedExplanation}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11.5px] text-[#71717A]">
                            v{attempt.challengeVersion} ·{" "}
                            {attempt.originalTestPassed
                              ? "Original fixture passed"
                              : "Original fixture failed"}
                          </span>
                          <Link
                            href={`/challenge/${attempt.challengeId}`}
                            className="text-[12.5px] font-medium text-[#A3E635] hover:underline"
                          >
                            Practice again
                          </Link>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
