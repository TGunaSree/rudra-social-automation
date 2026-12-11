"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  History,
  Send,
  X,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  PlatformBadge,
  PostStatusBadge,
  ValidationBadge,
} from "@/components/StatusBadges";
import { apiFetch, type Post, type PostStatus } from "@/lib/api";

const STATUS_TABS: Array<{ key: "ALL" | PostStatus; label: string }> = [
  { key: "ALL", label: "All Posts" },
  { key: "PENDING_APPROVAL", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "DRAFT", label: "Drafts" },
  { key: "REJECTED", label: "Rejected" },
];

export default function ApprovalsPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState<"ALL" | PostStatus>("ALL");
  const [expandedHistory, setExpandedHistory] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reject Modal
  const [rejectingPost, setRejectingPost] = useState<Post | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Edit Modal
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  const [editCta, setEditCta] = useState("");
  const [editHashtags, setEditHashtags] = useState("");

  const loadPosts = useCallback(async () => {
    try {
      const res = await apiFetch<{ posts: Post[] }>(
        filter === "ALL" ? "/api/posts" : `/api/posts?status=${filter}`
      );
      setPosts(res.posts);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load posts");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  async function handleApprove(postId: string) {
    setError(null);
    try {
      await apiFetch(`/api/posts/${postId}/approve`, {
        method: "POST",
        body: JSON.stringify({ comment: "Approved via Review Queue" }),
      });
      setToast("Post approved and unlocked for publishing!");
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not approve post");
    }
  }

  async function handleSubmitForApproval(postId: string) {
    setError(null);
    try {
      await apiFetch(`/api/posts/${postId}/submit`, { method: "POST" });
      setToast("Post submitted for approval.");
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit post");
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectingPost) return;
    setError(null);
    try {
      await apiFetch(`/api/posts/${rejectingPost.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ comment: rejectReason }),
      });
      setToast("Post rejected and feedback logged in history.");
      setRejectingPost(null);
      setRejectReason("");
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reject post");
    }
  }

  function openEdit(post: Post) {
    setEditingPost(post);
    setEditTitle(post.title);
    setEditCaption(post.caption);
    setEditCta(post.cta);
    setEditHashtags(post.hashtags.join(" "));
  }

  async function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPost) return;
    setError(null);
    try {
      const hashtags = editHashtags
        .split(/[\s,]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => (t.startsWith("#") ? t : `#${t}`));

      await apiFetch(`/api/posts/${editingPost.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editTitle,
          caption: editCaption,
          cta: editCta,
          hashtags,
        }),
      });
      setToast(
        editingPost.status === "APPROVED"
          ? "Post edited — version bumped and moved back to Draft for re-approval."
          : "Post updated!"
      );
      setEditingPost(null);
      await loadPosts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update post");
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">
            Strict Human-in-the-Loop Gate
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Approvals &amp; Audit History
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Publishing is strictly blocked until a post is explicitly approved.
            Editing an approved post automatically requires re-approval.
          </p>
        </div>

        <Link
          href="/schedule"
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-pink-500 px-5 py-2.5 text-sm font-extrabold text-white shadow-md shadow-pink-500/20"
        >
          <CalendarClock className="h-4 w-4" />
          Schedule Approved Posts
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

      {/* Filter Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`rounded-full px-4 py-2 text-xs font-bold transition ${
              filter === tab.key
                ? "prism-gradient text-white shadow-sm"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Posts List */}
      <div className="mt-6 space-y-5">
        {loading ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500">
            Loading posts...
          </div>
        ) : posts.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center text-sm text-slate-500">
            No posts in this view. Create one in{" "}
            <Link href="/studio" className="font-bold text-violet-600 underline">
              AI Content Studio
            </Link>
            .
          </div>
        ) : (
          posts.map((post) => {
            const historyOpen = Boolean(expandedHistory[post.id]);
            return (
              <div
                key={post.id}
                className="glass-card relative overflow-hidden rounded-3xl p-6"
              >
                <div
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: post.businessProfile.brandColor }}
                />

                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <PostStatusBadge status={post.status} />
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                        v{post.version}
                      </span>
                      {post.validationResult && (
                        <ValidationBadge
                          passed={post.validationResult.passed}
                          flaggedCount={post.validationResult.flaggedClaims?.length}
                        />
                      )}
                      {post.platforms.map((p) => (
                        <PlatformBadge key={p} platform={p} />
                      ))}
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {post.title}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {post.businessProfile.name} · Tone: {post.tone} · Audience:{" "}
                      {post.targetAudience}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openEdit(post)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {(post.status === "DRAFT" || post.status === "REJECTED") && (
                      <button
                        onClick={() => void handleSubmitForApproval(post.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                      >
                        <Send className="h-3.5 w-3.5" />
                        Submit for Approval
                      </button>
                    )}

                    {(post.status === "PENDING_APPROVAL" ||
                      post.status === "DRAFT") && (
                      <button
                        onClick={() => void handleApprove(post.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                    )}

                    {(post.status === "PENDING_APPROVAL" ||
                      post.status === "APPROVED") && (
                      <button
                        onClick={() => setRejectingPost(post)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>

                {/* Copy Content */}
                <div className="mt-4 rounded-2xl bg-slate-50/90 p-4">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                    {post.caption}
                  </p>
                  <p className="mt-2 text-xs font-bold text-violet-700">
                    CTA: {post.cta}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {post.hashtags.map((tag, i) => (
                      <span
                        key={`${tag}-${i}`}
                        className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-indigo-600 ring-1 ring-indigo-100"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Expandable Approval History */}
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedHistory((prev) => ({
                        ...prev,
                        [post.id]: !historyOpen,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700 hover:underline"
                  >
                    <History className="h-3.5 w-3.5" />
                    Approval &amp; Revision History ({post.approvalHistory?.length ?? 0})
                    {historyOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {historyOpen && post.approvalHistory && (
                    <div className="mt-3 space-y-2 border-l-2 border-indigo-200 pl-4">
                      {post.approvalHistory.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl bg-white p-3 text-xs ring-1 ring-slate-200/80"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-800">
                            <span>
                              {item.action} (v{item.postVersion}) ·{" "}
                              {item.fromStatus ?? "NEW"} → {item.toStatus}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500">
                              {new Date(item.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">
                            By {item.actor.name}
                            {item.comment ? ` — "${item.comment}"` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Reject Modal */}
      {rejectingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Reject &ldquo;{rejectingPost.title}&rdquo;
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Provide a clear reason so the author can revise and re-submit.
            </p>
            <form onSubmit={handleRejectSubmit} className="mt-4 space-y-4">
              <textarea
                required
                minLength={3}
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Discount code needs updating or tone is too formal"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-rose-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingPost(null)}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-extrabold text-slate-900">
              Edit Post (v{editingPost.version})
            </h3>
            {editingPost.status === "APPROVED" && (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                Editing an APPROVED post bumps its version and returns it to
                Draft so it must be re-approved before publishing.
              </div>
            )}
            <form onSubmit={handleEditSave} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Title
                </label>
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Caption
                </label>
                <textarea
                  required
                  rows={4}
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  CTA
                </label>
                <input
                  required
                  value={editCta}
                  onChange={(e) => setEditCta(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Hashtags (space separated)
                </label>
                <input
                  value={editHashtags}
                  onChange={(e) => setEditHashtags(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPost(null)}
                  className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="prism-gradient rounded-xl px-5 py-2 text-xs font-bold text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
