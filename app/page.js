"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import ScriptForgeMark from "@/components/ScriptForgeMark";

// Load Three.js ONLY for this hero (never bundled into other routes)
const ScrollHeadHero = dynamic(
  () => import("@/components/landing/ScrollHeadHero"),
  { ssr: false }
);

const CHAPTER_LINES = [
  "Every story has a memory.",
  "Until one scene forgets.",
  "ScriptForge remembers, and helps you fix it.",
];

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated" && Boolean(session?.user);
  const ctaHref = isAuthenticated ? "/dashboard" : "/login";
  const ctaLabel = isAuthenticated ? "Open Dashboard" : "Sign in to start";

  const wrapRef = useRef(null);
  const pinRef = useRef(null);
  const darkRef = useRef(null);
  const copyRef = useRef(null);
  const logoRef = useRef(null);
  const chapterRefs = useRef([]);
  const exitTimerRef = useRef(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const handleFatalError = useCallback(() => setWebglFailed(true), []);

  useEffect(() => {
    router.prefetch(ctaHref);
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
  }, [router, ctaHref]);

  const handleScrollComplete = useCallback(() => {
    if (exitTimerRef.current) return;
    setExiting(true);
    exitTimerRef.current = setTimeout(() => {
      router.push(ctaHref);
    }, 180);
  }, [router, ctaHref]);

  return (
    <div
      id="wrap"
      ref={wrapRef}
      className="font-hero relative w-full bg-white text-[#0b0c10] h-[1150vh] max-[699px]:h-screen motion-reduce:h-screen"
    >
      <div
        id="pin"
        ref={pinRef}
        className="sticky top-0 h-screen w-full overflow-hidden"
      >
        {/* Dual-pass WebGL hero matching scriptforge-hero-chapters-preview.html */}
        {!webglFailed ? (
          <ScrollHeadHero
            wrapRef={wrapRef}
            pinRef={pinRef}
            darkRef={darkRef}
            copyRef={copyRef}
            logoRef={logoRef}
            chapterRefs={chapterRefs}
            onComplete={handleScrollComplete}
            onFatalError={handleFatalError}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-white">
            <Image
              src="/images/hero-silhouette.png"
              alt="ScriptForge silhouette"
              width={588}
              height={882}
              priority
              className="h-[85vh] w-auto object-contain object-bottom"
            />
          </div>
        )}

        {/* Top-right wordmark on clean background, clear of the top-left halftone dots */}
        <Link
          ref={logoRef}
          href="/"
          className="absolute right-[5vw] top-8 z-[2] inline-flex items-center gap-2 text-base font-bold uppercase tracking-[0.12em] text-[#0b0c10] transition-colors duration-300"
        >
          <ScriptForgeMark className="h-4 w-4 shrink-0" />
          <span>SCRIPTFORGE</span>
        </Link>

        {/* Dark fade overlay revealed as zoom completes (91% -> 98%) */}
        <div
          id="dark"
          ref={darkRef}
          className="pointer-events-none absolute inset-0 bg-[#04020d] opacity-0"
          aria-hidden="true"
        />

        {/* Subtle final fade before navigating directly to /login (or /dashboard) */}
        <div
          className={`pointer-events-none absolute inset-0 z-10 bg-[#04020d] transition-opacity duration-200 ${
            exiting ? "opacity-100" : "opacity-0"
          }`}
          aria-hidden="true"
        />

        {/* Scroll chapter statements (11% -> 77%, hidden on mobile & reduced motion) */}
        {CHAPTER_LINES.map((text, i) => (
          <div
            key={text}
            ref={(el) => {
              chapterRefs.current[i] = el;
            }}
            style={{
              opacity: 0,
              transform: "translateY(-30%)",
              filter: "blur(10px)",
              transition: "opacity 0.9s, transform 0.9s, filter 0.9s",
            }}
            className="ch pointer-events-none absolute left-[6vw] top-1/2 w-[min(520px,40vw)] text-[clamp(34px,5vw,76px)] leading-[1.06] tracking-[-0.025em] text-[#0b0c10] max-[699px]:hidden motion-reduce:hidden"
          >
            {text}
          </div>
        ))}

        {/* Bottom-left headline + primary action — fades out as scroll begins (4% -> 8%) */}
        <div
          ref={copyRef}
          className="copy absolute bottom-[7vh] left-[5vw] z-[2]"
        >
          <em className="mb-3 block text-[12px] font-semibold not-italic tracking-[0.14em] text-[#5b5e68]">
            CONTINUITY CHECKER FOR WRITERS
          </em>
          <h1 className="m-0 mb-5 text-[clamp(34px,5.4vw,86px)] font-normal leading-[1.02] tracking-[-0.04em] text-[#0b0c10]">
            <span className="inline-block bg-white px-[0.08em]">
              Catch plot holes
            </span>
            <br />
            <span className="inline-block bg-white px-[0.08em]">
              before readers do.
            </span>
          </h1>
          <p className="m-0 mb-5 max-w-[440px] leading-[1.5]">
            Upload your script and see what doesn&rsquo;t add up.
          </p>
          <p className="m-0 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.22em] text-[#5b5e68] max-[699px]:hidden motion-reduce:hidden">
            <span>Scroll to explore</span>
            <span aria-hidden="true" className="inline-block animate-bounce">
              ↓
            </span>
          </p>
          <Link
            href={ctaHref}
            className="hidden rounded-[6px] bg-[#0b0c10] px-[22px] py-[14px] text-base font-normal text-white no-underline transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c10] max-[699px]:inline-block motion-reduce:inline-block"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
