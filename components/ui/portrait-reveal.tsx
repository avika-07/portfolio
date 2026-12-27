"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { PortraitParticles, type ParticleController } from "@/components/ui/portrait-particles";

type Props = {
  grainSrc: string;
  photoSrc: string;
  pointsSrc: string;
  alt: string;
};

export function PortraitReveal({ grainSrc, photoSrc, pointsSrc, alt }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const particles = useRef<ParticleController | null>(null);
  const [ready, setReady] = useState(false);
  const position = useRef({ x: 0.5, y: 0.35 });
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  function revealAt(x: number, y: number) {
    if (!frame.current) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    position.current = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) };
    particles.current?.move(position.current.x, position.current.y);
    frame.current.style.setProperty("--reveal-x", `${position.current.x * 100}%`);
    frame.current.style.setProperty("--reveal-y", `${position.current.y * 100}%`);
    frame.current.dataset.revealing = "true";
  }

  function revealPointer(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    revealAt((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  }

  function hide() {
    particles.current?.release();
    if (frame.current) frame.current.dataset.revealing = "false";
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-0.07, 0], ArrowRight: [0.07, 0], ArrowUp: [0, -0.04], ArrowDown: [0, 0.04],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    revealAt(position.current.x + direction[0], position.current.y + direction[1]);
  }

  return (
    <div ref={frame} className="portrait-reveal" data-rendered={ready} role="img" aria-label={alt} tabIndex={0}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") revealPointer(event); }}
      onPointerMove={(event) => { if (event.pointerType !== "touch" || event.buttons) revealPointer(event); }}
      onPointerDown={(event) => {
        revealPointer(event);
        particles.current?.pulse();
        if (event.pointerType === "touch") event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => { if (event.pointerType === "touch") hideTimer.current = setTimeout(hide, 450); }}
      onPointerCancel={hide} onPointerLeave={(event) => { if (event.pointerType !== "touch") hide(); }}
      onFocus={() => revealAt(position.current.x, position.current.y)} onBlur={hide} onKeyDown={onKeyDown}>
      <Image src={grainSrc} alt="" fill unoptimized sizes="(max-width: 767px) 65vw, 40vw" loading="eager" className="portrait-grain" />
      <Image src={photoSrc} alt="" fill unoptimized sizes="(max-width: 767px) 65vw, 40vw" loading="eager" className="portrait-photo" />
      <PortraitParticles pointsSrc={pointsSrc} photoSrc={photoSrc} controller={particles} onReady={setReady} />
    </div>
  );
}
