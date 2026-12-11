"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { apiFetch, saveSession, type User } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function fillDemoCredentials() {
    setMode("login");
    setEmail("demo@rudraomniverse.com");
    setPassword("DemoPass123!");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "login" ? { email, password } : { name, email, password };
      const res = await apiFetch<{ token: string; user: User }>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      saveSession(res.token, res.user);
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-indigo-500/15 ring-1 ring-slate-200 lg:grid-cols-2">
        {/* Vibrant Left Hero */}
        <div className="prism-gradient relative flex flex-col justify-between overflow-hidden p-8 text-white sm:p-10">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 -left-12 h-64 w-64 rounded-full bg-cyan-300/20 blur-2xl" />

          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              RUDRA Omniverse Technical Evaluation
            </div>
            <h1 className="mt-6 text-3xl font-extrabold leading-tight sm:text-4xl">
              PrismSocial AI
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-indigo-100">
              Generate scroll-stopping social media campaigns with LangGraph &amp;
              Google Gemini, validate business claims, approve with full audit
              trails, and automate reliable Facebook &amp; Instagram publishing.
            </p>
          </div>

          <div className="relative mt-8 space-y-3">
            {[
              {
                icon: ShieldCheck,
                title: "Fact-Grounded AI Claims",
                desc: "LangGraph cross-checks every offer against verified business facts.",
              },
              {
                icon: CheckCircle2,
                title: "Strict Human Approval Gate",
                desc: "No post can queue or publish without explicit approval.",
              },
              {
                icon: Zap,
                title: "BullMQ Retries & Idempotency",
                desc: "Redis-backed scheduling with exponential backoff and zero duplicates.",
              },
              {
                icon: Layers,
                title: "Live FB & IG Previews",
                desc: "Tailored creative previews + clearly labeled Mock Meta Provider.",
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="flex items-start gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-sm"
              >
                <feat.icon className="mt-0.5 h-5 w-5 shrink-0 text-amber-200" />
                <div>
                  <p className="text-xs font-bold">{feat.title}</p>
                  <p className="text-[11px] text-indigo-100/90">{feat.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="flex flex-col justify-center p-8 sm:p-10">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                {mode === "login" ? "Welcome back" : "Create workspace"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {mode === "login"
                  ? "Sign in to manage campaigns & publishing queues."
                  : "Register a new account to get started."}
              </p>
            </div>
          </div>

          {/* One-Click Demo Evaluator Banner */}
          <div className="mt-6 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-violet-50 to-pink-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                  <KeyRound className="h-3.5 w-3.5 text-violet-600" />
                  Evaluator Quick Access
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                  demo@rudraomniverse.com / DemoPass123!
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemoCredentials}
                className="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-indigo-700 shadow-sm ring-1 ring-indigo-200 transition hover:bg-indigo-600 hover:text-white"
              >
                Fill Demo Credentials
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ayush Yadav"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="demo@rudraomniverse.com"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-sm outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-500/10"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="prism-gradient flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/25 transition hover:opacity-95 disabled:opacity-60"
            >
              {loading
                ? "Signing in..."
                : mode === "login"
                  ? "Sign In to Platform"
                  : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500">
            {mode === "login" ? "Need a fresh account?" : "Already have an account?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
              className="font-bold text-violet-600 hover:underline"
            >
              {mode === "login" ? "Register here" : "Sign in instead"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
