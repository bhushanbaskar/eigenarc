"use client";

import React, { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

interface CodeViewerProps {
  code: string;
  fileName?: string;
  language?: "typescript" | "javascript";
  interactive?: boolean;
  selectedLines?: number[];
  onToggleLine?: (line: number) => void;
  highlightedLines?: number[];
  highlightTone?: "accent" | "error" | "success";
  compact?: boolean;
}

type ShikiModule = typeof import("shiki");

let shikiPromise: Promise<ShikiModule> | null = null;
function loadShiki() {
  if (!shikiPromise) {
    shikiPromise = import("shiki");
  }
  return shikiPromise;
}

export function CodeViewer({
  code,
  fileName,
  language = "typescript",
  interactive = false,
  selectedLines = [],
  onToggleLine,
  highlightedLines = [],
  highlightTone = "accent",
  compact = false,
}: CodeViewerProps) {
  const lines = useMemo(() => code.split("\n"), [code]);
  const [lineHtmls, setLineHtmls] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    loadShiki()
      .then((shiki) =>
        shiki.codeToTokens(code, {
          lang: language,
          theme: "github-dark-default",
        })
      )
      .then(({ tokens }) => {
        if (!active) return;
        const rendered = tokens.map((lineTokens) =>
          lineTokens
            .map((tok) => {
              const escaped = tok.content
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");
              const color = tok.color ?? "#E4E4E7";
              return `<span style="color:${color}">${escaped}</span>`;
            })
            .join("")
        );
        setLineHtmls(rendered);
      })
      .catch(() => {
        // Fallback to plain monochrome lines gracefully
      });

    return () => {
      active = false;
    };
  }, [code, language]);

  const toneBg =
    highlightTone === "error"
      ? "bg-[#F87171]/10 border-l-2 border-l-[#F87171]"
      : highlightTone === "success"
      ? "bg-[#34D399]/10 border-l-2 border-l-[#34D399]"
      : "bg-[#A3E635]/8 border-l-2 border-l-[#A3E635]";

  return (
    <div className="rounded-xl border border-[#26262A] bg-[#0D0D0F] overflow-hidden">
      {fileName && (
        <div className="flex items-center justify-between px-3.5 h-9 border-b border-[#26262A] bg-[#101012]">
          <span className="font-mono text-[12px] text-[#A1A1AA] truncate">
            {fileName}
          </span>
          <div className="flex items-center gap-2">
            {interactive && (
              <span className="text-[11px] text-[#71717A] hidden sm:inline">
                Tap line numbers to flag
              </span>
            )}
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#71717A]">
              {language === "typescript" ? "TS" : "JS"}
            </span>
          </div>
        </div>
      )}

      <div className={cn("code-scroll", compact ? "py-2" : "py-2.5")}>
        <div
          role={interactive ? "group" : undefined}
          aria-label={fileName ? `Source code for ${fileName}` : "Source code"}
          className="min-w-max font-mono text-[13px] leading-[1.68]"
        >
          {lines.map((rawLine, index) => {
            const lineNum = index + 1;
            const isSelected = selectedLines.includes(lineNum);
            const isHighlighted = highlightedLines.includes(lineNum);
            const html = lineHtmls?.[index];

            return (
              <div
                key={lineNum}
                className={cn(
                  "flex items-stretch transition-colors duration-150",
                  isSelected && "bg-[#A3E635]/10 border-l-2 border-l-[#A3E635]",
                  !isSelected && isHighlighted && toneBg,
                  !isSelected && !isHighlighted && "border-l-2 border-l-transparent"
                )}
              >
                {interactive ? (
                  <button
                    type="button"
                    onClick={() => onToggleLine?.(lineNum)}
                    aria-pressed={isSelected}
                    aria-label={`Select line ${lineNum}`}
                    className={cn(
                      "w-12 shrink-0 select-none text-right pr-3 pl-2 tabular-nums transition-colors min-h-[24px] cursor-pointer",
                      isSelected
                        ? "text-[#A3E635] font-semibold"
                        : "text-[#52525B] hover:text-[#A1A1AA]"
                    )}
                  >
                    {lineNum}
                  </button>
                ) : (
                  <span
                    aria-hidden="true"
                    className="w-11 shrink-0 select-none text-right pr-3 pl-2 tabular-nums text-[#52525B]"
                  >
                    {lineNum}
                  </span>
                )}
                <div className="pr-4 whitespace-pre flex-1">
                  {html !== undefined ? (
                    <span dangerouslySetInnerHTML={{ __html: html || "&nbsp;" }} />
                  ) : (
                    <span className="text-[#E4E4E7]">{rawLine || " "}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
