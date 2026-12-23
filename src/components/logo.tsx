import { cn } from "@/lib/utils";

interface LogoProps {
  compact?: boolean;
  className?: string;
}

export function EigenArcLogo({ compact = false, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="29"
          rx="8"
          fill="#101012"
          stroke="#26262A"
          strokeWidth="1.25"
        />
        <path
          d="M8.5 21.5C9.4 13.8 13.6 10 20 10C21.8 10 23.1 10.3 24 10.7"
          stroke="#F4F4F5"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M13 17.5H20"
          stroke="#A3E635"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="24" cy="10.7" r="2" fill="#A3E635" />
      </svg>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F5]">
          Eigen<span className="text-[#A1A1AA] font-medium">Arc</span>
        </span>
      )}
    </span>
  );
}
