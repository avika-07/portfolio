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
}

interface BookCarousel3DProps {
  books: Book[];
  initialIndex?: number;
  onOpenBook?: (index: number, book: Book) => void;
}


const OPEN_W = 240;
const GAP = 80;
const smoothstep = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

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
  const [openedIndex, setOpenedIndex] = useState(-1);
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
  });

  useEffect(() => { onOpenBookRef.current = onOpenBook; }, [onOpenBook]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || books.length === 0) return;
    const spineWidths = books.map(b => b.spineW || 40);
    const rotZs = books.map(b => b.rotZ || 0);
    let visible = false;
    let running = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wake = () => {
      if (!visible || running) return;
      running = true;
      rafRef.current = requestAnimationFrame(step);
    };
    wakeRef.current = wake;

    function step() {
      const s = state.current;
      // Finish closing the old cover before moving to and opening the new one.
      if (s.pending !== -1 && s.openness.every(value => value < 0.02)) {
        s.openness.fill(0);
        s.target = s.pending;
        if (Math.abs(s.current - s.target) < 0.01) {
          const next = s.pending;
          s.current = next;
          s.opened = next;
          s.pending = -1;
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
        const swing = smoothstep(Math.max(0, (s.openness[i] - 0.5) * 2));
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
      setActiveTitle(books[activeIndex].title);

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
        const scale = 1 + eo * 0.05;
        const rotZ = rotZs[i] * (1 - eo);

        // Reading mode
        const target = s.opened === i ? 1 : 0;
        s.openness[i] += (target - s.openness[i]) * (reduced ? 1 : s.pending !== -1 ? 0.12 : 0.06);
        if (Math.abs(target - s.openness[i]) > 0.001) moving = true;
        else s.openness[i] = target;
        const cOpen = s.openness[i];

        const riseP = Math.min(1, cOpen * 2);
        const swingP = Math.max(0, (cOpen - 0.5) * 2);
        const easeRise = smoothstep(riseP);
        const easeSwing = smoothstep(swingP);

        // Leave room for the swinging cover on desktop and center it on phones.
        if (window.innerWidth >= 700) x += easeSwing * (OPEN_W / 2);
        z += easeRise * 150;
        y += easeRise * -120;

        el.style.zIndex = String(zIndex);
        el.style.transform = `translateX(${x}px) translateY(${y}px) translateZ(${z}px) scale(${scale}) rotateZ(${rotZ}deg)`;

        const inner = el.querySelector<HTMLElement>('.bc-book');
        if (inner) inner.style.transform = `rotateY(${rotateY}deg)`;

        const hinge = el.querySelector<HTMLElement>('.bc-hinge');
        if (hinge) hinge.style.transform = `translateZ(${spineWidths[i] / 2}px) rotateY(${easeSwing * -140}deg)`;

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
        button.style.left = `${rect.left - rootRect.left}px`;
        button.style.top = `${rect.top - rootRect.top}px`;
        button.style.width = `${rect.width}px`;
        button.style.height = `${rect.height}px`;
        button.style.pointerEvents = s.opened === i || s.pending === i ? 'none' : 'auto';
      });

      if (progressRef.current) {
        progressRef.current.style.width = `${books.length > 1 ? (s.current / (books.length - 1)) * 100 : 100}%`;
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
      closeReading();
      return;
    }
    if (s.opened !== -1 || s.pending !== -1 || s.openness.some(value => value > 0.02) || Math.round(s.current) === i) {
      s.opened = -1;
      s.pending = i;
      s.dragging = false;
      setOpenedIndex(i);
    } else {
      s.target = i;
    }
    wakeRef.current();
  }

  function closeReading() {
    state.current.opened = -1;
    state.current.pending = -1;
    setOpenedIndex(-1);
    wakeRef.current();
  }

  return (
    <div ref={rootRef} className="bc-container" onKeyDown={(event) => {
      if (event.key === "Escape") closeReading();
      if (!reading && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault();
        wakeRef.current();
        const s = state.current;
        s.target = Math.max(0, Math.min(books.length - 1, Math.round(s.target) + (event.key === "ArrowRight" ? 1 : -1)));
      }
    }}>
      <style>{CSS}</style>
      <span className="bc-tl">{FEATURED_WORK_CONTENT.eyebrow}</span>
      <p className="bc-instructions">{books.length === 1 ? "Select the book to read" : FEATURED_WORK_CONTENT.hint}</p>
      <Link href={FEATURED_WORK_CONTENT.cta.href} className="bc-tr">{FEATURED_WORK_CONTENT.cta.label}</Link>

      <button
        className={`bc-close ${reading ? 'visible' : ''}`}
        onClick={closeReading}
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
                    </div>
                    <div className="bc-face bc-inside" style={{ width: OPEN_W }} />
                  </div>

                  {/* Reading page */}
                  <div aria-hidden={openedIndex !== i} className="bc-face bc-page" style={{ transform: `translateZ(${sW / 2 - 1}px)` }}>
                    <div className="bc-page-inner">
                      <div className="bc-page-eyebrow">{b.category ?? "Selected work"}</div>
                      <h3 className="bc-page-title">{b.title}</h3>
                      <div className="bc-page-rule" />
                      {b.description && <p className="bc-page-description">{b.description}</p>}
                      {b.href && <Link href={b.href} tabIndex={openedIndex === i ? 0 : -1} className="bc-page-link" onClick={(event) => event.stopPropagation()}>View project</Link>}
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
            className="bc-hit-target" aria-label={book.title} aria-expanded={openedIndex === i}
            tabIndex={openedIndex === i ? -1 : 0} onClick={() => handleClick(i)} />
        ))}
      </div>

      <div className="bc-progress">
        <div ref={progressRef} className="bc-progress-bar" />
      </div>
    </div>
  );
}

