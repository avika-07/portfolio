"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { CONTACT_CONTENT, SITE_META, SOCIAL_LINKS } from "@/data/portfolio";

export function LetsWorkTogether() {
  const [hovered, setHovered] = useState(false);
  const linkedin = SOCIAL_LINKS.find((link) => link.label === "LinkedIn");
  const href = SITE_META.bookCallUrl || (SITE_META.email ? `mailto:${SITE_META.email}` : linkedin?.href);
  const label = SITE_META.bookCallUrl ? "Book an introduction" : SITE_META.email ? "Email me" : "Connect on LinkedIn";
  const external = Boolean(href && !href.startsWith("mailto:"));

  return (
    <section aria-labelledby="contact-heading" className="flex min-h-[65svh] flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--color-charcoal)]">{CONTACT_CONTENT.eyebrow}</p>
      <h2 id="contact-heading" className="text-[clamp(3rem,8vw,7rem)] leading-[0.95] font-light tracking-[-0.06em]">
        Let’s work<br /><span className="text-[var(--color-graphite)]">together</span>
      </h2>
      <p className="max-w-[45ch] text-base leading-relaxed text-[var(--color-charcoal)]">{CONTACT_CONTENT.subline}</p>
      {href ? (
        <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}
          onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
          className="group inline-flex min-h-12 items-center gap-4 rounded-full border border-[var(--color-charcoal)] px-6 py-3 text-sm font-semibold transition-colors hover:bg-[var(--color-ink)] hover:text-[var(--color-ivory)]">
          {label}<ArrowUpRight size={19} aria-hidden="true" className={`transition-transform motion-reduce:transition-none ${hovered ? "translate-x-0.5 -translate-y-0.5" : ""}`} />
          {external && <span className="sr-only"> (opens in a new tab)</span>}
        </a>
      ) : <p className="text-sm">Contact details coming soon.</p>}
      <p className="text-sm font-medium text-[var(--color-charcoal)]">{SITE_META.availability}</p>
    </section>
  );
}
