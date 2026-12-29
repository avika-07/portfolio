"use client";

/**
 * 3D Book Carousel — Personal Curation with Reading Mode
 *
 * Zero deps. CSS 3D transforms + RAF loop.
 *
 * Usage:
 *   <BookCarousel3D books={books} initialIndex={7} onOpenBook={(i, b) => log(b)} />
 *
 * Font links (add to global head):
 *   <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
 */

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FEATURED_WORK_CONTENT } from '@/data/portfolio';

export interface Book {
  title: string;
  color: string;
  textColor: string;
  spineW: number;      // spine width in px
  h: number;           // book height in px
  rotZ?: number;
  img?: string;
  isMain?: boolean;
  category?: string;
  description?: string;
  href?: string;
  repositoryUrl?: string;
}

interface BookCarousel3DProps {
  books: Book[];
  initialIndex?: number;
  onOpenBook?: (index: number, book: Book) => void;
}


const OPEN_W = 240;
const GAP = 80;
const PAGE_TURN_MS = 1000;
const smoothstep = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const COVER_OPEN_SPRING = { stiffness: 68, damping: 16 } as const;

// Match the CSS `ease` curve used by the paper leaves.
function pageEase(t: number) {
  if (t <= 0 || t >= 1) return t;
  const bezier = (u: number, a: number, b: number) =>
    3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0.25, 0.25) < t) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, 0.1, 1);
}

