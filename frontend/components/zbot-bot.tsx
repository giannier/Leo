"use client";

/**
 * Z-BOT, the mascot, alive on the sign-in screens.
 *
 * The picture is Zentek360's artwork with its painted face wiped off the screen; the eyes and mouth
 * you see are drawn on top (SVG) so they can blink, look at the field being typed in, close while a
 * password is typed, and change with the mood. Everything that moves is switched off for people who
 * ask the system for less motion: the bot is then a still picture with a static face and the
 * message appears at once.
 *
 * `useBotBrain` is the one place that decides what the bot does; `ZBot` and `BotBubble` only draw it.
 */

import Image from "next/image";
import {
  AnimatePresence,
  LazyMotion,
  domAnimation,
  m,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";

import zbotFull from "@/components/zbot-mascota-sin-cara.webp";
import zbotHead from "@/components/zbot-cabeza-sin-cara.webp";

export type BotTone = "ok" | "error" | "warn";
export type BotSays = { text: string; tone: BotTone } | null | undefined;
export type BotMood = "idle" | "wink" | "happy" | "sad" | "think" | "closed";
type CueKind = "hop" | "shake" | "bounce";
type Cue = { kind: CueKind; id: number } | null;
type Gaze = { x: number; y: number } | null;

/* ------------------------------------------------------------------ Brain */

const GREETING_MS = 5200;
const TYPE_MS = 24;

function useTypewriter(full: string | null, reduced: boolean) {
  const [typed, setTyped] = useState<{ full: string | null; n: number }>({ full, n: 0 });
  // A new sentence starts from zero (adjusting state while rendering, not in an effect).
  if (typed.full !== full) setTyped({ full, n: 0 });

  useEffect(() => {
    if (!full || reduced) return;
    const id = window.setInterval(() => {
      setTyped((t) => (t.full === full && t.n < full.length ? { ...t, n: t.n + 1 } : t));
    }, TYPE_MS);
    return () => window.clearInterval(id);
  }, [full, reduced]);

  if (!full) return { shown: "", speaking: false };
  const n = reduced ? full.length : typed.full === full ? typed.n : 0;
  return { shown: full.slice(0, n), speaking: n < full.length };
}

export interface BotBrain {
  mood: BotMood;
  /** The whole sentence the bubble will end up showing (null: no bubble). */
  full: string | null;
  /** How much of it has been "said" so far. */
  shown: string;
  speaking: boolean;
  tone: BotTone;
  gaze: Gaze;
  cue: Cue;
  /** Spread these on the element that wraps the form. */
  formProps: {
    onFocusCapture: (e: React.FocusEvent<HTMLElement>) => void;
    onBlurCapture: (e: React.FocusEvent<HTMLElement>) => void;
    onInputCapture: (e: React.FormEvent<HTMLElement>) => void;
  };
}

export function useBotBrain({ says, greeting }: { says: BotSays; greeting: string }): BotBrain {
  const reduced = useReducedMotion() ?? false;

  const [greeting_on, setGreetingOn] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setGreetingOn(false), GREETING_MS);
    return () => window.clearTimeout(id);
  }, []);

  // A message stays until the person starts fixing it (typing): then the bot goes quiet. The
  // alert inside the form is still there for whoever needs to read it again.
  const key = says ? `${says.tone}:${says.text}` : null;
  const [seenKey, setSeenKey] = useState(key);
  const [quiet, setQuiet] = useState(false);
  const [cue, setCue] = useState<Cue>({ kind: "hop", id: 1 }); // the greeting
  if (seenKey !== key) {
    setSeenKey(key);
    setQuiet(false);
    if (says) {
      setCue({ kind: says.tone === "error" ? "shake" : says.tone === "ok" ? "bounce" : "hop", id: Date.now() });
    }
  }

  const [field, setField] = useState<"text" | "password" | null>(null);
  const [gaze, setGaze] = useState<Gaze>(null);

  const active = says && !quiet ? says : null;
  const full = active ? active.text : greeting_on && !quiet ? greeting : null;
  const { shown, speaking } = useTypewriter(full, reduced);

  let mood: BotMood = "idle";
  if (active) mood = active.tone === "error" ? "sad" : active.tone === "warn" ? "think" : "happy";
  else if (field === "password") mood = "closed";
  else if (greeting_on) mood = "wink";

  const target = (el: EventTarget | null): HTMLInputElement | null =>
    el instanceof HTMLInputElement || el instanceof HTMLSelectElement ? (el as HTMLInputElement) : null;

  return {
    mood,
    full,
    shown,
    speaking,
    tone: active?.tone ?? "ok",
    gaze,
    cue,
    formProps: {
      onFocusCapture(e) {
        const el = target(e.target);
        if (!el) return;
        const r = el.getBoundingClientRect();
        setField(el.type === "password" ? "password" : "text");
        setGaze({ x: r.left + Math.min(r.width, 24), y: r.top + r.height / 2 });
      },
      onBlurCapture(e) {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setField(null);
        setGaze(null);
      },
      onInputCapture(e) {
        const el = target(e.target);
        setQuiet(true);
        if (!el) return;
        // The eyes follow the text as it grows along the field.
        const r = el.getBoundingClientRect();
        setGaze({ x: r.left + Math.min(r.width - 24, 24 + el.value.length * 9), y: r.top + r.height / 2 });
      },
    },
  };
}

