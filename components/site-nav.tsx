"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { NAV_LINKS, SITE_META } from "@/data/portfolio";
import { cn } from "@/lib/utils";

export function SiteNav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    if (pathname !== "/") return;
    const sections = NAV_LINKS
      .filter((item) => item.href.startsWith("/#"))
      .map((item) => document.getElementById(item.href.slice(2)))
      .filter((section): section is HTMLElement => section !== null);
    const ratios = new Map<Element, number>();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => ratios.set(entry.target, entry.intersectionRatio));
      const active = [...ratios.entries()]
        .filter(([, ratio]) => ratio > 0)
        .sort((a, b) => b[1] - a[1] || a[0].getBoundingClientRect().top - b[0].getBoundingClientRect().top)[0]?.[0];
      setActiveSection(active instanceof HTMLElement ? active.id : null);
    }, { rootMargin: "-18% 0px -62% 0px", threshold: [0, 0.1, 0.25, 0.5] });
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-[260ms] [transition-timing-function:var(--ease-out-ui)]",
        scrolled || menuOpen
          ? "border-b border-[var(--border-dark)] bg-[rgb(15_15_16/0.78)] backdrop-blur-md backdrop-saturate-150"
          : pathname === "/" ? "border-b border-transparent bg-transparent" : "border-b border-transparent bg-[rgb(15_15_16/0.72)]"
      )}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          href="/"
          onClick={() => setMenuOpen(false)}
          className="inline-flex min-h-[44px] items-center text-[15px] font-semibold tracking-[-0.02em] text-[var(--ink-on-dark)] transition-opacity duration-200 [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-80"
        >
          {SITE_META.name}
          <span className="ml-0.5 text-[var(--accent)]" aria-hidden="true">
            .
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive = item.href === "/projects"
              ? pathname.startsWith("/projects")
              : pathname === "/" && activeSection === item.href.slice(2);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "location" : undefined}
                className={cn(
                  "inline-flex min-h-[40px] items-center rounded-full px-3.5 text-[14px] font-medium transition-[color,background-color] duration-200",
                  isActive
                    ? "bg-[rgb(242_239_233/0.12)] text-[var(--ink-on-dark)]"
                    : "text-[var(--ink-on-dark-muted)] [@media(hover:hover)_and_(pointer:fine)]:hover:bg-[rgb(242_239_233/0.07)] [@media(hover:hover)_and_(pointer:fine)]:hover:text-[var(--ink-on-dark)]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Mobile menu trigger */}
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-dark)] text-[var(--ink-on-dark)] transition-[background-color,transform] duration-200 active:scale-95 md:hidden"
        >
          {menuOpen ? (
            <X className="size-5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Menu className="size-5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile dropdown panel */}
      <AnimatePresence initial={false}>
        {menuOpen && (
          <motion.nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
            className="border-t border-[var(--border-dark)] bg-[rgb(15_15_16/0.96)] px-5 pb-6 pt-3 md:hidden"
          >
            <ul className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const isActive = item.href === "/projects"
                  ? pathname.startsWith("/projects")
                  : pathname === "/" && activeSection === item.href.slice(2);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? "location" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        "flex min-h-[48px] items-center justify-between rounded-[var(--radius-sm)] px-3 text-[16px] font-medium transition-colors duration-150",
                        isActive
                          ? "bg-[rgb(242_239_233/0.1)] text-[var(--accent)]"
                          : "text-[var(--ink-on-dark)] active:bg-[rgb(242_239_233/0.08)]"
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
