"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ABOUT_CONTENT, SITE_META } from "@/data/portfolio";

export function PrismaHero() {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, { amount: 0.1 });
  const reduced = useReducedMotion();

  return (
    <section ref={ref} aria-labelledby="about-heading" className="relative isolate flex min-h-[max(600px,85svh)] w-full flex-col justify-end overflow-hidden">
      <div aria-hidden="true" className="section-media-fade pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className={`about-art portfolio-grade absolute inset-0 ${visible && !reduced ? "about-art-moving" : ""}`} />
        <div className="noise-overlay absolute inset-0 opacity-30 mix-blend-overlay" />
        <div className="about-scrim absolute inset-0" />
      </div>
      <div className="grid gap-6 px-5 py-12 sm:px-8 lg:grid-cols-12 lg:items-end lg:gap-10 lg:px-12 lg:py-16">
        <motion.h2 id="about-heading" initial={false} animate={{ opacity: 1, y: 0 }}
          className="text-[clamp(5rem,20vw,21rem)] leading-[0.85] font-medium tracking-[-0.07em] text-[var(--color-ivory)] lg:col-span-8">
          {ABOUT_CONTENT.displayWord}<span aria-hidden="true" className="align-top text-[0.25em]">*</span>
        </motion.h2>
        <div className="max-w-xl space-y-5 text-[var(--color-ivory)] lg:col-span-4" style={{ textShadow: "0 1px 10px var(--color-ink)" }}>
          <p className="text-base leading-relaxed">{ABOUT_CONTENT.bio}</p>
          <div className="text-sm leading-relaxed">
            <p className="font-semibold">{ABOUT_CONTENT.education}</p>
            <p>{ABOUT_CONTENT.educationDetail}</p>
            <p>{SITE_META.location}</p>
          </div>
          <Link href={ABOUT_CONTENT.cta.href} className="inline-flex min-h-11 items-center gap-3 rounded-full bg-[var(--color-ivory)] px-5 text-sm font-semibold text-[var(--color-ink)]">
            {ABOUT_CONTENT.cta.label}<ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
