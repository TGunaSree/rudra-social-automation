"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Hash,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SocialPreviewCard } from "@/components/SocialPreviewCard";
import { ValidationBadge } from "@/components/StatusBadges";
import {
  apiFetch,
  type BusinessProfile,
  type ClaimValidationResult,
  type Platform,
} from "@/lib/api";

const TONE_PRESETS = [
  "Warm, energetic & artisanal",
  "Bold, motivating & direct",
  "Playful & witty",
  "Luxury & editorial",
  "Professional & trustworthy",
];

const BRAND_COLORS = [
  "#6366F1",
  "#EC4899",
  "#10B981",
  "#F59E0B",
  "#0EA5E9",
  "#8B5CF6",
];

export default function StudioPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<BusinessProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [topic, setTopic] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [tone, setTone] = useState(TONE_PRESETS[0]);
  const [platforms, setPlatforms] = useState<Platform[]>(["FACEBOOK", "INSTAGRAM"]);
  const [feedback, setFeedback] = useState("");

  // Generated / editable draft state
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [cta, setCta] = useState("");
  const [validation, setValidation] = useState<ClaimValidationResult | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<Platform>("INSTAGRAM");

  // UI state
  const [generating, setGenerating] = useState(false);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Business profile modal
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [bpName, setBpName] = useState("");
  const [bpIndustry, setBpIndustry] = useState("");
  const [bpDescription, setBpDescription] = useState("");
  const [bpFactsText, setBpFactsText] = useState("");
  const [bpColor, setBpColor] = useState(BRAND_COLORS[0]);
  const [bpSaving, setBpSaving] = useState(false);

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) ?? null,
    [profiles, selectedProfileId]
  );

  const loadProfiles = useCallback(async () => {
    const res = await apiFetch<{ profiles: BusinessProfile[] }>(
      "/api/business-profiles"
    );
    setProfiles(res.profiles);
    if (res.profiles.length > 0 && !selectedProfileId) {
      setSelectedProfileId(res.profiles[0].id);
    }
  }, [selectedProfileId]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  function togglePlatform(p: Platform) {
    setPlatforms((prev) =>
      prev.includes(p)
        ? prev.length > 1
          ? prev.filter((item) => item !== p)
          : prev
        : [...prev, p]
    );
  }

  async function handleGenerate(isRegenerate = false) {
    if (!selectedProfileId) {
      setError("Please create or select a business profile first.");
      return;
    }
    setGenerating(true);
    setError(null);
    setBanner(null);

    try {
      const res = await apiFetch<{
        draft: {
          title: string;
          caption: string;
          hashtags: string[];
          cta: string;
        };
        validation: ClaimValidationResult;
      }>("/api/ai/generate", {
        method: "POST",
        body: JSON.stringify({
          businessProfileId: selectedProfileId,
          topic,
          targetAudience,
          tone,
          platforms,
          feedback: isRegenerate && feedback.trim() ? feedback.trim() : undefined,
          previousDraft:
            isRegenerate && caption
              ? { caption, hashtags, cta }
              : undefined,
        }),
      });

      setTitle(res.draft.title);
      setCaption(res.draft.caption);
      setHashtags(res.draft.hashtags);
      setCta(res.draft.cta);
      setValidation(res.validation);
      setBanner(
        res.validation.revisionCount > 0
          ? `LangGraph generated & auto-refined ${res.validation.revisionCount} time(s) to ground all claims.`
          : "AI content generated and verified against business facts!"
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function handleManualValidate() {
    if (!selectedProfileId || !caption.trim()) return;
    setValidating(true);
    setError(null);
    try {
      const res = await apiFetch<{ validation: ClaimValidationResult }>(
        "/api/ai/validate",
        {
          method: "POST",
          body: JSON.stringify({
            businessProfileId: selectedProfileId,
            title: title || "Draft Post",
            caption,
            hashtags,
            cta,
          }),
        }
      );
      setValidation(res.validation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Validation failed");
    } finally {
      setValidating(false);
    }
  }

  async function handleAutoFixClaims() {
    if (!selectedProfileId || !validation?.flaggedClaims.length) return;
    setValidating(true);
    setError(null);
    try {
      const res = await apiFetch<{
        draft: {
          title: string;
          caption: string;
          hashtags: string[];
          cta: string;
        };
        validation: ClaimValidationResult;
      }>("/api/ai/fix-claims", {
        method: "POST",
        body: JSON.stringify({
          businessProfileId: selectedProfileId,
          title: title || "Draft Post",
          caption,
          hashtags,
          cta,
          topic: topic || "Brand announcement",
          targetAudience: targetAudience || "Customers",
          tone,
          platforms,
          flaggedClaims: validation.flaggedClaims,
        }),
      });
      setTitle(res.draft.title);
      setCaption(res.draft.caption);
      setHashtags(res.draft.hashtags);
      setCta(res.draft.cta);
      setValidation(res.validation);
      setBanner("Unsupported claims automatically grounded using verified facts!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auto-fix failed");
    } finally {
      setValidating(false);
    }
  }

  function addHashtag() {
    const clean = newTag.trim().replace(/^#+/, "");
    if (!clean) return;
    const formatted = `#${clean}`;
    if (!hashtags.includes(formatted)) {
      setHashtags([...hashtags, formatted]);
    }
    setNewTag("");
  }

  async function handleSavePost(submitForApproval: boolean) {
    if (!selectedProfileId || !caption.trim() || !cta.trim()) {
      setError("Generate or enter a caption and CTA before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await apiFetch<{ post: { id: string } }>("/api/posts", {
        method: "POST",
        body: JSON.stringify({
          businessProfileId: selectedProfileId,
          title: title.trim() || `${selectedProfile?.name ?? "Brand"} Post`,
          topic: topic.trim() || "Social Campaign",
          targetAudience: targetAudience.trim() || "General Audience",
          tone,
          caption,
          hashtags,
          cta,
          platforms,
          validationResult: validation ?? undefined,
        }),
      });

      if (submitForApproval) {
        await apiFetch(`/api/posts/${created.post.id}/submit`, {
          method: "POST",
        });
        router.push("/approvals");
        return;
      }

      setBanner("Saved to Drafts! You can review or edit it in Approvals & History.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save post");
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    setBpSaving(true);
    try {
      const verifiedFacts = bpFactsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiFetch<{ profile: BusinessProfile }>(
        "/api/business-profiles",
        {
          method: "POST",
          body: JSON.stringify({
            name: bpName,
            industry: bpIndustry,
            description: bpDescription,
            verifiedFacts,
            brandColor: bpColor,
          }),
        }
      );
      setProfiles((prev) => [res.profile, ...prev]);
      setSelectedProfileId(res.profile.id);
      setProfileModalOpen(false);
      setBpName("");
      setBpIndustry("");
      setBpDescription("");
      setBpFactsText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save business profile");
    } finally {
      setBpSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">
            <Sparkles className="h-3.5 w-3.5" />
            LangGraph.js + Google Gemini Studio
          </span>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            AI Content &amp; Claim Guardrail Studio
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setProfileModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm ring-1 ring-indigo-200 transition hover:bg-indigo-50"
        >
          <Plus className="h-4 w-4" />
          New Business Profile
        </button>
      </div>

      {error && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          <span>{error}</span>
          <button onClick={() => setError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {banner && (
        <div className="mt-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <span>{banner}</span>
          <button onClick={() => setBanner(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-12">
        {/* Left: Campaign Brief & Business Facts */}
        <div className="space-y-6 xl:col-span-5">
          <div className="glass-card rounded-3xl p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Building2 className="h-5 w-5 text-indigo-600" />
              1. Business &amp; Grounding Context
            </h3>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Select Business Profile
                </label>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.industry})
                    </option>
                  ))}
                </select>
              </div>

              {selectedProfile && (
                <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-violet-50/60 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-indigo-800">
                    Verified Business Facts (AI Claim Whitelist)
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {selectedProfile.description}
                  </p>
                  <ul className="mt-2.5 space-y-1.5">
                    {selectedProfile.verifiedFacts.map((fact, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs font-medium text-slate-700"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Content Topic
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Weekend cold brew tasting flight & subscription offer"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Target Audience
                </label>
                <input
                  type="text"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g. Urban coffee enthusiasts & remote creators"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Preferred Tone
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {TONE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTone(preset)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        tone === preset
                          ? "bg-violet-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Target Platforms
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => togglePlatform("FACEBOOK")}
                    className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                      platforms.includes("FACEBOOK")
                        ? "border-[#1877F2] bg-[#1877F2]/10 text-[#1877F2]"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    Facebook Page
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePlatform("INSTAGRAM")}
                    className={`rounded-xl border px-4 py-2.5 text-xs font-bold transition ${
                      platforms.includes("INSTAGRAM")
                        ? "border-pink-500 bg-gradient-to-r from-amber-50 via-pink-50 to-purple-50 text-pink-700"
                        : "border-slate-200 bg-white text-slate-500"
                    }`}
                  >
                    Instagram Business
                  </button>
                </div>
              </div>

              {caption && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                    Regeneration Guidance (Optional)
                  </label>
                  <input
                    type="text"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="e.g. Make it punchier and highlight Friday roast"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-violet-500"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={generating || !topic.trim() || !targetAudience.trim()}
                  onClick={() => void handleGenerate(false)}
                  className="prism-gradient flex flex-1 items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-violet-500/25 transition hover:opacity-95 disabled:opacity-50"
                >
                  <Wand2 className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
                  {generating ? "Running LangGraph..." : "Generate Content"}
                </button>
                {caption && (
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerate(true)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-indigo-50 px-4 py-3.5 text-sm font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100 disabled:opacity-50"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Regenerate
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Editable Draft, Claim Validation & Live Preview */}
        <div className="space-y-6 xl:col-span-7">
          <div className="glass-card rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-slate-900">
                2. Edit Copy &amp; Verify Business Claims
              </h3>
              <div className="flex items-center gap-2">
                {validation && (
                  <ValidationBadge
                    passed={validation.passed}
                    flaggedCount={validation.flaggedClaims.length}
                  />
                )}
                <button
                  type="button"
                  disabled={validating || !caption.trim()}
                  onClick={() => void handleManualValidate()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  {validating ? "Checking..." : "Verify Claims"}
                </button>
              </div>
            </div>

            {validation && !validation.passed && (
              <div className="mt-4 rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-rose-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                    Unsupported Business Claim Detected
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleAutoFixClaims()}
                    disabled={validating}
                    className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    Auto-Fix with Gemini
                  </button>
                </div>
                <ul className="mt-2.5 space-y-2 text-xs text-amber-950">
                  {validation.flaggedClaims.map((claim, i) => (
                    <li
                      key={i}
                      className="rounded-xl bg-white/80 p-2.5 ring-1 ring-amber-200"
                    >
                      <p className="font-bold text-rose-700">
                        &ldquo;{claim.claimText}&rdquo;
                      </p>
                      <p className="mt-0.5 text-slate-700">{claim.reason}</p>
                      <p className="mt-0.5 font-medium text-emerald-700">
                        Suggestion: {claim.suggestedFix}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short internal title (auto-filled by Gemini)"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Caption (Tip: try typing an unverified &ldquo;80% off guaranteed&rdquo; and click Verify Claims!)
                </label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Generated social media caption appears here..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Call to Action (CTA)
                </label>
                <input
                  type="text"
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  placeholder="e.g. Claim 15% off with LUMINA15 today!"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Hashtags
                </label>
                <div className="flex flex-wrap gap-2">
                  {hashtags.map((tag, i) => (
                    <span
                      key={`${tag}-${i}`}
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setHashtags(hashtags.filter((_, idx) => idx !== i))
                        }
                        className="text-indigo-400 hover:text-rose-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center gap-1">
                    <div className="relative">
                      <Hash className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addHashtag();
                          }
                        }}
                        placeholder="Add tag"
                        className="w-28 rounded-full border border-slate-200 py-1 pl-7 pr-3 text-xs outline-none focus:border-violet-500"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addHashtag}
                      className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={saving || !caption.trim()}
                  onClick={() => void handleSavePost(false)}
                  className="rounded-2xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-800 hover:bg-slate-200 disabled:opacity-50"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving || !caption.trim()}
                  onClick={() => void handleSavePost(true)}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/25 hover:opacity-95 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Save &amp; Submit for Approval
                </button>
              </div>
            </div>
          </div>

          {/* Live Social Preview */}
          <div className="glass-card rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                3. Live Platform Preview
              </h3>
              <div className="flex rounded-full bg-slate-100 p-1">
                {(["INSTAGRAM", "FACEBOOK"] as Platform[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPreviewPlatform(p)}
                    className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                      previewPlatform === p
                        ? p === "INSTAGRAM"
                          ? "ig-gradient text-white shadow-sm"
                          : "bg-[#1877F2] text-white shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    {p === "INSTAGRAM" ? "Instagram" : "Facebook"}
                  </button>
                ))}
              </div>
            </div>

            <SocialPreviewCard
              platform={previewPlatform}
              businessName={selectedProfile?.name ?? "Your Brand"}
              brandColor={selectedProfile?.brandColor}
              title={title}
              caption={caption}
              hashtags={hashtags}
              cta={cta}
            />
          </div>
        </div>
      </div>

      {/* Add Business Profile Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-slate-900">
                Create Business Profile
              </h3>
              <button onClick={() => setProfileModalOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <form onSubmit={handleCreateProfile} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Business Name
                  </label>
                  <input
                    required
                    value={bpName}
                    onChange={(e) => setBpName(e.target.value)}
                    placeholder="Nova Skincare"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">
                    Industry
                  </label>
                  <input
                    required
                    value={bpIndustry}
                    onChange={(e) => setBpIndustry(e.target.value)}
                    placeholder="Clean Beauty"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Description
                </label>
                <textarea
                  required
                  rows={2}
                  value={bpDescription}
                  onChange={(e) => setBpDescription(e.target.value)}
                  placeholder="Dermatologist-tested botanical skincare made in India..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Verified Facts (one per line — AI can only claim these)
                </label>
                <textarea
                  rows={4}
                  value={bpFactsText}
                  onChange={(e) => setBpFactsText(e.target.value)}
                  placeholder={"Cruelty-free & vegan formulas\n10% off first order with NOVA10\nFree shipping over Rs 999"}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-600">
                  Brand Accent Color
                </label>
                <div className="flex gap-2">
                  {BRAND_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setBpColor(color)}
                      className={`h-8 w-8 rounded-full transition ${
                        bpColor === color ? "ring-4 ring-slate-900/20 scale-110" : ""
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={bpSaving}
                className="prism-gradient w-full rounded-xl py-2.5 text-sm font-bold text-white"
              >
                {bpSaving ? "Saving..." : "Save Business Profile"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
