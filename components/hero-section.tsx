"use client";

import Link from "next/link";
import { GrainDissolve } from "@/components/ui/grain-dissolve";
import { SITE_META, HERO_CONTENT } from "@/data/portfolio";

export function HeroSection() {
  return (
    <section id="top" className="hero-surface relative flex min-h-[max(640px,100svh)] w-full flex-col justify-end overflow-hidden text-[var(--ink-on-dark)]">
      <div className="absolute inset-0">
        <GrainDissolve key="portrait-grain" className="section-media-fade" src={HERO_CONTENT.portraitSrc}
          alt={HERO_CONTENT.portraitAlt} focus={HERO_CONTENT.portraitFocus} fit="contain" density={2.2} />
      </div>
      <div className="relative flex flex-wrap items-end justify-between gap-6 px-[5vw] pb-[5svh]">
        <div className="animate-hero-rise">
          <p className="mb-3 text-sm font-medium tracking-widest text-[var(--ink-on-dark-muted)] uppercase">{SITE_META.availability}</p>
          <h1 className="text-[clamp(2.5rem,5vw,4.75rem)] leading-[0.98] font-medium tracking-[-0.04em]">
            {SITE_META.name}<br /><span className="text-[var(--ink-on-dark-muted)]">Developer portfolio.</span>
          </h1>
        </div>
        <div className="max-w-[34ch] space-y-3">
          <p className="text-base leading-relaxed">{SITE_META.role}</p>
          <div className="flex flex-wrap gap-5 text-sm font-medium">
            <Link href={HERO_CONTENT.primaryCta.href} className="underline underline-offset-4">{HERO_CONTENT.primaryCta.label}</Link>
            <Link href={HERO_CONTENT.secondaryCta.href} className="underline underline-offset-4">{HERO_CONTENT.secondaryCta.label}</Link>
          </div>
          <p className="text-xs text-[var(--ink-on-dark-muted)]">{HERO_CONTENT.interactionHint}</p>
        </div>
      </div>
    </section>
  );
}