const CSS = `
.bc-container { position: absolute; inset: 0; }
:root { --bc-text: var(--ink-on-dark); }
.bc-tl, .bc-tr { position: absolute; top: 40px; z-index: 10; opacity: 0.8; font-family: var(--font-portfolio); }
.bc-instructions { position: absolute; top: 68px; left: 40px; z-index: 10; font-size: 12px; color: var(--ink-on-dark-muted); }
.bc-tl { left: 40px; font-family: Georgia, serif; font-size: 20px; }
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
  transform-origin: left center; transform-style: preserve-3d; will-change: transform;
}
.bc-front { width: 100%; height: 100%; top: 0; left: 0; }
.bc-inside {
  width: 100%; height: 100%; top: 0; left: 0;
  background: var(--color-stone); transform: rotateY(180deg) translateZ(1px);
  background-image: linear-gradient(to right, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0) 10%);
}
.bc-page {
  width: 236px; height: calc(100% - 4px); top: 2px; left: 2px;
  background: var(--color-ivory); box-sizing: border-box;
  box-shadow: inset -5px 0 10px rgba(0,0,0,0.02); border-radius: 1px 3px 3px 1px;
}
.bc-page-inner { text-align: center; padding: 20px; }
.bc-page-eyebrow { font-family: var(--font-portfolio); font-size: 10px; letter-spacing: 4px; text-transform: uppercase; color: var(--color-charcoal); margin-bottom: 15px; }
.bc-page-title { font-family: var(--font-portfolio); font-size: 18px; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; color: var(--color-ink); margin: 0; line-height: 1.4; }
.bc-page-description { font-size: 13px; line-height: 1.45; color: var(--color-charcoal); margin: 16px 0 0; }
.bc-page-link { display: inline-block; margin-top: 14px; color: var(--color-ink); font-size: 12px; text-decoration: underline; text-underline-offset: 3px; pointer-events: auto; }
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
  .bc-tl, .bc-tr { top: 24px; }
  .bc-tl, .bc-instructions { left: 20px; }
  .bc-tr { right: 20px; }
  .bc-instructions { top: 52px; }
  .bc-close { top: 76px; right: 20px; }
  .bc-header { display: none; }
  .bc-scene { perspective: 2000px; }
}
@media (prefers-reduced-motion: reduce) {
  .bc-book, .bc-hinge, .bc-header, .bc-close, .bc-line { transition: none !important; }
}
`;
