"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, CheckCircle2, Clock, Lock } from "lucide-react";
import {
  CONCEPT_FAMILIES,
  PLANNED_TRACKS,
  filterChallenges,
} from "@/domain/challenge-registry";
import type { ConceptFamilyId, Difficulty } from "@/domain/schema";
import { useLearning } from "@/components/providers";
import { cn } from "@/lib/utils";

const DIFFICULTIES: Array<Difficulty | "all"> = [
  "all",
  "Foundational",
  "Intermediate",
  "Applied",
];

export default function ExplorePage() {
  const { hydrated, attempts } = useLearning();
  const [conceptFilter, setConceptFilter] = useState<ConceptFamilyId | "all">("all");
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | "all">("all");

  const completedIds = useMemo(
    () => new Set(attempts.map((a) => a.challengeId)),
    [attempts]
  );

  const filtered = useMemo(
    () =>
      filterChallenges({
        conceptId: conceptFilter,
        difficulty: difficultyFilter,
      }),
    [conceptFilter, difficultyFilter]
  );

  const groupedByConcept = useMemo(() => {
    return CONCEPT_FAMILIES.map((family) => ({
      family,
      challenges: filtered.filter((c) => c.conceptId === family.id),
    })).filter((g) => g.challenges.length > 0);
  }, [filtered]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="space-y-8"
    >
      <div className="space-y-1">
        <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Challenge library
        </h2>
        <p className="text-[13.5px] text-[#A1A1AA] max-w-[58ch]">
          Each concept family pairs a defective snippet, an acceptable contrast case, and a novel transfer scenario.
        </p>
      </div>

      {/* Compact Filters */}
      <div className="space-y-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 code-scroll"
          role="group"
          aria-label="Filter by concept"
        >
          <button
            type="button"
            onClick={() => setConceptFilter("all")}
            className={cn(
              "shrink-0 min-h-[36px] px-3 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer",
              conceptFilter === "all"
                ? "bg-[#171719] border-[#323238] text-[#F4F4F5]"
                : "bg-transparent border-transparent text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#101012]"
            )}
          >
            All topics
          </button>
          {CONCEPT_FAMILIES.map((family) => (
            <button
              key={family.id}
              type="button"
              onClick={() => setConceptFilter(family.id)}
              className={cn(
                "shrink-0 min-h-[36px] px-3 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer",
                conceptFilter === family.id
                  ? "bg-[#171719] border-[#323238] text-[#F4F4F5]"
                  : "bg-transparent border-transparent text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#101012]"
              )}
            >
              {family.shortTitle}
            </button>
          ))}
        </div>

        <div
          className="flex items-center gap-1.5 flex-wrap"
          role="group"
          aria-label="Filter by difficulty"
        >
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficultyFilter(diff)}
              className={cn(
                "min-h-[32px] px-2.5 rounded-md text-[12px] font-medium border transition-colors cursor-pointer",
                difficultyFilter === diff
                  ? "border-[#A3E635]/40 bg-[#A3E635]/10 text-[#A3E635]"
                  : "border-[#26262A] bg-[#101012] text-[#A1A1AA] hover:text-[#F4F4F5]"
              )}
            >
              {diff === "all" ? "All levels" : diff}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Challenge Lists */}
      {groupedByConcept.length === 0 ? (
        <div className="rounded-xl border border-[#26262A] bg-[#101012] p-8 text-center">
          <p className="text-[14px] text-[#F4F4F5] font-medium">
            No challenges match those filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setConceptFilter("all");
              setDifficultyFilter("all");
            }}
            className="mt-3 text-[13px] text-[#A3E635] hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByConcept.map(({ family, challenges }) => (
            <section key={family.id} aria-labelledby={`concept-${family.id}`}>
              <div className="mb-3">
                <h3
                  id={`concept-${family.id}`}
                  className="text-[14px] font-semibold text-[#F4F4F5]"
                >
                  {family.title}
                </h3>
                <p className="text-[12.5px] text-[#71717A] mt-0.5">
                  {family.description}
                </p>
              </div>

              <div className="divide-y divide-[#26262A] rounded-xl border border-[#26262A] bg-[#101012] overflow-hidden">
                {challenges.map((challenge) => {
                  const done = hydrated && completedIds.has(challenge.id);
                  return (
                    <Link
                      key={challenge.id}
                      href={`/challenge/${challenge.id}`}
                      className="group flex items-start justify-between gap-4 p-4 hover:bg-[#151518] transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-medium text-[#F4F4F5] group-hover:text-white">
                            {challenge.title}
                          </span>
                          {done && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#34D399]">
                              <CheckCircle2 className="w-3 h-3" />
                              Reviewed
                            </span>
                          )}
                        </div>
                        <p className="text-[12.5px] text-[#A1A1AA] line-clamp-2">
                          {challenge.subtitle}
                        </p>
                        <div className="flex items-center gap-2 pt-1 text-[11.5px] text-[#71717A]">
                          <span>{challenge.difficulty}</span>
                          <span>·</span>
                          <span>{challenge.scenarioTag}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {challenge.estimatedMinutes}m
                          </span>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 shrink-0 text-[#52525B] group-hover:text-[#A3E635] transition-colors mt-0.5" />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Clearly Labeled Future Tracks */}
      <section
        aria-labelledby="planned-tracks-heading"
        className="pt-4 border-t border-[#26262A]"
      >
        <div className="mb-3">
          <h3
            id="planned-tracks-heading"
            className="text-[13px] font-medium text-[#A1A1AA]"
          >
            Planned tracks (not yet available)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PLANNED_TRACKS.map((track) => (
            <div
              key={track.id}
              className="rounded-xl border border-dashed border-[#26262A] bg-[#0B0B0D] p-4"
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[13.5px] font-medium text-[#A1A1AA]">
                  {track.title}
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#71717A]">
                  <Lock className="w-3 h-3" />
                  Planned
                </span>
              </div>
              <p className="text-[12px] text-[#71717A] leading-relaxed">
                {track.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </motion.div>
  );
}
