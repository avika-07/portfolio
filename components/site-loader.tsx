"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { SITE_META } from "@/data/portfolio";

const SESSION_KEY = "portfolio-loader-seen";

export function SiteLoader() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (pathname === "/") return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    try {
      if (window.sessionStorage.getItem(SESSION_KEY)) return;
      window.sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // sessionStorage may be blocked in strict private modes; play once per mount
    }

    const showTimer = window.setTimeout(() => setVisible(true), 0);
    const hideTimer = window.setTimeout(() => setVisible(false), 780);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (pathname === "/") return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="site-loader"
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: 0.42, ease: [0.32, 0.72, 0, 1] },
          }}
          className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-dark)]"
        >
          <div className="flex flex-col items-center gap-5">
            <motion.span
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="text-3xl font-semibold tracking-[-0.04em] text-[var(--ink-on-dark)]"
            >
              {SITE_META.monogram}
              <span className="text-[var(--accent)]">.</span>
            </motion.span>
            <div className="h-[1px] w-28 overflow-hidden bg-[var(--border-dark)]">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.65, ease: [0.77, 0, 0.175, 1] }}
                className="h-full w-full origin-left bg-[var(--accent)]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
