import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatShortDate(iso: string): string {
  try {
    const date = new Date(iso);
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(date);
  } catch {
    return iso;
  }
}

export function formatVerdictLabel(verdict: "approve" | "request_changes" | "not_sure"): string {
  if (verdict === "approve") return "Approve";
  if (verdict === "request_changes") return "Request changes";
  return "Not sure";
}