/* -------------------------------------------------------------------- Face */

// Where the screen's features sit in the artwork (478 px wide; the head crop shares the origin).
const EYE_L = { x: 127, y: 221 };
const EYE_R = { x: 253, y: 205 };
const MOUTH = { x: 194, y: 257 };
const GLOW = "#ffa81c";

function Eye({ side, kind }: { side: -1 | 1; kind: "open" | "happy" | "closed" | "sad" | "think" }) {
  const stroke = { fill: "none", stroke: GLOW, strokeWidth: 9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const r = kind === "think" && side === 1 ? 14 : kind === "sad" ? 18 : 21;
  return (
    <m.g
      key={kind}
      initial={{ opacity: 0, scale: 0.7 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.16 }}
      style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
    >
      {kind === "happy" ? <path d="M-23 7 Q0 -25 23 7" {...stroke} /> : null}
      {kind === "closed" ? <path d="M-23 -2 Q0 13 23 -2" {...stroke} /> : null}
      {kind === "open" || kind === "sad" || kind === "think" ? <circle r={r} {...stroke} /> : null}
      {kind === "sad" ? (
        <path d={`M${24 * side} -24 L${-18 * side} -38`} {...stroke} strokeWidth={7} />
      ) : null}
      {kind === "think" ? (
        <path d={`M${-22 * side} ${side === 1 ? -34 : -26} L${22 * side} ${side === 1 ? -40 : -30}`} {...stroke} strokeWidth={7} />
      ) : null}
    </m.g>
  );
}

function eyes(mood: BotMood): ["open" | "happy" | "closed" | "sad" | "think", "open" | "happy" | "closed" | "sad" | "think"] {
  switch (mood) {
    case "wink":
      return ["open", "happy"];
    case "happy":
      return ["happy", "happy"];
    case "closed":
      return ["closed", "closed"];
    case "sad":
      return ["sad", "sad"];
    case "think":
      return ["think", "think"];
    default:
      return ["open", "open"];
  }
}

function Mouth({ mood, speaking, reduced }: { mood: BotMood; speaking: boolean; reduced: boolean }) {
  const stroke = { fill: "none", stroke: GLOW, strokeWidth: 9, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  if (speaking && !reduced) {
    return (
      <m.ellipse
        rx={19}
        fill={GLOW}
        fillOpacity={0.9}
        animate={{ ry: [5, 15, 7, 17, 6] }}
        transition={{ duration: 0.55, repeat: Infinity, ease: "easeInOut" }}
      />
    );
  }
  switch (mood) {
    case "happy":
      return <path d="M-38 -2 Q0 50 38 -2 Z" fill={GLOW} fillOpacity={0.85} stroke={GLOW} strokeWidth={6} strokeLinejoin="round" />;
    case "sad":
      return <path d="M-30 18 Q0 -14 30 18" {...stroke} />;
    case "think":
      return <path d="M-22 6 Q0 11 22 3" {...stroke} />;
    case "closed":
      return <path d="M-20 0 Q0 14 20 0" {...stroke} />;
    default:
      return <path d="M-34 0 Q0 30 34 0" {...stroke} />;
  }
}

const REACTIONS: Record<CueKind, { animate: Record<string, number[]>; duration: number }> = {
  hop: { animate: { y: [0, -26, 0, -11, 0], rotate: [0, -4, 3, -1, 0] }, duration: 0.95 },
  shake: { animate: { x: [0, -12, 12, -9, 9, -4, 0], rotate: [0, -3, 3, -2, 2, 0, 0] }, duration: 0.65 },
  bounce: { animate: { y: [0, -34, 0, -15, 0], scale: [1, 1.05, 0.98, 1.02, 1] }, duration: 0.9 },
};

export function ZBot({
  variant,
  brain,
  className,
}: {
  variant: "full" | "head";
  brain: BotBrain;
  className?: string;
}) {
  const reduced = useReducedMotion() ?? false;
  const id = useId().replace(/:/g, "");
  const root = useRef<HTMLDivElement>(null);
  const controls = useAnimationControls();

  // Where the eyes point: toward the field in use, springily.
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const sx = useSpring(lx, { stiffness: 170, damping: 18 });
  const sy = useSpring(ly, { stiffness: 170, damping: 18 });
  const mx = useTransform(sx, (v) => v * 0.35);
  const my = useTransform(sy, (v) => v * 0.3);
  const { gaze } = brain;
  useEffect(() => {
    const el = root.current;
    if (!gaze || !el || reduced) {
      lx.set(0);
      ly.set(0);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0) return;
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * (variant === "full" ? 0.25 : 0.62);
    const dx = gaze.x - cx;
    const dy = gaze.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 240);
    lx.set((dx / d) * k * 12);
    ly.set((dy / d) * k * 9);
  }, [gaze, reduced, variant, lx, ly]);

  // Blinking, at uneven intervals.
  const [blink, setBlink] = useState(false);
  useEffect(() => {
    if (reduced) return;
    let t = 0;
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        t = window.setTimeout(() => {
          setBlink(false);
          loop();
        }, 130);
      }, 2400 + Math.random() * 3200);
    };
    loop();
    return () => window.clearTimeout(t);
  }, [reduced]);

  // Reactions (hop to say hello, shake for "no", bounce for "yes").
  const { cue } = brain;
  useEffect(() => {
    if (!cue || reduced) return;
    const r = REACTIONS[cue.kind];
    void controls.start({ ...r.animate, transition: { duration: r.duration, ease: "easeInOut" } });
  }, [cue, reduced, controls]);

  const [left, right] = eyes(brain.mood);
  const art = variant === "full" ? zbotFull : zbotHead;
  const vb = variant === "full" ? "0 0 478 880" : "0 0 478 338";

  return (
    <LazyMotion features={domAnimation} strict>
      <m.div
        ref={root}
        animate={controls}
        style={{ transformOrigin: "50% 100%", aspectRatio: variant === "full" ? "478 / 880" : "478 / 338" }}
        className={`relative ${className ?? ""}`}
      >
        <m.div
          animate={reduced ? undefined : { y: [0, -9, 0] }}
          transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
          className="relative h-full w-full"
        >
          <Image
            src={art}
            alt="Z-BOT, la mascota de Zentek360"
            // Only the version the screen size shows is fetched; the other stays display:none.
            loading="lazy"
            unoptimized
            className="block h-full w-full drop-shadow-[0_22px_26px_rgba(0,0,0,0.28)]"
          />
          <svg viewBox={vb} className="absolute inset-0 h-full w-full" aria-hidden="true" focusable="false">
            <defs>
              <filter id={`glow-${id}`} x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4.5" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <g filter={`url(#glow-${id})`}>
              <g transform={`translate(${EYE_L.x} ${EYE_L.y})`}>
                <m.g style={{ x: sx, y: sy }}>
                  <m.g
                    animate={{ scaleY: blink ? 0.08 : 1 }}
                    transition={{ duration: 0.08 }}
                    style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
                  >
                    <Eye side={-1} kind={left} />
                  </m.g>
                </m.g>
              </g>
              <g transform={`translate(${EYE_R.x} ${EYE_R.y})`}>
                <m.g style={{ x: sx, y: sy }}>
                  <m.g
                    animate={{ scaleY: blink && right === "open" ? 0.08 : 1 }}
                    transition={{ duration: 0.08 }}
                    style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
                  >
                    <Eye side={1} kind={right} />
                  </m.g>
                </m.g>
              </g>
              <g transform={`translate(${MOUTH.x} ${MOUTH.y})`}>
                <m.g style={{ x: mx, y: my }}>
                  <Mouth mood={brain.mood} speaking={brain.speaking} reduced={reduced} />
                </m.g>
              </g>
            </g>
          </svg>
        </m.div>
      </m.div>
    </LazyMotion>
  );
}

