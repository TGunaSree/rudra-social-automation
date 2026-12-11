"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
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
  type DashboardMetrics,
  type JobStatus,
  type PublishJob,
} from "@/lib/api";

const JOB_FILTERS: Array<{ key: "ALL" | JobStatus; label: string }> = [
  { key: "ALL", label: "All Jobs" },
  { key: "QUEUED", label: "Queued" },
  { key: "SCHEDULED", label: "Scheduled" },
  { key: "PROCESSING", label: "Processing" },
  { key: "PUBLISHED", label: "Published" },
  { key: "FAILED", label: "Failed" },
];

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [jobs, setJobs] = useState<PublishJob[]>([]);
  const [filter, setFilter] = useState<"ALL" | JobStatus>("ALL");
  const [selectedJob, setSelectedJob] = useState<PublishJob | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [metricsRes, jobsRes] = await Promise.all([
        apiFetch<{ metrics: DashboardMetrics }>("/api/dashboard/metrics"),
        apiFetch<{ jobs: PublishJob[] }>(
          filter === "ALL" ? "/api/jobs" : `/api/jobs?status=${filter}`
        ),
      ]);
      setMetrics(metricsRes.metrics);
      setJobs(jobsRes.jobs);
      setSelectedJob((prev) =>
        prev ? jobsRes.jobs.find((j) => j.id === prev.id) ?? prev : null
      );
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadData();
    }, 3000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadData]);

  async function handleRetry(jobId: string) {
    setActionBusy(jobId);
    try {
      await apiFetch(`/api/jobs/${jobId}/retry`, { method: "POST" });
      setToast("Job re-queued in BullMQ for immediate retry!");
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to retry job");
    } finally {
      setActionBusy(null);
    }
  }

  async function handleCancel(jobId: string) {
    setActionBusy(jobId);
    try {
      await apiFetch(`/api/jobs/${jobId}`, { method: "DELETE" });
      setToast("Scheduled job cancelled.");
      setSelectedJob(null);
      await loadData();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to cancel job");
    } finally {
      setActionBusy(null);
    }
  }

  return (
    <AppShell>
      {/* Colorful Hero Header */}
      <div className="prism-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-indigo-500/20 sm:p-8">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/15 blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-100">
              Automation Command Center
            </p>
            <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
              Content &amp; Publishing Dashboard
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-indigo-100/90">
              Track AI-generated posts, human approvals, scheduled BullMQ queues,
              and live retry recovery across Facebook &amp; Instagram.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-indigo-700 shadow-lg transition hover:scale-[1.02]"
            >
              <Sparkles className="h-4 w-4 text-fuchsia-600" />
              Generate AI Post
            </Link>
            <Link
              href="/approvals"
              className="inline-flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-3 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25"
            >
              Review Approvals
            </Link>
          </div>
        </div>
      </div>

      {toast && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <span>{toast}</span>
          <button onClick={() => setToast(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4 Colorful KPI Cards */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="glass-card relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-indigo-500 to-violet-500" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Total Posts
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {metrics?.totalPosts ?? "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {metrics?.pendingApprovalPosts ?? 0} awaiting approval
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30">
              <FileText className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="glass-card relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-sky-400 to-cyan-500" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Scheduled Posts
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {metrics?.scheduledPosts ?? "—"}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {metrics?.queuedJobs ?? 0} queued · {metrics?.processingJobs ?? 0} active
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-500 text-white shadow-md shadow-sky-500/30">
              <CalendarClock className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="glass-card relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-emerald-400 to-teal-500" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Published Posts
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {metrics?.publishedPosts ?? "—"}
              </p>
              <p className="mt-1 text-xs text-emerald-600 font-medium">
                Verified idempotent delivery
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </div>
        </div>

        <div className="glass-card relative overflow-hidden rounded-2xl p-5">
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-rose-500 to-pink-500" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Failed Jobs
              </p>
              <p className="mt-2 text-3xl font-extrabold text-slate-900">
                {metrics?.failedJobs ?? "—"}
              </p>
              <p className="mt-1 text-xs text-rose-600 font-medium">
                One-click BullMQ manual retry
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-md shadow-rose-500/30">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar + Jobs Table */}
      <div className="glass-card mt-6 overflow-hidden rounded-3xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {JOB_FILTERS.map((tab) => {
              const active = filter === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "prism-gradient text-white shadow-sm"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="h-4 w-4 rounded accent-violet-600"
              />
              Live Auto-Refresh (3s)
            </label>
            <button
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Post &amp; Brand</th>
                <th className="px-4 py-3.5">Platform</th>
                <th className="px-4 py-3.5">Approval</th>
                <th className="px-4 py-3.5">Job Status</th>
                <th className="px-4 py-3.5">Attempts</th>
                <th className="px-4 py-3.5">Schedule / Published</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    Loading publishing jobs...
                  </td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    No jobs match this filter. Approve a post and schedule it in{" "}
                    <Link href="/schedule" className="font-bold text-violet-600 underline">
                      Schedule &amp; Publish
                    </Link>
                    .
                  </td>
                </tr>
              ) : (
                jobs.map((job) => (
                  <tr
                    key={job.id}
                    className="transition hover:bg-indigo-50/40"
                  >
                    <td className="px-6 py-4">
                      <p className="font-bold text-slate-900">
                        {job.post?.title ?? "Untitled Post"}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{
                            backgroundColor:
                              job.post?.businessProfile.brandColor ?? "#6366F1",
                          }}
                        />
                        {job.post?.businessProfile.name} · v{job.postVersion}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <PlatformBadge platform={job.platform} />
                    </td>
                    <td className="px-4 py-4">
                      {job.post && <PostStatusBadge status={job.post.status} />}
                    </td>
                    <td className="px-4 py-4">
                      <JobStatusBadge status={job.status} />
                    </td>
                    <td className="px-4 py-4 font-mono text-xs font-semibold text-slate-700">
                      {job.attempts} / {job.maxAttempts}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-600">
                      {job.publishedAt
                        ? `Published ${new Date(job.publishedAt).toLocaleString()}`
                        : job.scheduledFor
                          ? `Scheduled ${new Date(job.scheduledFor).toLocaleString()}`
                          : `Created ${new Date(job.createdAt).toLocaleString()}`}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {job.status === "FAILED" && (
                          <button
                            onClick={() => void handleRetry(job.id)}
                            disabled={actionBusy === job.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retry
                          </button>
                        )}
                        <button
                          onClick={() => setSelectedJob(job)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Job Details Slide-Over Drawer */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <PlatformBadge platform={selectedJob.platform} />
                  <JobStatusBadge status={selectedJob.status} />
                </div>
                <h3 className="mt-2 text-lg font-extrabold text-slate-900">
                  {selectedJob.post?.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedJob.post?.businessProfile.name} · Post v{selectedJob.postVersion}
                </p>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="rounded-2xl bg-slate-50 p-4 text-xs">
                <p className="font-bold uppercase tracking-wide text-slate-500">
                  Reliability &amp; Idempotency Metadata
                </p>
                <dl className="mt-2.5 space-y-2">
                  <div>
                    <dt className="text-slate-500">Idempotency Key (SHA-256)</dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px] font-semibold text-slate-800">
                      {selectedJob.idempotencyKey}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">BullMQ Job ID</dt>
                    <dd className="mt-0.5 break-all font-mono text-[11px] text-slate-700">
                      {selectedJob.bullmqJobId ?? "—"}
                    </dd>
                  </div>
                  {selectedJob.externalPostId && (
                    <div>
                      <dt className="text-slate-500">Mock External Post ID</dt>
                      <dd className="mt-0.5 flex items-center gap-2 font-mono text-[11px] font-bold text-emerald-700">
                        {selectedJob.externalPostId}
                        {selectedJob.externalPermalink && (
                          <span className="inline-flex items-center gap-1 text-indigo-600">
                            <ExternalLink className="h-3 w-3" />
                            {selectedJob.externalPermalink}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {selectedJob.lastError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                  <p className="font-bold">Last Error</p>
                  <p className="mt-1 font-mono">{selectedJob.lastError}</p>
                </div>
              )}

              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Execution &amp; Retry Timeline
                </p>
                <div className="mt-3 space-y-2.5">
                  {(Array.isArray(selectedJob.attemptLogs)
                    ? selectedJob.attemptLogs
                    : []
                  ).map((entry, idx) => (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 text-xs ${
                        entry.status === "SUCCESS"
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                          : entry.status === "FAILED"
                            ? "border-rose-200 bg-rose-50/70 text-rose-900"
                            : "border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>
                          Attempt #{entry.attempt} · {entry.status}
                        </span>
                        <span className="font-mono text-[10px] opacity-75">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="mt-1">{entry.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-auto flex gap-3 border-t border-slate-100 pt-4">
              {selectedJob.status === "FAILED" && (
                <button
                  onClick={() => void handleRetry(selectedJob.id)}
                  disabled={actionBusy === selectedJob.id}
                  className="prism-gradient flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retry Failed Job
                </button>
              )}
              {(selectedJob.status === "SCHEDULED" ||
                selectedJob.status === "QUEUED") && (
                <button
                  onClick={() => void handleCancel(selectedJob.id)}
                  disabled={actionBusy === selectedJob.id}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                >
                  <Trash2 className="h-4 w-4" />
                  Cancel Job
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
