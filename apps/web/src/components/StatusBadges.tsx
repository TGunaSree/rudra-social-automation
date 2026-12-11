"use client";

import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileEdit,
  Loader2,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { JobStatus, Platform, PostStatus } from "@/lib/api";

export function PostStatusBadge({ status }: { status: PostStatus }) {
  const styles: Record<
    PostStatus,
    { label: string; cls: string; Icon: typeof Clock }
  > = {
    DRAFT: {
      label: "Draft",
      cls: "bg-slate-100 text-slate-700 border-slate-200",
      Icon: FileEdit,
    },
    PENDING_APPROVAL: {
      label: "Pending Approval",
      cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
      Icon: Clock,
    },
    APPROVED: {
      label: "Approved",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Icon: CheckCircle2,
    },
    REJECTED: {
      label: "Rejected",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
      Icon: XCircle,
    },
  };

  const { label, cls, Icon } = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<
    JobStatus,
    { label: string; cls: string; Icon: typeof Clock; spin?: boolean }
  > = {
    QUEUED: {
      label: "Queued",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
      Icon: Clock,
    },
    SCHEDULED: {
      label: "Scheduled",
      cls: "bg-sky-50 text-sky-700 border-sky-200",
      Icon: CalendarClock,
    },
    PROCESSING: {
      label: "Processing",
      cls: "bg-violet-50 text-violet-700 border-violet-200",
      Icon: Loader2,
      spin: true,
    },
    PUBLISHED: {
      label: "Published",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Icon: Sparkles,
    },
    FAILED: {
      label: "Failed",
      cls: "bg-rose-50 text-rose-700 border-rose-200",
      Icon: AlertCircle,
    },
  };

  const { label, cls, Icon, spin } = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {status === "PROCESSING" && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-500 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-violet-600" />
        </span>
      )}
      <Icon className={`h-3.5 w-3.5 ${spin ? "animate-spin" : ""}`} />
      {label}
    </span>
  );
}

export function PlatformBadge({ platform }: { platform: Platform }) {
  if (platform === "FACEBOOK") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1877F2]/10 px-2.5 py-0.5 text-xs font-semibold text-[#1877F2] ring-1 ring-[#1877F2]/25">
        <span className="h-2 w-2 rounded-full bg-[#1877F2]" />
        Facebook
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500/15 via-pink-500/15 to-purple-600/15 px-2.5 py-0.5 text-xs font-semibold text-pink-700 ring-1 ring-pink-300/60">
      <span className="h-2 w-2 rounded-full ig-gradient" />
      Instagram
    </span>
  );
}

export function ValidationBadge({
  passed,
  flaggedCount,
}: {
  passed?: boolean;
  flaggedCount?: number;
}) {
  if (passed === undefined) return null;
  if (passed) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 ring-1 ring-teal-200">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Claims Verified
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-300">
      <ShieldAlert className="h-3.5 w-3.5" />
      {flaggedCount ?? 1} Claim Warning{(flaggedCount ?? 1) > 1 ? "s" : ""}
    </span>
  );
}
