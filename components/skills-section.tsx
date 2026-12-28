"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { SKILLS_GROUPS } from "@/data/portfolio";
import { cn } from "@/lib/utils";

export function SkillsSection() {
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const openId = pinnedId ?? hoverId;

  return (
    <section
      id="skills"
      aria-labelledby="skills-heading"
      className="skills-surface w-full scroll-mt-16 px-5 py-20 sm:px-8 sm:py-28 lg:px-12"
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-12 flex flex-col gap-3 sm:mb-16 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2.5 text-[13px] font-medium uppercase tracking-[0.08em] text-[var(--ink-on-dark-muted)]">
              Capabilities
            </p>
            <h2
              id="skills-heading"
              className="text-[clamp(2.125rem,4.4vw,3.5rem)] font-medium leading-[1.04] tracking-[-0.03em] text-[var(--ink-on-dark)]"
            >
              Skills
            </h2>
          </div>
          <p className="max-w-[36ch] text-[15px] leading-[1.55] text-[var(--ink-on-dark-muted)]">
            Programming fundamentals and areas I’m exploring.
          </p>
        </div>

        <div
          className="border-t border-[var(--border-dark)]"
        >
          {SKILLS_GROUPS.map((group, idx) => {
            const expanded = openId === group.id;
            const panelId = `skill-panel-${group.id}`;
            return (
              <div
                key={group.id}
                className="border-b border-[var(--border-dark)] transition-colors duration-200 [@media(hover:hover)_and_(pointer:fine)]:hover:border-[var(--border-dark-strong)]"
                onMouseEnter={() => {
                  if (
                    window.matchMedia("(hover: hover) and (pointer: fine)").matches
                  ) {
                    setHoverId(group.id);
                  }
                }}
                onMouseLeave={() => {
                  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
                    setHoverId((current) => current === group.id ? null : current);
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  onClick={() => {
                    setHoverId(null);
                    setPinnedId((current) => current === group.id ? null : group.id);
                  }}
                  className="group flex min-h-[88px] w-full cursor-pointer items-center justify-between gap-6 py-7 text-left sm:min-h-[116px] sm:py-9"
                >
                  <div className="flex items-baseline gap-5 sm:gap-10">
                    <span className="text-[13px] font-medium tabular-nums text-[var(--ink-on-dark-subtle)] transition-colors duration-200 group-hover:text-[var(--accent)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      className={cn(
                        "text-[clamp(2rem,5.2vw,4.25rem)] font-medium leading-[1.02] tracking-[-0.032em] transition-colors duration-200",
                        expanded
                          ? "text-[var(--ink-on-dark)]"
                          : "text-[var(--ink-on-dark-muted)] group-hover:text-[var(--ink-on-dark)]"
                      )}
                    >
                      {group.label}
                    </span>
                  </div>

                  <span
                    aria-hidden="true"
                    className={cn(
                      "inline-flex size-11 shrink-0 items-center justify-center rounded-full border transition-[transform,background-color,border-color,color] duration-[280ms] [transition-timing-function:var(--ease-out-ui)] sm:size-12",
                      expanded
                        ? "rotate-45 border-[var(--accent)] bg-[var(--accent)] text-[var(--bg-dark)]"
                        : "border-[var(--border-dark-strong)] text-[var(--ink-on-dark)]"
                    )}
                  >
                    <Plus className="size-5" strokeWidth={1.75} />
                  </span>
                </button>

                <div
                  id={panelId}
                  inert={!expanded}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-[320ms] [transition-timing-function:var(--ease-out-ui)]",
                    expanded
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="grid grid-cols-1 gap-6 pb-8 pl-0 sm:pl-[56px] lg:grid-cols-12 lg:gap-10 lg:pb-10 lg:pl-[64px]">
                      <p className="max-w-[46ch] text-[16px] leading-[1.55] text-[var(--ink-on-dark-muted)] lg:col-span-5">
                        {group.summary}
                      </p>
                      {group.tools.length > 0 && <ul
                        aria-label={`${group.label} tools`}
                        className="flex flex-wrap gap-2.5 lg:col-span-7 lg:justify-end"
                      >
                        {group.tools.map((tool) => (
                          <li
                            key={tool}
                            className="inline-flex items-center rounded-full border border-[var(--border-dark)] bg-[rgb(242_239_233/0.04)] px-4 py-2 text-[14px] font-medium text-[var(--ink-on-dark)]"
                          >
                            {tool}
                          </li>
                        ))}
                      </ul>}
                      {group.tools.length === 0 && <p className="text-sm text-[var(--ink-on-dark-subtle)] lg:col-span-7 lg:text-right">
                        No verified tools or project examples listed yet.
                      </p>}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex justify-end">
          <a
            href="https://github.com/avika-07"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--ink-on-dark)] underline decoration-[var(--border-dark-strong)] underline-offset-4 transition-colors hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            Browse GitHub profile
          </a>
        </div>
      </div>
    </section>
  );
}