function BookPageContent({ book, pageIndex, interactive = false }: {
  book: Book;
  pageIndex: number;
  interactive?: boolean;
}) {
  const eyebrow = pageIndex === 0
    ? book.category ?? "Selected work"
    : pageIndex === 1
      ? "Overview"
      : book.repositoryUrl ? "Source" : "Next";
  const title = pageIndex === 0
    ? book.title
    : pageIndex === 1
      ? "Project overview"
      : book.repositoryUrl ? "Source code" : "Project details";
  const description = pageIndex === 0
    ? null
    : pageIndex === 1
      ? book.description
      : book.repositoryUrl
        ? "Browse the project source and implementation."
        : book.href
          ? "Open the project entry for more details."
          : book.description;

  return (
    <div className="bc-page-inner">
      <div className="bc-page-eyebrow">{eyebrow}</div>
      <h3 className="bc-page-title">{title}</h3>
      <div className="bc-page-rule" />
      {description && <p className="bc-page-description">{description}</p>}
      {pageIndex === 2 && book.href && (
        <Link href={book.href} tabIndex={interactive ? 0 : -1} className="bc-page-link" onClick={(event) => event.stopPropagation()}>
          View project
        </Link>
      )}
      {pageIndex === 2 && book.repositoryUrl && (
        <a href={book.repositoryUrl} target="_blank" rel="noopener noreferrer" tabIndex={interactive ? 0 : -1} className="bc-page-link" onClick={(event) => event.stopPropagation()}>
          Source code <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}

export default function BookCarousel3D({
  books,
  initialIndex = 1,
  onOpenBook,
}: BookCarousel3DProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const wrapperRefs = useRef<Array<HTMLDivElement | null>>([]);
  const hitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const onOpenBookRef = useRef(onOpenBook);
  const [activeTitle, setActiveTitle] = useState(books[initialIndex]?.title ?? '');
  const activeTitleRef = useRef(books[initialIndex]?.title ?? '');
  const [openedIndex, setOpenedIndex] = useState(-1);
  const [visiblePagesIndex, setVisiblePagesIndex] = useState(-1);
  const visiblePagesRef = useRef(-1);
  const [readingPage, setReadingPage] = useState(0);
  const closeSequenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeBookRef = useRef<() => void>(() => {});
  const closingRef = useRef(false);
  const reading = openedIndex !== -1;

  const state = useRef({
    target: initialIndex,
    current: initialIndex,
    dragging: false,
    startX: 0,
    scrollStart: 0,
    opened: -1,
    pending: -1,
    openness: new Array(books.length).fill(0),
    opennessVelocity: new Array(books.length).fill(0),
    coverSwing: new Array<number>(books.length).fill(0),
    coverClosures: new Array<{ startedAt: number; fromOpen: number; fromSwing: number } | null>(books.length).fill(null),
  });

  useEffect(() => { onOpenBookRef.current = onOpenBook; }, [onOpenBook]);

  useEffect(() => {
    if (openedIndex < 0) return;
    const onOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (wrapperRefs.current[openedIndex]?.contains(target)) return;
      // Another book click already has its own close-then-open sequence.
      if (target.closest('.bc-hit-target')) return;
      closeBookRef.current();
    };
    document.addEventListener('pointerdown', onOutsidePointerDown, true);
    return () => document.removeEventListener('pointerdown', onOutsidePointerDown, true);
  }, [openedIndex]);

  function setLeafTurn(page: number, turned: boolean) {
    setReadingPage(turned ? page : page - 1);
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root || books.length === 0) return;
    const spineWidths = books.map(b => b.spineW || 40);
    const rotZs = books.map(b => b.rotZ || 0);
    let visible = false;
    let running = false;
    let previousFrame = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wake = () => {
      if (!visible || running) return;
      running = true;
      previousFrame = performance.now();
      rafRef.current = requestAnimationFrame(step);
    };
    wakeRef.current = wake;

    function step(now: number) {
      const s = state.current;
      const dt = Math.min(0.04, Math.max(0.001, (now - previousFrame) / 1000));
      previousFrame = now;
      // Finish closing the old cover before moving to and opening the new one.
      if (s.pending !== -1 && s.openness.every(value => value < 0.02) && s.coverClosures.every(value => value === null)) {
        s.openness.fill(0);
        s.opennessVelocity.fill(0);
        s.target = s.pending;
        if (Math.abs(s.current - s.target) < 0.01) {
          const next = s.pending;
          s.current = next;
          s.opened = next;
          s.pending = -1;
          setOpenedIndex(next);
          onOpenBookRef.current?.(next, books[next]);
        }
      }
      s.current += (s.target - s.current) * (reduced ? 1 : 0.08);
      let moving = Math.abs(s.target - s.current) > 0.001;
      if (s.pending !== -1) moving = true;
      if (!moving) s.current = s.target;

      // Compute widths + cumulative left positions
      const positions: number[] = [];
      let left = 0;
      for (let i = 0; i < books.length; i++) {
        positions[i] = left;
        const diff = i - s.current;
        const openness = Math.max(0, 1 - Math.abs(diff));
        const eo = smoothstep(openness);
        const w = spineWidths[i] + eo * (OPEN_W - spineWidths[i]);
        // The reading page shifts right as the cover swings open. Reserve
        // that space so the neighboring spine stays clear of the page.
        const swing = s.coverSwing[i];
        const readingSpace = window.innerWidth >= 700 ? swing * OPEN_W / 2 : 0;
        left += w + GAP + readingSpace;
      }

      const getCenter = (i: number, prog: number) => {
        const d = i - prog;
        const openness = Math.max(0, 1 - Math.abs(d));
        const eo = smoothstep(openness);
        const w = spineWidths[i] + eo * (OPEN_W - spineWidths[i]);
        return positions[i] + w / 2;
      };

      const prev = Math.floor(s.current);
      const next = prev + 1;
      const frac = s.current - prev;
      const c1 = getCenter(prev, s.current);
      const c2 = next < books.length ? getCenter(next, s.current) : c1;
      const cameraX = c1 * (1 - frac) + c2 * frac;

      const activeIndex = Math.max(0, Math.min(books.length - 1, Math.round(s.current)));
      const nextTitle = books[activeIndex].title;
      if (activeTitleRef.current !== nextTitle) {
        activeTitleRef.current = nextTitle;
        setActiveTitle(nextTitle);
      }

      wrapperRefs.current.forEach((el, i) => {
        if (!el) return;
        const diff = i - s.current;
        const openness = Math.max(0, 1 - Math.abs(diff));
        const eo = smoothstep(openness);

        let x = positions[i] - cameraX + (1 - eo) * (spineWidths[i] / 2);
        let z = eo * 60;
        let y = 0;
        const rotateY = (1 - eo) * 90;
        const zIndex = Math.round(100 - Math.abs(diff) * 10);
        const scale = 1 + eo * 0.025;
        const rotZ = rotZs[i] * (1 - eo);

        // Reading mode
        const target = s.opened === i ? 1 : 0;
        if (reduced) {
          s.openness[i] = target;
          s.opennessVelocity[i] = 0;
          s.coverSwing[i] = target;
          s.coverClosures[i] = null;
        } else if (target === 1) {
          s.coverClosures[i] = null;
          const displacement = target - s.openness[i];
          s.opennessVelocity[i] += (displacement * COVER_OPEN_SPRING.stiffness - s.opennessVelocity[i] * COVER_OPEN_SPRING.damping) * dt;
          s.openness[i] += s.opennessVelocity[i] * dt;
          if (Math.abs(displacement) < 0.001 && Math.abs(s.opennessVelocity[i]) < 0.01) {
            s.openness[i] = target;
            s.opennessVelocity[i] = 0;
          } else moving = true;
          s.coverSwing[i] = smoothstep(Math.max(0, (s.openness[i] - 0.5) * 2));
        } else {
          let closure = s.coverClosures[i];
          if (!closure && (s.openness[i] > 0 || s.coverSwing[i] > 0)) {
            closure = { startedAt: now, fromOpen: s.openness[i], fromSwing: s.coverSwing[i] };
            s.coverClosures[i] = closure;
          }
          if (closure) {
            const progress = Math.min(1, (now - closure.startedAt) / PAGE_TURN_MS);
            const remaining = 1 - pageEase(progress);
            s.openness[i] = closure.fromOpen * remaining;
            s.coverSwing[i] = closure.fromSwing * remaining;
            s.opennessVelocity[i] = 0;
            if (progress < 1) moving = true;
            else {
              s.openness[i] = 0;
              s.coverSwing[i] = 0;
              s.coverClosures[i] = null;
            }
          }
        }
        const cOpen = s.openness[i];
        if (s.opened === i && visiblePagesRef.current !== i) {
          visiblePagesRef.current = i;
          setVisiblePagesIndex(i);
        } else if (s.opened !== i && s.openness[i] === 0 && visiblePagesRef.current === i) {
          visiblePagesRef.current = -1;
          setVisiblePagesIndex(-1);
        }

        const riseP = Math.min(1, cOpen * 2);
        const easeRise = smoothstep(riseP);
        const easeSwing = s.coverSwing[i];

        // Leave room for the swinging cover on desktop and center it on phones.
        if (window.innerWidth >= 700) x += easeSwing * (OPEN_W / 2);
        z += easeRise * 70;
        y += easeRise * -36;

        el.style.zIndex = String(zIndex);
        el.style.transform = `translateX(${x}px) translateY(${y}px) translateZ(${z}px) scale(${scale}) rotateZ(${rotZ}deg)`;

        const inner = el.querySelector<HTMLElement>('.bc-book');
        if (inner) inner.style.transform = `rotateY(${rotateY}deg)`;

        const hinge = el.querySelector<HTMLElement>('.bc-hinge');
        if (hinge) {
          hinge.style.transform = `translateZ(${spineWidths[i] / 2}px) rotateY(${easeSwing * -140}deg)`;
        }

        const spine = el.querySelector<HTMLElement>('.bc-spine');
        if (spine) spine.style.filter = `brightness(${0.6 + eo * 0.4})`;
      });

      // A preserve-3d wrapper can receive clicks far outside its visible
      // face. Position separate, flat hit targets over the projected faces.
      const rootRect = root!.getBoundingClientRect();
      const hitRects = wrapperRefs.current.map((el, i) => {
        const centered = Math.abs(i - s.current) < 0.6;
        return el?.querySelector<HTMLElement>(centered ? '.bc-front' : '.bc-spine')?.getBoundingClientRect();
      });
      hitRefs.current.forEach((button, i) => {
        const rect = hitRects[i];
        if (!button || !rect) return;
        const targetWidth = Math.max(44, rect.width);
        button.style.left = `${rect.left - rootRect.left - (targetWidth - rect.width) / 2}px`;
        button.style.top = `${rect.top - rootRect.top}px`;
        button.style.width = `${targetWidth}px`;
        button.style.height = `${rect.height}px`;
        button.style.pointerEvents = s.opened === i || s.pending === i ? 'none' : 'auto';
      });

      if (progressRef.current) {
        progressRef.current.style.width = `${books.length > 1 ? (s.current / (books.length - 1)) * 100 : 100}%`;
        const progress = progressRef.current.parentElement;
        const progressValue = String(activeIndex + 1);
        if (progress?.getAttribute("aria-valuenow") !== progressValue) progress?.setAttribute("aria-valuenow", progressValue);
      }
      if (moving && visible) rafRef.current = requestAnimationFrame(step);
      else { running = false; rafRef.current = null; }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
        running = false;
      }
    });
    observer.observe(root);

    // Input handlers
    const clamp = (v: number) => Math.max(0, Math.min(v, books.length - 1));
    let wasBelowViewport = root.getBoundingClientRect().top >= window.innerHeight - 1;
    const onPageScroll = () => {
      const top = root.getBoundingClientRect().top;
      if (top >= window.innerHeight - 1) {
        wasBelowViewport = true;
      } else if (wasBelowViewport) {
        // Start at the second book when the shelf enters from below.
        const start = clamp(initialIndex);
        const s = state.current;
        s.target = start;
        s.current = start;
        s.opened = -1;
        s.pending = -1;
        s.dragging = false;
        s.openness.fill(0);
        s.opennessVelocity.fill(0);
        s.coverSwing.fill(0);
        s.coverClosures.fill(null);
        visiblePagesRef.current = -1;
        setVisiblePagesIndex(-1);
        setOpenedIndex(-1);
        wake();
        wasBelowViewport = false;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!root.contains(e.target as Node)) return;
      if (state.current.opened !== -1 || state.current.pending !== -1) return;
      // Vertical scrolling moves the page without advancing the shelf.
      const delta = e.shiftKey ? e.deltaY : Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : 0;
      if (!delta) return;
      state.current.target = clamp(state.current.target + Math.sign(delta) * 0.3);
      wake();
    };
    const onMouseDown = (e: MouseEvent) => {
      if (!root.contains(e.target as Node)) return;
      if (state.current.opened !== -1 || state.current.pending !== -1) return;
      state.current.dragging = true;
      state.current.startX = e.clientX;
      state.current.scrollStart = state.current.target;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!state.current.dragging || state.current.opened !== -1 || state.current.pending !== -1) return;
      state.current.target = clamp(state.current.scrollStart + (e.clientX - state.current.startX) * -0.01);
      wake();
    };
    const onMouseUp = () => (state.current.dragging = false);

    const onTouchStart = (e: TouchEvent) => {
      if (!root.contains(e.target as Node)) return;
      if (state.current.opened !== -1 || state.current.pending !== -1) return;
      state.current.dragging = true;
      state.current.startX = e.touches[0].clientX;
      state.current.scrollStart = state.current.target;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!state.current.dragging || state.current.opened !== -1 || state.current.pending !== -1) return;
      state.current.target = clamp(state.current.scrollStart + (e.touches[0].clientX - state.current.startX) * -0.01);
      wake();
    };
    const onTouchEnd = () => (state.current.dragging = false);

    window.addEventListener('scroll', onPageScroll, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mouseleave', onMouseUp);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd);

    return () => {
      observer.disconnect();
      wakeRef.current = () => {};
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('scroll', onPageScroll);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mouseleave', onMouseUp);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [books, initialIndex]);

  function handleClick(i: number) {
    const s = state.current;
    if (s.opened === i || s.pending === i) {
      closeBookInReverse();
      return;
    }
    if (closeSequenceTimerRef.current) clearTimeout(closeSequenceTimerRef.current);
    closeSequenceTimerRef.current = null;
    closingRef.current = false;
    // The open cover reveals the title leaf; each paper leaf turns on click.
    setReadingPage(0);
    if (s.opened !== -1 || s.pending !== -1 || s.openness.some(value => value > 0.02) || Math.round(s.current) === i) {
      s.opened = -1;
      s.pending = i;
      s.dragging = false;
      setOpenedIndex(-1);
    } else {
      s.target = i;
    }
    wakeRef.current();
  }

  function closeReading() {
    if (closeSequenceTimerRef.current) clearTimeout(closeSequenceTimerRef.current);
    closeSequenceTimerRef.current = null;
    closingRef.current = false;
    state.current.opened = -1;
    state.current.pending = -1;
    setReadingPage(0);
    setOpenedIndex(-1);
    wakeRef.current();
  }

  function closeBookInReverse(page = readingPage) {
    if (closingRef.current) return;
    if (page > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      closingRef.current = true;
      setReadingPage(page - 1);
      closeSequenceTimerRef.current = setTimeout(() => {
        closeSequenceTimerRef.current = null;
        closingRef.current = false;
        if (page > 1) closeBookInReverse(page - 1);
        else closeReading();
      }, PAGE_TURN_MS);
      return;
    }
    closeReading();
  }

  useEffect(() => {
    closeBookRef.current = closeBookInReverse;
  });

  return (
    <div ref={rootRef} className="bc-container" onKeyDown={(event) => {
      if (event.key === "Escape") closeBookInReverse();
      if (!reading && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        wakeRef.current();
        const s = state.current;
        s.target = Math.max(0, Math.min(books.length - 1, Math.round(s.target) + (event.key === "ArrowRight" ? 1 : -1)));
      }
    }}>
      <style>{CSS}</style>
      <div className="bc-tl">
        <span>{FEATURED_WORK_CONTENT.eyebrow}</span>
        <h2 id="featured-work-heading">{FEATURED_WORK_CONTENT.heading}</h2>
      </div>
      <p className="bc-instructions">{reading ? "Click the page to turn it" : books.length === 1 ? "Select the book to read" : FEATURED_WORK_CONTENT.hint}</p>
      <Link href={FEATURED_WORK_CONTENT.cta.href} className={`bc-tr ${reading ? 'hidden' : ''}`}>{FEATURED_WORK_CONTENT.cta.label}</Link>

      <button
        className={`bc-close ${reading ? 'visible' : ''}`}
        onClick={() => closeBookInReverse()}
        aria-label="Close book"
        tabIndex={reading ? 0 : -1}
      >
        <div className="bc-close-wrap">
          <span className="bc-line bc-line-1" />
          <span className="bc-line bc-line-2" />
        </div>
      </button>

      <div className={`bc-header ${reading ? 'hidden' : ''}`}>
        <h2 className="bc-title">{activeTitle}</h2>
      </div>

      <div className="bc-scene">
        <div ref={trackRef} className="bc-track">
          {books.map((b, i) => {
            const sW = b.spineW || 40;
            return (
              <div
                key={i}
                ref={(el) => { wrapperRefs.current[i] = el; }}
                className="bc-wrapper"
              >
                <div className="bc-book" style={{ height: `${b.h}px` }}>
                  {/* Front hinge (cover + inside) */}
                  <div className="bc-face bc-hinge" style={{ transform: `translateZ(${sW / 2}px)` }}>
                    <div className="bc-face bc-front" style={{ width: OPEN_W, background: b.color }}>
                      <div className="bc-overlay" />
                      {b.img ? (
                        <Image src={b.img} alt="" width={240} height={340} className="bc-cover-img portfolio-grade" />
                      ) : (
                        <div className="bc-cover-text" style={{ color: b.textColor }}>
                          {b.title}
                        </div>
                      )}
                      <div aria-hidden="true" className="bc-leather-grain" />
                    </div>
                    <div className="bc-face bc-inside" style={{ width: OPEN_W }}>
                      {b.img ? (
                        <Image src={b.img} alt="" width={240} height={340} className="bc-cover-img" />
                      ) : (
                        <div className="bc-cover-text" style={{ color: b.textColor }}>{b.title}</div>
                      )}
                    </div>
                  </div>

                  {/* The leaf checkboxes and labels follow the reference's CSS turn mechanism. */}
                  <div
                    id={`bc-page-${i}`}
                    aria-hidden={visiblePagesIndex !== i || openedIndex !== i}
                    className={`bc-face bc-page${visiblePagesIndex === i ? ' bc-page-open' : ''}${visiblePagesIndex === i && openedIndex !== i ? ' bc-page-closing' : ''}`}
                    style={{ transform: `translateZ(${sW / 2 - 1}px)` }}
                  >
                    <input id={`bc-leaf-${i}-1`} className="bc-leaf-check bc-leaf-check-1" type="checkbox" checked={visiblePagesIndex === i && readingPage >= 1} onChange={(event) => setLeafTurn(1, event.target.checked)} aria-label={`Turn the first page of ${b.title}`} />
                    <input id={`bc-leaf-${i}-2`} className="bc-leaf-check bc-leaf-check-2" type="checkbox" checked={visiblePagesIndex === i && readingPage >= 2} onChange={(event) => setLeafTurn(2, event.target.checked)} aria-label={`Turn the second page of ${b.title}`} />
                    <div className="bc-page-underlay"><BookPageContent book={b} pageIndex={2} interactive={visiblePagesIndex === i && readingPage >= 1} /></div>
                    <div className="bc-pages-stack">
                      <div className="bc-leaf bc-leaf-1">
                        <div className="bc-leaf-face bc-leaf-front"><BookPageContent book={b} pageIndex={0} /></div>
                        <div className="bc-leaf-face bc-leaf-back"><BookPageContent book={b} pageIndex={1} /></div>
                        <label className="bc-leaf-label" htmlFor={`bc-leaf-${i}-1`} role="button" tabIndex={openedIndex === i && visiblePagesIndex === i && readingPage < 2 ? 0 : -1} aria-label={readingPage >= 1 ? `Turn back to the title page of ${b.title}` : `Turn to the overview of ${b.title}`} onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setLeafTurn(1, readingPage < 1);
                          }
                        }} />
                      </div>
                      <div className="bc-leaf bc-leaf-2">
                        <div className="bc-leaf-face bc-leaf-front"><BookPageContent book={b} pageIndex={2} /></div>
                        <div className="bc-leaf-face bc-leaf-back"><BookPageContent book={b} pageIndex={2} interactive={visiblePagesIndex === i && readingPage >= 2} /></div>
                        <label className="bc-leaf-label" htmlFor={`bc-leaf-${i}-2`} role="button" tabIndex={openedIndex === i && visiblePagesIndex === i && readingPage >= 1 ? 0 : -1} aria-label={readingPage >= 2 ? `Turn back from project details for ${b.title}` : `Turn to project details for ${b.title}`} onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setLeafTurn(2, readingPage < 2);
                          }
                        }} />
                      </div>
                    </div>
                  </div>

                  <div className="bc-face bc-back" style={{ width: OPEN_W, background: b.color, transform: `rotateY(180deg) translateZ(${sW / 2}px)` }} />

                  <div className="bc-face bc-spine" style={{ width: sW, left: -sW / 2, background: b.color }}>
                    <div className="bc-spine-text" style={{ color: b.textColor }}>{b.title}</div>
                  </div>

                  <div className="bc-face bc-pages bc-pages-right" style={{ width: sW, left: OPEN_W - sW / 2 }} />
                  <div className="bc-face bc-pages bc-pages-top"    style={{ height: sW, top: -sW / 2 }} />
                  <div className="bc-face bc-pages bc-pages-bottom" style={{ height: sW, bottom: -sW / 2 }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bc-hit-layer">
        {books.map((book, i) => (
          <button key={i} ref={(el) => { hitRefs.current[i] = el; }} type="button"
            className="bc-hit-target" aria-label={`Open ${book.title}${book.category ? `, ${book.category}` : ''}`} aria-expanded={openedIndex === i} aria-controls={`bc-page-${i}`}
            tabIndex={openedIndex === i ? -1 : 0} onClick={() => handleClick(i)} />
        ))}
      </div>

      <div className="bc-progress" role="progressbar" aria-label="Featured project position" aria-valuemin={1} aria-valuemax={books.length} aria-valuenow={Math.max(1, books.findIndex((book) => book.title === activeTitle) + 1)}>
        <div ref={progressRef} className="bc-progress-bar" />
      </div>
    </div>
  );
}

