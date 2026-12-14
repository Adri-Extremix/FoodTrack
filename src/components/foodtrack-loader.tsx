"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";
import {
  CLOSED_LID_PATH,
  computeLoaderFrame,
  LOADER_CYCLE_MS,
  REDUCED_MOTION_FRAME,
  type LoaderFrameState,
} from "./foodtrack-loader-motion";

interface FoodTrackLoaderProps {
  /** Visible Spanish status label rendered beneath the mark. */
  label?: string;
  /** Delay before fading in, avoiding brief flashes on warm responses. */
  delayMs?: number;
  /** Layout footprint on the flat canvas surface. */
  variant?: "stage" | "fullscreen";
  className?: string;
}

export function FoodTrackLoader({
  label = "Cargando...",
  delayMs = 400,
  variant = "stage",
  className = "",
}: FoodTrackLoaderProps) {
  const uid = useId();
  const lensClipId = `${uid}-lens`;
  const spoonClipId = `${uid}-spoon`;

  const cupRef = useRef<SVGGElement>(null);
  const spoonRef = useRef<SVGPathElement>(null);
  const lidRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const applyFrame = (frame: LoaderFrameState) => {
      cupRef.current?.setAttribute(
        "transform",
        `translate(0 ${frame.cupDy.toFixed(2)})`,
      );
      if (lidRef.current) {
        lidRef.current.setAttribute("d", frame.lidPath);
        lidRef.current.setAttribute("opacity", frame.lidOpacity.toFixed(2));
        lidRef.current.setAttribute(
          "transform",
          `translate(${frame.lidTx.toFixed(2)} ${frame.lidTy.toFixed(2)})`,
        );
      }
      if (spoonRef.current) {
        spoonRef.current.setAttribute(
          "transform",
          `translate(${frame.spoonTx.toFixed(2)} ${frame.spoonTy.toFixed(2)})`,
        );
        spoonRef.current.setAttribute("opacity", frame.spoonOpacity.toFixed(2));
      }
    };

    const motionQuery =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    let rafId = 0;
    let startTimerId: ReturnType<typeof setTimeout> | null = null;
    let elapsedMs = 0;
    let lastTimestamp = 0;

    const stopLoop = () => {
      if (startTimerId !== null) {
        clearTimeout(startTimerId);
        startTimerId = null;
      }
      if (rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = (timestamp: number) => {
      if (lastTimestamp !== 0) {
        elapsedMs = (elapsedMs + (timestamp - lastTimestamp)) % LOADER_CYCLE_MS;
      }
      lastTimestamp = timestamp;
      applyFrame(computeLoaderFrame(elapsedMs / LOADER_CYCLE_MS));
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = (waitBeforeStartMs: number) => {
      stopLoop();
      if (motionQuery?.matches) {
        applyFrame(REDUCED_MOTION_FRAME);
        return;
      }
      if (document.hidden) {
        return;
      }
      const launch = () => {
        startTimerId = null;
        if (document.hidden || motionQuery?.matches) return;
        lastTimestamp = 0;
        rafId = requestAnimationFrame(tick);
      };
      if (waitBeforeStartMs > 0) {
        applyFrame(computeLoaderFrame(0));
        startTimerId = setTimeout(launch, waitBeforeStartMs);
      } else {
        launch();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop(0);
      }
    };

    const onMotionPreferenceChange = () => {
      startLoop(0);
    };

    startLoop(Math.max(0, delayMs));
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery?.addEventListener("change", onMotionPreferenceChange);

    return () => {
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery?.removeEventListener("change", onMotionPreferenceChange);
    };
  }, [delayMs]);

  const containerLayout =
    variant === "fullscreen"
      ? "fixed inset-0 z-40 flex flex-col items-center justify-center bg-canvas px-6"
      : "flex min-h-[60dvh] w-full flex-col items-center justify-center bg-canvas px-6";

  const delayStyle = {
    "--ft-loader-delay": `${Math.max(0, delayMs)}ms`,
  } as CSSProperties;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`${containerLayout} ${className}`.trim()}
    >
      <div
        className="ft-loader-stage flex flex-col items-center gap-3.5"
        style={delayStyle}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="ft-loader-mark h-20 w-20 sm:h-24 sm:w-24"
        >
          <defs>
            <clipPath id={lensClipId}>
              <circle cx="13.2" cy="13.2" r="10.55" />
            </clipPath>
            <clipPath id={spoonClipId}>
              <rect x="2" y="2" width="24" height="9.4" />
            </clipPath>
          </defs>

          {/* Magnifying glass handle */}
          <line
            x1="20.6"
            y1="20.6"
            x2="28.0"
            y2="28.0"
            stroke="var(--accent)"
            strokeWidth="3.8"
            strokeLinecap="round"
          />

          {/* Solid Terracotta Clay lens */}
          <circle cx="13.2" cy="13.2" r="10.9" fill="var(--accent)" />

          {/* Yogurt cup, peeling foil lid, and FoodTrack spoon inside the lens */}
          <g clipPath={`url(#${lensClipId})`}>
            <g ref={cupRef} className="ft-loader-cup" fill="var(--canvas)">
              {/* Spoon entering along its 22-deg axis, clipped cleanly at the rim top */}
              <g clipPath={`url(#${spoonClipId})`}>
                <path
                  ref={spoonRef}
                  className="ft-loader-spoon"
                  d="M11.65 14.3L9.22 7.95A0.85 0.85 0 0 1 10.78 7.3L13.25 14.3A0.85 0.85 0 0 1 11.65 14.3Z"
                  transform="translate(-1.15 -3.00)"
                  opacity="0"
                />
              </g>
              {/* Exact FoodTrackLogo rim */}
              <path d="M8.9 11.1H17.9A0.68 0.68 0 0 1 17.9 12.46H8.9A0.68 0.68 0 0 1 8.9 11.1Z" />
              {/* Exact FoodTrackLogo tapered yogurt cup */}
              <path d="M9.15 13.35L17.65 13.35L16.72 18.65Q16.56 19.85 15.36 19.85L11.44 19.85Q10.24 19.85 10.08 18.65Z" />
            </g>

            {/* Inextensible flush foil lid peeling left-to-right */}
            <path
              ref={lidRef}
              className="ft-loader-lid"
              d={CLOSED_LID_PATH}
              stroke="var(--canvas)"
              strokeWidth="0.92"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </g>
        </svg>

        {label ? (
          <p className="text-xs font-medium tracking-tight text-ink-muted">
            {label}
          </p>
        ) : null}
      </div>
    </div>
  );
}
