"use client";

import { useState, useMemo, useEffect } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import toast from "react-hot-toast";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { loginSchema, signupSchema } from "@/lib/validations/auth";
import PasswordStrengthIndicator from "@/components/PasswordStrengthIndicator";
import StaggeredMenu from "@/components/StaggeredMenu";
import ScriptForgeMark from "@/components/ScriptForgeMark";

const FEATURES = [
  {
    title: "Story intelligence",
    desc: "Characters, timelines and plot threads",
  },
  {
    title: "Continuity protection",
    desc: "Inconsistencies caught early",
  },
  {
    title: "Creative support",
    desc: "Suggestions that match your style",
  },
];

// Crisp top-left halftone corner dots matching the hero and login mockup
function HalftoneCorner() {
  const dots = useMemo(() => {
    const items = [];
    const cols = 18;
    const rows = 11;
    const gap = 22;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = c / (cols - 1);
        const dy = r / (rows - 1);
        const dist = Math.hypot(dx * 1.05, dy * 1.15);
        const strength = Math.max(0, 1 - dist);
        if (strength < 0.08) continue;
        const radius = (strength * 5.6).toFixed(2);
        items.push({
          key: `${r}-${c}`,
          cx: 12 + c * gap,
          cy: 12 + r * gap,
          r: radius,
        });
      }
    }
    return items;
  }, []);

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 420 260"
      className="pointer-events-none absolute left-0 top-0 h-auto w-[min(420px,52vw)] select-none"
    >
      {dots.map((d) => (
        <circle
          key={d.key}
          cx={d.cx}
          cy={d.cy}
          r={d.r}
          className="fill-[#0b0c10] dark:fill-[#2e2e2e]"
        />
      ))}
    </svg>
  );
}

const SANS_STYLE = {
  fontFamily: '"Times New Roman", Times, serif',
};