/* ------------------------------------------------------------------ Bubble */

const TONE_TEXT: Record<BotTone, string> = {
  ok: "text-ink",
  error: "text-danger",
  warn: "text-warning",
};

/** A speech cloud: it grows out of the bot's head, types what it says, and trails two puffs back to it. */
export function BotBubble({ brain, className }: { brain: BotBrain; className?: string }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {brain.full ? (
          <m.div
            key="bubble"
            aria-hidden="true"
            initial={reduced ? false : { opacity: 0, scale: 0.4, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7, y: 6 }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
            style={{ transformOrigin: "0% 100%" }}
            className={className}
          >
            <div
              className={`rounded-[1.5rem] bg-white px-4 py-3 text-sm font-semibold leading-snug shadow-[0_10px_30px_rgba(0,0,0,0.22)] ${TONE_TEXT[brain.tone]}`}
            >
              {/* The sentence is painted from `data-*` attributes (CSS `content`), not written into the page:
                  the form already carries the same message as a real alert, so this copy must not be read a
                  second time by a screen reader nor found twice by a text search (the e2e tests). The whole
                  sentence is laid out invisibly first, so the cloud does not resize as it types. */}
              <span className="grid">
                <span
                  data-full={brain.full}
                  className="invisible col-start-1 row-start-1 before:content-[attr(data-full)]"
                />
                <span data-shown={brain.shown} className="col-start-1 row-start-1 before:content-[attr(data-shown)]">
                  {brain.speaking ? <span className="ml-0.5 inline-block w-0.5 animate-pulse bg-current align-middle">&nbsp;</span> : null}
                </span>
              </span>
            </div>
            {/* The trail of puffs that makes it a cloud talking, not a box. */}
            <span className="absolute -bottom-2.5 left-3 size-3.5 rounded-full bg-white shadow-md" />
            <span className="absolute -bottom-5 left-0 size-2 rounded-full bg-white shadow-md" />
          </m.div>
        ) : null}
      </AnimatePresence>
    </LazyMotion>
  );
}
