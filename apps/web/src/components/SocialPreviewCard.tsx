"use client";

import {
  Bookmark,
  Globe,
  Heart,
  MessageCircle,
  Send,
  Share2,
  ThumbsUp,
} from "lucide-react";
import type { Platform } from "@/lib/api";

interface SocialPreviewCardProps {
  platform: Platform;
  businessName: string;
  brandColor?: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
}

export function SocialPreviewCard({
  platform,
  businessName,
  brandColor = "#6366F1",
  title,
  caption,
  hashtags,
  cta,
}: SocialPreviewCardProps) {
  const initials = businessName
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  if (platform === "FACEBOOK") {
    return (
      <div className="overflow-hidden rounded-2xl border border-blue-200/80 bg-white shadow-md shadow-blue-500/10">
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#1877F2]/10 to-sky-50 px-4 py-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1877F2]">
            Facebook Page Preview
          </span>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
            Mock Feed Card
          </span>
        </div>

        <div className="p-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
              style={{ backgroundColor: brandColor }}
            >
              {initials || "PB"}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                {businessName || "Your Brand Page"}
              </p>
              <p className="flex items-center gap-1 text-xs text-slate-500">
                Just now · <Globe className="h-3 w-3" /> Public
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-800">
            <p className="whitespace-pre-line">
              {caption || "Your AI-generated Facebook caption will appear here..."}
            </p>
            {hashtags.length > 0 && (
              <p className="flex flex-wrap gap-1.5 text-xs font-semibold text-[#1877F2]">
                {hashtags.map((tag, i) => (
                  <span key={`${tag}-${i}`}>{tag}</span>
                ))}
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-600">
                {title || "Campaign Spotlight"}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {cta || "Learn more today!"}
              </p>
            </div>
            <span className="rounded-lg bg-[#1877F2] px-3 py-1.5 text-xs font-bold text-white shadow-sm">
              Learn More
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5">
              <ThumbsUp className="h-3.5 w-3.5 text-[#1877F2]" /> Like
            </span>
            <span className="flex items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5" /> Comment
            </span>
            <span className="flex items-center gap-1.5">
              <Share2 className="h-3.5 w-3.5" /> Share
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-pink-200/80 bg-white shadow-md shadow-pink-500/10">
      <div className="flex items-center justify-between border-b border-pink-100 bg-gradient-to-r from-amber-50 via-pink-50 to-purple-50 px-4 py-2.5">
        <span className="bg-gradient-to-r from-amber-600 via-pink-600 to-purple-600 bg-clip-text text-xs font-bold uppercase tracking-wider text-transparent">
          Instagram Feed Preview
        </span>
        <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-semibold text-pink-700">
          Mock IG Card
        </span>
      </div>

      <div className="p-4">
        <div className="flex items-center gap-3">
          <div className="ig-gradient rounded-full p-[2px]">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-xs font-bold text-white"
              style={{ backgroundColor: brandColor }}
            >
              {initials || "IG"}
            </div>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">
              {(businessName || "brand").toLowerCase().replace(/\s+/g, "_")}
            </p>
            <p className="text-[11px] text-slate-500">Sponsored · Creative Post</p>
          </div>
        </div>

        <div className="ig-gradient relative mt-3 flex min-h-[128px] flex-col justify-between overflow-hidden rounded-xl p-4 text-white shadow-inner">
          <span className="w-fit rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-sm">
            {businessName || "Brand Spotlight"}
          </span>
          <div>
            <p className="text-base font-extrabold leading-snug">
              {title || "Your Campaign Visual"}
            </p>
            <p className="mt-1 text-xs font-medium text-white/90">
              {cta || "Tap the link in bio to explore"}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-slate-700">
          <div className="flex items-center gap-3">
            <Heart className="h-4 w-4 text-rose-500" />
            <MessageCircle className="h-4 w-4" />
            <Send className="h-4 w-4" />
          </div>
          <Bookmark className="h-4 w-4" />
        </div>

        <div className="mt-2.5 space-y-1.5 text-sm text-slate-800">
          <p className="whitespace-pre-line">
            <span className="mr-1.5 font-bold">
              {(businessName || "brand").toLowerCase().replace(/\s+/g, "_")}
            </span>
            {caption || "Your AI-generated Instagram caption will appear here..."}
          </p>
          <p className="text-xs font-semibold text-pink-600">
            {cta}
          </p>
          {hashtags.length > 0 && (
            <p className="flex flex-wrap gap-1.5 text-xs font-medium text-indigo-600">
              {hashtags.map((tag, i) => (
                <span key={`${tag}-${i}`}>{tag}</span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