const CSS = `
.bc-container { position: absolute; inset: 0; }
:root { --bc-text: var(--ink-on-dark); }
.bc-tl, .bc-tr { position: absolute; top: 88px; z-index: 10; opacity: 0.88; font-family: var(--font-portfolio); }
.bc-instructions { position: absolute; top: 166px; left: 40px; z-index: 10; max-width: 42ch; font-size: 12px; line-height: 1.5; color: var(--ink-on-dark-muted); }
.bc-tl { left: 40px; display: grid; gap: 5px; font-family: Georgia, serif; font-size: 12px; letter-spacing: 0.04em; }
.bc-tl h2 { margin: 0; font-family: var(--font-portfolio); font-size: clamp(22px, 2vw, 28px); font-weight: 500; letter-spacing: -0.035em; }
.bc-tr { right: 40px; font-size: 12px; font-weight: 500; }

.bc-header {
  position: absolute; bottom: calc(4% + 400px); left: 0; width: 100%;
  text-align: center; z-index: 10; pointer-events: none;
  transition: opacity 0.5s ease, transform 0.5s ease;
}
.bc-header.hidden { opacity: 0; transform: translateY(-10px); }
.bc-title {
  font-family: var(--font-portfolio); font-size: 14px; font-weight: 400;
  text-transform: uppercase; letter-spacing: 3px; margin: 0; color: var(--bc-text);
}

.bc-close {
  position: absolute; top: 88px; right: 40px;
  width: 44px; height: 44px; border: 1px solid var(--border-dark);
  border-radius: 50%; background: transparent; cursor: pointer; z-index: 100;
  opacity: 0; pointer-events: none;
  display: flex; align-items: center; justify-content: center;
  transition: opacity 0.4s ease, transform 0.4s ease, border-color 0.4s ease;
}
.bc-close:hover { transform: scale(1.08); border-color: var(--border-dark-strong); }
.bc-close.visible { opacity: 1; pointer-events: auto; }
.bc-close-wrap { position: relative; width: 14px; height: 14px; }
.bc-line {
  position: absolute; top: 50%; left: 0; width: 100%; height: 1px;
  background: var(--ink-on-dark); transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}
.bc-close.visible .bc-line-1 { transform: translateY(-50%) rotate(45deg); }
.bc-close.visible .bc-line-2 { transform: translateY(-50%) rotate(-45deg); }
.bc-close:hover .bc-line-1  { transform: translateY(-50%) rotate(135deg); }
.bc-close:hover .bc-line-2  { transform: translateY(-50%) rotate(45deg); }

.bc-scene { position: absolute; inset: 0; perspective: 3000px; overflow: hidden; pointer-events: none; z-index: 0; }
.bc-hit-layer { position: absolute; inset: 0; z-index: 5; pointer-events: none; overflow: hidden; }
.bc-hit-target { position: absolute; padding: 0; border: 0; background: transparent; cursor: pointer; pointer-events: none; }
.bc-hit-target:focus-visible { outline: 2px solid var(--ink-on-dark); outline-offset: 3px; }
.bc-track {
  position: absolute; bottom: 4%; left: 50%;
  transform-style: preserve-3d; will-change: transform;
}

.bc-wrapper {
  position: absolute; bottom: 0;
  transform-style: preserve-3d; will-change: transform;
  cursor: pointer;
}
.bc-book {
  position: relative; width: 240px;
  transform-style: preserve-3d; transform-origin: left center;
}

.bc-face {
  position: absolute; backface-visibility: hidden;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.bc-hinge {
  position: absolute; width: 240px; height: 100%; top: 0; left: 0;
  transform-origin: left center; transform-style: preserve-3d; backface-visibility: visible; will-change: transform;
}
.bc-front { width: 100%; height: 100%; top: 0; left: 0; transform: translateZ(1px); backface-visibility: hidden; box-shadow: inset 7px 0 13px rgba(0,0,0,0.2), inset -9px 0 15px rgba(0,0,0,0.22), 0 8px 16px rgba(0,0,0,0.18); }
.bc-leather-grain { position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0.14; mix-blend-mode: soft-light; background-image: repeating-radial-gradient(ellipse at 18% 22%, rgba(255,255,255,.12) 0 .45px, transparent .8px 4px), repeating-linear-gradient(112deg, transparent 0 7px, rgba(0,0,0,.12) 7.5px 8px, transparent 8.5px 17px); }
.bc-inside {
  width: 100%; height: 100%; top: 0; left: 0;
  background: var(--color-stone); transform: rotateY(180deg) translateZ(1px);
  backface-visibility: hidden;
  background-image: linear-gradient(to right, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0) 10%);
}
.bc-page {
  width: 236px; height: calc(100% - 4px); top: 2px; left: 2px;
  background: var(--color-ivory); box-sizing: border-box;
  box-shadow: inset -5px 0 10px rgba(0,0,0,0.02); border-radius: 1px 3px 3px 1px;
  overflow: visible; transform-style: preserve-3d; pointer-events: none; visibility: hidden;
}
.bc-page-open { pointer-events: auto; visibility: visible; cursor: pointer; }
.bc-page-closing { pointer-events: none; cursor: default; }
.bc-leaf-check { display: none; }
.bc-page-underlay { position: absolute; z-index: 0; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 0 5px 5px 0; background: linear-gradient(90deg, #e1ddd8 0%, #fffbf6 100%); box-shadow: inset 0 -1px 2px rgba(50,50,50,.1), inset -1px 0 1px rgba(150,150,150,.2); }
.bc-pages-stack { position: absolute; z-index: 10; inset: 1% 0; height: 98%; transform-style: preserve-3d; }
.bc-leaf { position: absolute; inset: 0; transform-origin: left center; transform-style: preserve-3d; transition-property: transform; transition-timing-function: ease; transition-duration: ${PAGE_TURN_MS}ms; border-radius: 0 5px 5px 0; }
.bc-leaf-1 { z-index: 4; transform: rotateY(0deg); }
.bc-leaf-2 { z-index: 3; transform: rotateY(0deg); }
.bc-leaf-check-1:checked ~ .bc-pages-stack .bc-leaf-1 { z-index: 2; transform: rotateY(-140deg); }
.bc-leaf-check-1:checked ~ .bc-pages-stack .bc-leaf-2 { z-index: 4; }
.bc-leaf-check-2:checked ~ .bc-pages-stack .bc-leaf-2 { transform: rotateY(-140deg); }
.bc-leaf-face { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; backface-visibility: hidden; background: linear-gradient(90deg, #e1ddd8 0%, #fffbf6 100%); box-shadow: inset 0 -1px 2px rgba(50,50,50,.1), inset -1px 0 1px rgba(150,150,150,.2); border-radius: 0 5px 5px 0; }
.bc-leaf-face:hover { box-shadow: inset 1px 0 2px rgba(50,50,50,.1), inset -3px 1px 1px rgba(150,150,150,.2); }
.bc-leaf-back { transform: rotateY(180deg); }
.bc-leaf-label { position: absolute; z-index: 5; inset: 0; cursor: pointer; }
.bc-leaf-label:focus-visible { outline: 2px solid var(--color-ink); outline-offset: -4px; }
.bc-page-inner { position: relative; z-index: 6; width: 100%; text-align: center; padding: 20px; pointer-events: none; }
.bc-page-eyebrow { font-family: var(--font-portfolio); font-size: 10px; letter-spacing: 4px; text-transform: uppercase; color: var(--color-charcoal); margin-bottom: 15px; }
.bc-page-title { font-family: var(--font-portfolio); font-size: 18px; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; color: var(--color-ink); margin: 0; line-height: 1.4; }
.bc-page-description { font-size: 13px; line-height: 1.45; color: var(--color-charcoal); margin: 16px 0 0; }
.bc-page-link { position: relative; z-index: 7; display: inline-block; margin-top: 14px; color: var(--color-ink); font-size: 12px; text-decoration: underline; text-underline-offset: 3px; pointer-events: auto; }
.bc-page[aria-hidden="true"] .bc-page-link { pointer-events: none; }
.bc-page-rule { width: 20px; height: 1px; background: var(--color-ink); margin: 20px auto 0; }

.bc-overlay {
  position: absolute; inset: 0; z-index: 1; pointer-events: none;
  background: linear-gradient(to right, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0) 10%, rgba(0,0,0,0.1) 95%, rgba(0,0,0,0.2) 100%);
}
.bc-cover-img { width: 100%; height: 100%; object-fit: cover; }
.bc-cover-text {
  width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  padding: 20px; box-sizing: border-box;
  font-family: var(--font-portfolio); font-size: 20px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 1px; line-height: 1.4;
  text-align: center;
}

.bc-back { width: 240px; height: 100%; top: 0; left: 0; }

.bc-spine {
  width: 40px; height: 100%; top: 0; left: -20px;
  transform: rotateY(-90deg);
  box-shadow: inset 5px 0 10px rgba(255,255,255,0.2), inset -5px 0 10px rgba(0,0,0,0.3);
  border-right: 1px solid rgba(0,0,0,0.1);
}
.bc-spine-text {
  writing-mode: vertical-rl; text-orientation: mixed;
  transform: rotate(180deg);
  font-family: var(--font-portfolio); font-size: 13px; font-weight: 700;
  letter-spacing: 1px; text-transform: uppercase;
  white-space: nowrap; padding: 20px 0; width: 100%;
  text-align: center; display: flex; align-items: center; gap: 15px;
}

.bc-pages {
  background: var(--color-stone);
  background-image: repeating-linear-gradient(to right, transparent, transparent 2px, rgba(0,0,0,0.05) 2px, rgba(0,0,0,0.05) 3px);
}
.bc-pages-right  { width: 40px; height: 100%; top: 0; left: 220px; transform: rotateY(90deg); }
.bc-pages-top    { width: 240px; height: 40px; left: 0; top: -20px; transform: rotateX(90deg);
                   background-image: repeating-linear-gradient(to bottom, transparent, transparent 2px, rgba(0,0,0,0.05) 2px, rgba(0,0,0,0.05) 3px); }
.bc-pages-bottom { width: 240px; height: 40px; left: 0; bottom: -20px; transform: rotateX(-90deg);
                   background-image: repeating-linear-gradient(to bottom, transparent, transparent 2px, rgba(0,0,0,0.05) 2px, rgba(0,0,0,0.05) 3px);
                   box-shadow: 0 0 15px 5px rgba(0,0,0,0.2); }

.bc-progress {
  position: absolute; bottom: 40px; left: 50%; transform: translateX(-50%);
  width: 200px; height: 2px; background: var(--border-dark); z-index: 20;
}
.bc-progress-bar { height: 100%; width: 0%; background: var(--bc-text); will-change: width; }

@media (max-width: 900px) {
  .bc-progress { width: 140px; }
}
@media (max-width: 600px) {
  .bc-tl, .bc-tr { top: 80px; }
  .bc-tl, .bc-instructions { left: 20px; }
  .bc-tr { right: 20px; }
  .bc-instructions { top: 136px; max-width: calc(100vw - 40px); }
  .bc-close { top: 80px; right: 20px; }
  .bc-header { display: none; }
  .bc-scene { perspective: 2000px; }
}
@media (prefers-reduced-motion: reduce) {
  .bc-book, .bc-hinge, .bc-header, .bc-close, .bc-line { transition: none !important; }
  .bc-leaf { transition: none !important; }
}
`;
