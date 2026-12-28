import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectsGrid } from "@/components/projects-grid";
import { SiteFooter } from "@/components/site-footer";
import { SITE_META } from "@/data/portfolio";

export const metadata: Metadata = {
  title: `All Projects — ${SITE_META.name}`,
  description: `Browse ${SITE_META.name}’s project portfolio.`,
};

export default function ProjectsPage() {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-[var(--bg-dark)]">
      <main className="relative z-10 w-full flex-1 overflow-hidden rounded-b-3xl bg-[var(--background)] px-5 pb-20 pt-28 sm:px-8 sm:pb-24 sm:pt-32 lg:px-12">
        <div className="mx-auto w-full max-w-[1440px]">
        <div className="mb-10 sm:mb-12">
          <Link
            href="/"
            className="mb-6 inline-flex min-h-[40px] items-center gap-2 text-[14px] font-medium text-[var(--ink-on-dark-muted)] transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--ink-on-dark)]"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            Back to home
          </Link>

          <h1 className="text-[clamp(2.5rem,5.8vw,4.75rem)] font-medium leading-[0.98] tracking-[-0.035em] text-[var(--ink-on-dark)]">
            All projects
            <span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-4 max-w-[52ch] text-[16px] leading-[1.58] text-[var(--ink-on-dark-muted)]">
            Browse current work and the portfolio codebase. More case studies will appear as project details are ready.
          </p>
        </div>

        <ProjectsGrid />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
