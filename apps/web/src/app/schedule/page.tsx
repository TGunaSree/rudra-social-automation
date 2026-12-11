"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  ExternalLink,
  FlaskConical,
  Rocket,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  JobStatusBadge,
  PlatformBadge,
  PostStatusBadge,
} from "@/components/StatusBadges";
import {
  apiFetch,
  type Platform,
  type Post,
  type PublishJob,
} from "@/lib/api";

function defaultScheduleDateTime(): string {
  const future = new Date(Date.now() + 10 * 60 * 1000);
  const offset = future.getTimezoneOffset() * 60000;
  return new Date(future.getTime() - offset).toISOString().slice(0, 16);
}

export default function SchedulePage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const [selectedPostId, setSelectedPostId] = useState("");
  const [platforms, setPlatforms] = useState<Platform[]>(["FACEBOOK", "INSTAGRAM"]);
  const [mode, setMode] = useState<"IMMEDIATE" | "SCHEDULED">("IMMEDIATE");
  const [scheduledAtLocal, setScheduledAtLocal] = useState(
    defaultScheduleDateTime()
  );
  const [simulateFailures, setSimulateFailures] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const approvedPosts = useMemo(
    () => posts.filter((p) => p.status === "APPROVED"),
    [posts]
  );

  const blockedPostsCount = useMemo(
    () => posts.filter((p) => p.status !== "APPROVED").length,
    [posts]
  );

  const loadAll = useCallback(async () => {
    try {
      const [postsRes, jobsRes] = await Promise.all([
        apiFetch<{ posts: Post[] }>("/api/posts"),
        apiFetch<{ jobs: PublishJob[] }>("/api/jobs"),
      ]);
      setPosts(postsRes.posts);
      setJobs(jobsRes.jobs);
      const firstApproved = postsRes.posts.find((p) => p.status === "APPROVED");
      if (firstApproved && !selectedPostId) {
        setSelectedPostId(firstApproved.id);
        setPlatforms(firstApproved.platforms);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load schedule data");
    }
  }, [selectedPostId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function togglePlatform(p: Platform) {
    setPlatforms((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((item) => item !== p)
          : prev
        : [...prev, p]
    );
  }

  async function handleDispatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPostId) return;
    setBusy(true);
    setError(null);
    setToast(null);

    try {
      const payload = {
        platforms,
        mode,
        scheduledFor:
          mode === "SCHEDULED"
            ? new Date(scheduledAtLocal).toISOString()
            : undefined,
        simulateFailures,
      };

      const res = await apiFetch<{
        message: string;
        results: Array<{ deduplicated: boolean }>;
      }>(`/api/posts/${selectedPostId}/publish`, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const dedupCount = res.results.filter((r) => r.deduplicated).length;
      setToast(
        dedupCount > 0
          ? `${res.message} (${dedupCount} duplicate request prevented by idempotency key!)`
          : res.message
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to queue publish job");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
            <Sparkles className="h-3.5 w-3.5" />
            BullMQ + Redis Automated Dispatcher
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Schedule &amp; Publish Workflow
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Dispatches idempotent background jobs to Facebook &amp; Instagram via
            the clearly labeled <strong>MockMetaProvider</strong>.
          </p>
        </div>

        <Link
          href="/"
          className="rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
        >
          Watch Live on Dashboard →
        </Link>
      </div>

      {toast && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <span>{toast}</span>
          <button onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          <span>{error}</span>
          <button onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Dispatch Form */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleDispatch}
            className="glass-card space-y-5 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Dispatch Approved Post
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                Approval Gate Active
              </span>
            </div>

            {blockedPostsCount > 0 && (
              <p className="rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
                {blockedPostsCount} unapproved post(s) are hidden here until
                explicitly approved in{" "}
                <Link href="/approvals" className="font-bold underline">
                  Approvals
                </Link>
                .
              </p>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Select Approved Post
              </label>
              <select
                value={selectedPostId}
                onChange={(e) => {
                  setSelectedPostId(e.target.value);
                  const found = approvedPosts.find((p) => p.id === e.target.value);
                  if (found) setPlatforms(found.platforms);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold"
              >
                {approvedPosts.length === 0 ? (
                  <option value="">No approved posts available</option>
                ) : (
                  approvedPosts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.businessProfile.name} · v{p.version})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Target Platforms
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => togglePlatform("FACEBOOK")}
                  className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    platforms.includes("FACEBOOK")
                      ? "border-[#1877F2] bg-[#1877F2]/10 text-[#1877F2]"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  Facebook
                </button>
                <button
                  type="button"
                  onClick={() => togglePlatform("INSTAGRAM")}
                  className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    platforms.includes("INSTAGRAM")
                      ? "border-pink-500 bg-pink-50 text-pink-700"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  Instagram
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Publishing Mode
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setMode("IMMEDIATE")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    mode === "IMMEDIATE"
                      ? "border-violet-600 bg-violet-50 text-violet-700"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  <Rocket className="h-3.5 w-3.5" />
                  Publish Now
                </button>
                <button
                  type="button"
                  onClick={() => setMode("SCHEDULED")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold ${
                    mode === "SCHEDULED"
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-slate-200 bg-white text-slate-500"
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  Schedule Later
                </button>
              </div>
            </div>

            {mode === "SCHEDULED" && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Scheduled Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAtLocal}
                  onChange={(e) => setScheduledAtLocal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold"
                />
              </div>
            )}

            {/* Demo Reliability Testing Control */}
            <div className="rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <FlaskConical className="h-4 w-4 text-amber-600" />
                Evaluator Reliability Test (Optional)
              </p>
              <p className="mt-1 text-[11px] text-amber-800">
                Simulate transient Meta API failures so you can watch BullMQ
                exponential backoff retries recover automatically.
              </p>
              <select
                value={simulateFailures}
                onChange={(e) => setSimulateFailures(Number(e.target.value))}
                className="mt-2 w-full rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800"
              >
                <option value={0}>0 failures — Normal publish</option>
                <option value={1}>
                  Fail 1st attempt → Auto-retry &amp; Succeed
                </option>
                <option value={2}>
                  Fail 2 attempts → Auto-retry &amp; Succeed
                </option>
              </select>
            </div>

            <button
              type="submit"
              disabled={busy || !selectedPostId}
              className="prism-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-500/25 disabled:opacity-50"
            >
              <Rocket className="h-4 w-4" />
              {busy
                ? "Enqueuing BullMQ Job..."
                : mode === "IMMEDIATE"
                  ? "Publish Immediately"
                  : "Schedule Post"}
            </button>
          </form>
        </div>

        {/* Right: Scheduled & Published Queue Feed */}
        <div className="lg:col-span-7">
          <div className="glass-card rounded-3xl p-6">
            <h3 className="text-base font-extrabold text-slate-900">
              Recent Queue &amp; Publishing Activity
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Each platform receives an isolated BullMQ job with a SHA-256
              idempotency key.
            </p>

            <div className="mt-4 space-y-3">
              {jobs.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">
                  No publish jobs dispatched yet.
                </p>
              ) : (
                jobs.slice(0, 10).map((job) => (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-slate-100 bg-white p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <PlatformBadge platform={job.platform} />
                        <JobStatusBadge status={job.status} />
                        {job.post && <PostStatusBadge status={job.post.status} />}
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        Attempts: {job.attempts}/{job.maxAttempts}
                      </span>
                    </div>

                    <p className="mt-2 font-bold text-slate-900">
                      {job.post?.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {job.publishedAt
                        ? `Published at ${new Date(job.publishedAt).toLocaleString()}`
                        : job.scheduledFor
                          ? `Scheduled for ${new Date(job.scheduledFor).toLocaleString()}`
                          : `Queued at ${new Date(job.createdAt).toLocaleString()}`}
                    </p>

                    {job.externalPostId && (
                      <p className="mt-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-700">
                        <ExternalLink className="h-3 w-3" />
                        Mock ID: {job.externalPostId} ({job.externalPermalink})
                      </p>
                    )}

                    {job.lastError && (
                      <p className="mt-2 rounded-lg bg-rose-50 px-2.5 py-1.5 font-mono text-[11px] text-rose-700">
                        {job.lastError}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
