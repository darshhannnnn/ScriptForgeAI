"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import LiquidEther from "./LiquidEther";

const DARK_COLORS = ["#0a0a0a", "#171717", "#262626"];
const LIGHT_COLORS = ["#e2e8f0", "#ecfdf5", "#f1f5f9"];

export default function BackgroundWrapper({ children }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [isDark, setIsDark] = useState(false);
  const [allowFluid, setAllowFluid] = useState(false);

  useEffect(() => {
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };

    const desktopMedia = window.matchMedia("(min-width: 768px)");
    const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateCapability = () => {
      // Static background on mobile and for reduced-motion preferences
      setAllowFluid(desktopMedia.matches && !motionMedia.matches);
    };

    updateTheme();
    updateCapability();

    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    desktopMedia.addEventListener("change", updateCapability);
    motionMedia.addEventListener("change", updateCapability);

    return () => {
      observer.disconnect();
      desktopMedia.removeEventListener("change", updateCapability);
      motionMedia.removeEventListener("change", updateCapability);
    };
  }, []);

  if (isHome) {
    return <div className="relative z-10 min-h-screen w-full">{children}</div>;
  }

  return (
    <>
      {/* Fixed background layer - does not block clicks */}
      <div
        className="fixed inset-0 z-0 pointer-events-none bg-background"
        aria-hidden="true"
      >
        {/* Static subtle gradient fallback (used on mobile and reduced motion) */}
        <div
          className="absolute inset-0"
          style={{
            background: isDark
              ? "radial-gradient(ellipse 80% 55% at 70% 15%, rgba(255, 255, 255, 0.045), transparent 65%), radial-gradient(ellipse 60% 45% at 15% 85%, rgba(163, 163, 163, 0.035), transparent 65%)"
              : "radial-gradient(ellipse 80% 55% at 70% 15%, rgba(16, 185, 129, 0.10), transparent 65%), radial-gradient(ellipse 60% 45% at 15% 85%, rgba(148, 163, 184, 0.18), transparent 65%)",
          }}
        />

        {allowFluid && (
          <div className="absolute inset-0 opacity-65 dark:opacity-55">
            <LiquidEther
              colors={isDark ? DARK_COLORS : LIGHT_COLORS}
              mouseForce={8}
              cursorSize={90}
              isViscous={false}
              viscous={20}
              iterationsViscous={16}
              iterationsPoisson={16}
              resolution={0.4}
              isBounce={false}
              autoDemo={true}
              autoSpeed={0.3}
              autoIntensity={1.6}
              takeoverDuration={0.25}
              autoResumeDelay={3000}
              autoRampDuration={0.6}
              inputTarget="document"
            />
          </div>
        )}
      </div>

      {/* Content layer */}
      <div className="relative z-10 min-h-screen w-full">{children}</div>
    </>
  );
}