export default function LoginPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [menuBtnColor, setMenuBtnColor] = useState("#0b0c10");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const updateColor = () => {
      const dark = document.documentElement.classList.contains("dark");
      setMenuBtnColor(dark ? "#f5f5f4" : "#0b0c10");
    };
    updateColor();
    const observer = new MutationObserver(updateColor);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
  });

  const validateForm = () => {
    setFieldErrors({});

    try {
      if (isLogin) {
        loginSchema.parse({
          email: formData.email,
          password: formData.password,
        });
      } else {
        signupSchema.parse({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
        });
      }
      return true;
    } catch (error) {
      if (error.errors) {
        const errors = {};
        error.errors.forEach((err) => {
          errors[err.path[0]] = err.message;
        });
        setFieldErrors(errors);
        toast.error(error.errors[0].message);
      }
      return false;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    const toastId = toast.loading(
      isLogin ? "Signing in..." : "Creating account..."
    );

    try {
      const result = await signIn("credentials", {
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        name: formData.name?.trim(),
        mode: isLogin ? "signin" : "signup",
        redirect: false,
      });

      if (result?.error) {
        toast.error(result.error, { id: toastId });
        setIsLoading(false);
        return;
      }

      if (result?.ok) {
        toast.success(
          isLogin ? "Welcome back!" : "Account created successfully!",
          { id: toastId }
        );

        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 500);
      }
    } catch (err) {
      console.error("Auth error:", err);
      toast.error("An unexpected error occurred. Please try again.", {
        id: toastId,
      });
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setIsLoading(true);
    const toastId = toast.loading("Redirecting to Google...");

    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch (err) {
      console.error("Google auth error:", err);
      toast.error("Failed to sign in with Google. Please try again.", {
        id: toastId,
      });
      setIsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const switchMode = () => {
    setIsLogin((prev) => !prev);
    setFieldErrors({});
    setFormData({ email: "", password: "", confirmPassword: "", name: "" });
  };

  const inputClass = (hasError) =>
    `w-full rounded-none border-0 border-b bg-transparent px-0 py-2.5 text-[15px] text-[#0b0c10] placeholder:text-[#6b7280] focus:outline-none transition-colors disabled:opacity-50 dark:text-[#f5f5f4] dark:placeholder:text-[#8a8a8a] ${
      hasError
        ? "border-[#dc2626] focus:border-[#dc2626] dark:border-[#ef4444] dark:focus:border-[#ef4444]"
        : "border-[#d1d5db] focus:border-[#0b0c10] dark:border-[#2e2e2e] dark:focus:border-[#f5f5f4]"
    }`;

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden bg-white text-[#0b0c10] dark:bg-transparent dark:text-[#f5f5f4]">
      {/* Halftone corner dots strictly on the login page */}
      <HalftoneCorner />

      {/* Top-right menu (with aligned SCRIPTFORGE wordmark) */}
      <div className="pointer-events-none fixed left-0 right-0 top-0 z-40">
        <div className="pointer-events-auto">
          <StaggeredMenu
            position="right"
            isFixed={true}
            logoUrl="/scriptforge-logo.svg"
            brandRight={
              <Link
                href="/"
                className="hidden items-center gap-2 text-base font-bold uppercase leading-none tracking-[0.12em] text-[#0b0c10] no-underline sm:inline-flex dark:text-[#f5f5f4]"
              >
                <ScriptForgeMark className="h-4 w-4 shrink-0" />
                <span>SCRIPTFORGE</span>
              </Link>
            }
            accentColor="#f5f5f4"
            colors={["#0a0a0a", "#141414", "#222222"]}
            menuButtonColor={menuBtnColor}
            openMenuButtonColor="#f5f5f4"
            items={[
              { label: "Home", link: "/", ariaLabel: "Go to Home" },
              {
                label: "Dashboard",
                link: "/dashboard",
                ariaLabel: "View Dashboard",
              },
              {
                label: "Workflows",
                link: "/workflows",
                ariaLabel: "Script Workflows",
              },
              {
                label: "Login",
                link: "/login",
                ariaLabel: "Login to your account",
              },
            ]}
          />
        </div>
      </div>

      {/* Main split layout */}
      <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-[1160px] grid-cols-1 items-center gap-16 px-6 pb-16 pt-32 md:grid-cols-2 md:gap-24 md:px-12 md:pt-28">
        {/* Left column — Editorial branding + hairline feature list */}
        <section className="space-y-8">
          <div className="space-y-4">
            <h1 className="m-0 text-[clamp(48px,6.2vw,84px)] font-normal leading-[0.98] tracking-[-0.025em] text-[#0b0c10] dark:text-[#f5f5f4]">
              Welcome to
              <br />
              ScriptForge.
            </h1>
            <p
              style={SANS_STYLE}
              className="m-0 text-[16px] leading-[1.5] text-[#4b5563] dark:text-[#b3b3b3]"
            >
              Catch plot holes before readers do.
            </p>
          </div>

          <div className="max-w-[460px] divide-y divide-[#e5e7eb] border-t border-[#e5e7eb] dark:divide-[#242424] dark:border-[#242424]">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="py-5">
                <h2 className="m-0 text-[24px] font-normal leading-[1.2] text-[#0b0c10] dark:text-[#f5f5f4]">
                  {feature.title}
                </h2>
                <p
                  style={SANS_STYLE}
                  className="m-0 mt-1 text-[14px] leading-[1.45] text-[#6b7280] dark:text-[#a3a3a3]"
                >
                  {feature.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Right column — Frameless editorial Sign in / Sign up form */}
        <section className="w-full max-w-[440px] md:justify-self-end">
          <h2 className="m-0 mb-8 text-[clamp(36px,4vw,48px)] font-normal leading-[1.08] tracking-[-0.02em] text-[#0b0c10] dark:text-[#f5f5f4]">
            {isLogin ? "Sign in" : "Create account"}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-6">
            {!isLogin && (
              <div>
                <label
                  htmlFor="name"
                  style={SANS_STYLE}
                  className="block text-[13px] font-medium text-[#111827] dark:text-[#e5e5e5]"
                >
                  Full name
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={handleChange}
                  disabled={isLoading}
                  required={!isLogin}
                  style={SANS_STYLE}
                  className={inputClass(Boolean(fieldErrors.name))}
                />
                {fieldErrors.name && (
                  <p
                    style={SANS_STYLE}
                    className="m-0 mt-1.5 text-[12px] text-[#dc2626]"
                  >
                    {fieldErrors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                style={SANS_STYLE}
                className="block text-[13px] font-medium text-[#111827] dark:text-[#e5e5e5]"
              >
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="john@yourcompany.com"
                value={formData.email}
                onChange={handleChange}
                disabled={isLoading}
                required
                style={SANS_STYLE}
                className={inputClass(Boolean(fieldErrors.email))}
              />
              {fieldErrors.email && (
                <p
                  style={SANS_STYLE}
                  className="m-0 mt-1.5 text-[12px] text-[#dc2626]"
                >
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                style={SANS_STYLE}
                className="block text-[13px] font-medium text-[#111827] dark:text-[#e5e5e5]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleChange}
                  disabled={isLoading}
                  required
                  style={SANS_STYLE}
                  className={`${inputClass(Boolean(fieldErrors.password))} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isLoading}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-0 top-1/2 -translate-y-1/2 p-1 text-[#6b7280] transition-colors hover:text-[#0b0c10] dark:text-[#9ca3af] dark:hover:text-[#f5f5f4]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password && (
                <p
                  style={SANS_STYLE}
                  className="m-0 mt-1.5 text-[12px] text-[#dc2626]"
                >
                  {fieldErrors.password}
                </p>
              )}
              {!isLogin && formData.password && (
                <div className="mt-2">
                  <PasswordStrengthIndicator password={formData.password} />
                </div>
              )}
            </div>

            {!isLogin && (
              <div>
                <label
                  htmlFor="confirmPassword"
                  style={SANS_STYLE}
                  className="block text-[13px] font-medium text-[#111827] dark:text-[#e5e5e5]"
                >
                  Confirm password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  disabled={isLoading}
                  required={!isLogin}
                  style={SANS_STYLE}
                  className={inputClass(Boolean(fieldErrors.confirmPassword))}
                />
                {fieldErrors.confirmPassword && (
                  <p
                    style={SANS_STYLE}
                    className="m-0 mt-1.5 text-[12px] text-[#dc2626]"
                  >
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-3 pt-2">
              <button
                type="submit"
                disabled={isLoading}
                style={SANS_STYLE}
                className="flex h-12 w-full items-center justify-center rounded-[6px] bg-[#0b0c10] text-[15px] font-medium text-white transition-colors hover:bg-[#1f222a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c10] focus-visible:ring-offset-2 disabled:opacity-60 dark:bg-[#f5f5f4] dark:text-[#0a0a0a] dark:hover:bg-[#e5e5e4] dark:focus-visible:ring-[#f5f5f4] dark:focus-visible:ring-offset-[#0a0a0a]"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Please wait...
                  </>
                ) : isLogin ? (
                  "Sign in"
                ) : (
                  "Create account"
                )}
              </button>

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={isLoading}
                style={SANS_STYLE}
                className="flex h-12 w-full items-center justify-center rounded-[6px] border border-[#d1d5db] bg-white text-[15px] font-medium text-[#0b0c10] transition-colors hover:bg-[#f9fafb] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b0c10] focus-visible:ring-offset-2 disabled:opacity-60 dark:border-[#333333] dark:bg-transparent dark:text-[#f5f5f4] dark:hover:bg-[#171717] dark:focus-visible:ring-[#f5f5f4] dark:focus-visible:ring-offset-[#0a0a0a]"
              >
                Continue with Google
              </button>
            </div>

            <p
              style={SANS_STYLE}
              className="m-0 pt-2 text-[14px] text-[#4b5563] dark:text-[#a3a3a3]"
            >
              {isLogin
                ? "Don't have an account? "
                : "Already have an account? "}
              <button
                type="button"
                onClick={switchMode}
                disabled={isLoading}
                style={SANS_STYLE}
                className="border-0 bg-transparent p-0 text-[14px] font-medium text-[#2563eb] underline underline-offset-2 transition-colors hover:text-[#1d4ed8] dark:text-[#60a5fa] dark:hover:text-[#93c5fd]"
              >
                {isLogin ? "Sign up" : "Sign in"}
              </button>
            </p>
          </form>
        </section>
      </div>
    </main>
  );
}
