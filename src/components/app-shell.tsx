"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  Activity,
  Compass,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  SunMedium,
} from "lucide-react";
import { EigenArcLogo } from "./logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: SunMedium },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/my-arc", label: "My Arc", icon: Activity },
  { href: "/history", label: "History", icon: History },
];

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getPageTitle(pathname: string): string {
  if (pathname === "/") return "Today";
  if (pathname.startsWith("/explore")) return "Explore";
  if (pathname.startsWith("/my-arc")) return "My Arc";
  if (pathname.startsWith("/history")) return "History";
  if (pathname.startsWith("/challenge/")) return "Review";
  return "EigenArc";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const inChallenge = pathname.startsWith("/challenge/");

  // Challenge experience renders its own distraction-free chrome on mobile
  if (inChallenge) {
    return (
      <div className="min-h-[100dvh] bg-[#080809] text-[#F4F4F5] flex flex-col">
        {children}
      </div>
    );
  }

  const pageTitle = getPageTitle(pathname);

  return (
    <div className="min-h-[100dvh] bg-[#080809] text-[#F4F4F5] flex">
      {/* Desktop persistent left sidebar */}
      <aside
        aria-label="Primary navigation"
        className={cn(
          "hidden md:flex flex-col shrink-0 border-r border-[#26262A] bg-[#0B0B0D] sticky top-0 h-[100dvh] transition-[width] duration-200 ease-out",
          collapsed ? "w-[64px]" : "w-[228px]"
        )}
      >
        <div
          className={cn(
            "h-14 flex items-center border-b border-[#26262A]/80 px-3",
            collapsed ? "justify-center" : "justify-between px-4"
          )}
        >
          <Link
            href="/"
            className="flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            aria-label="EigenArc home"
          >
            <EigenArcLogo compact={collapsed} />
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              className="p-1.5 rounded-md text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#171719] transition-colors"
            >
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <nav className="flex-1 px-2.5 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "relative flex items-center gap-2.5 h-9 rounded-lg px-2.5 text-[13.5px] font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "text-[#F4F4F5]"
                    : "text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#141417]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={{ type: "spring", stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-lg bg-[#171719] border border-[#26262A]"
                  />
                )}
                <Icon
                  className={cn(
                    "relative z-10 w-[17px] h-[17px] shrink-0",
                    active ? "text-[#A3E635]" : "text-[#A1A1AA]"
                  )}
                  strokeWidth={1.75}
                />
                {!collapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-[#26262A]/80">
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label="Expand sidebar"
              className="w-full h-9 flex items-center justify-center rounded-lg text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#171719] transition-colors"
            >
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            </button>
          ) : (
            <div className="px-2 py-1.5">
              <p className="text-[11px] font-medium text-[#71717A] tracking-wide uppercase">
                EigenArc MVP
              </p>
              <p className="text-[12px] text-[#A1A1AA] mt-0.5">
                Think beyond the code.
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main content column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact contextual header */}
        <header className="sticky top-0 z-30 h-14 pt-safe border-b border-[#26262A]/80 bg-[#080809]/92 backdrop-blur-md flex items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="md:hidden" aria-label="EigenArc home">
              <EigenArcLogo compact />
            </Link>
            <h1 className="text-[15px] font-medium tracking-[-0.01em] text-[#F4F4F5] truncate">
              {pageTitle}
            </h1>
          </div>
          <span className="hidden sm:inline-flex items-center text-[12px] text-[#71717A]">
            Local profile · No account required
          </span>
        </header>

        <main className="flex-1 w-full max-w-[980px] mx-auto px-4 md:px-8 pt-6 pb-28 md:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile fixed bottom navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#26262A] bg-[#0B0B0D]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px] max-w-lg mx-auto">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 min-h-[44px] active:scale-95 transition-transform",
                  active ? "text-[#F4F4F5]" : "text-[#71717A]"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    className="absolute top-0 w-8 h-[2px] rounded-full bg-[#A3E635]"
                  />
                )}
                <Icon
                  className={cn(
                    "w-[19px] h-[19px]",
                    active ? "text-[#A3E635]" : "text-[#71717A]"
                  )}
                  strokeWidth={active ? 2 : 1.75}
                />
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
