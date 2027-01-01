"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { useSession } from "next-auth/react";

// Load Three.js ONLY for this hero (never bundled into other routes)
const ScrollHeadHero = dynamic(
  () => import("@/components/landing/ScrollHeadHero"),
  { ssr: false }
);

const STORY_LINES = [
  { text: "SCENE 1. Nora leaves her car keys at home.", color: "#ffffff" },
  { text: "SCENE 3. Nora drives down the highway.", color: "#ffffff" },
  { text: "Plot hole. She never took her keys.", color: "#ffc861" },
  { text: "Fixed: Nora rides home in a cab.", color: "#6ee7b7" },
];

const CHAPTER_LINES = [
  "Every story has a memory.",
  "Until one scene forgets.",
  "ScriptForge remembers, and helps you fix it.",
];

export default function Home() {
  const { data: session, status } = useSession();
  const isAuthenticated = status === "authenticated" && Boolean(session?.user);
  const ctaHref = isAuthenticated ? "/dashboard" : "/login";
  const ctaLabel = isAuthenticated ? "Open Dashboard" : "Sign in to start";

  const wrapRef = useRef(null);
  const pinRef = useRef(null);
  const darkRef = useRef(null);
  const copyRef = useRef(null);
  const logoRef = useRef(null);
  const storyRefs = useRef([]);
  const chapterRefs = useRef([]);

  const [webglFailed, setWebglFailed] = useState(false);
  const handleFatalError = useCallback(() => setWebglFailed(true), []);

  return (
    <div
      id="wrap"
      ref={wrapRef}
      className="relative w-full bg-[#eaecf0] text-[#0b0c10] h-[1400vh] max-[699px]:h-screen motion-reduce:h-screen"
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
            storyRefs={storyRefs}
            chapterRefs={chapterRefs}
            onFatalError={handleFatalError}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[#eaecf0]">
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

        {/* Top-left wordmark — turns white once scroll zooms past 77% */}
        <Link
          ref={logoRef}
          href="/"
          className="absolute left-[5vw] top-8 z-[2] text-base font-bold uppercase tracking-[0.12em] text-[#0b0c10] transition-colors duration-300"
        >
          SCRIPTFORGE
        </Link>

        {/* Dark fade overlay revealed between 74% and 80% scroll */}
        <div
          id="dark"
          ref={darkRef}
          className="pointer-events-none absolute inset-0 bg-[#04020d] opacity-0"
          aria-hidden="true"
        />

        {/* Scroll-revealed continuity story (81% -> 100%, holds after 91.5%) */}
        <div
          id="story"
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[22px] px-[8vw] text-center font-screenplay text-[clamp(18px,2.4vw,32px)] leading-[1.45] text-white"
        >
          {STORY_LINES.map((line, i) => (
            <p
              key={line.text}
              ref={(el) => {
                storyRefs.current[i] = el;
              }}
              style={{
                color: line.color,
                opacity: 0,
                transform: "translateY(24px)",
                transition: "opacity 0.5s, transform 0.5s, color 0.5s",
              }}
              className="m-0"
            >
              {line.text}
            </p>
          ))}
        </div>

        {/* Scroll chapter statements (9% -> 63%, hidden on mobile & reduced motion) */}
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
            <span className="inline-block bg-[#eef0f4] px-[0.08em]">
              Catch plot holes
            </span>
            <br />
            <span className="inline-block bg-[#eef0f4] px-[0.08em]">
              before readers do.
            </span>
          </h1>
          <p className="m-0 mb-5 max-w-[440px] leading-[1.5]">
            Upload your script and see what doesn&rsquo;t add up.
          </p>
          <Link
            href={ctaHref}
            className="inline-block rounded-[6px] bg-[#0b0c10] px-[22px] py-[14px] text-base font-normal text-white no-underline transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c10]"
          >
            {ctaLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
