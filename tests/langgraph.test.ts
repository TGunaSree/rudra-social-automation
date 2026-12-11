import { describe, expect, it, vi } from "vitest";
import {
  runContentGenerationGraph,
  type BusinessContext,
  type ContentBrief,
  type LlmRunner,
} from "../apps/api/src/ai/contentGraph.js";

const sampleBusiness: BusinessContext = {
  name: "Lumina Brew",
  industry: "Coffee Roastery",
  description: "Single-origin Arabica coffee roasted in Bengaluru.",
  verifiedFacts: ["15% off first subscription with code LUMINA15"],
};

const sampleBrief: ContentBrief = {
  topic: "Weekend coffee subscription",
  targetAudience: "Coffee lovers",
  tone: "Warm",
  platforms: ["FACEBOOK", "INSTAGRAM"],
};

describe("LangGraph Content & Claim Validation Workflow", () => {
  it("completes in 1 pass when claims are grounded", async () => {
    const runner: LlmRunner = {
      generateDraft: vi.fn().mockResolvedValue({
        title: "Fresh Coffee Drop",
        caption: "Enjoy single-origin Arabica with 15% off via LUMINA15.",
        hashtags: ["#LuminaBrew"],
        cta: "Use code LUMINA15 today!",
      }),
      validateClaims: vi.fn().mockResolvedValue({
        passed: true,
        summary: "All claims verified.",
        flaggedClaims: [],
      }),
      refineDraft: vi.fn(),
    };

    const result = await runContentGenerationGraph({
      business: sampleBusiness,
      brief: sampleBrief,
      runner,
    });

    expect(result.validation.passed).toBe(true);
    expect(result.validation.revisionCount).toBe(0);
    expect(runner.refineDraft).not.toHaveBeenCalled();
  });

  it("auto-refines unsupported claims and re-validates via conditional edge", async () => {
    const validateMock = vi
      .fn()
      .mockResolvedValueOnce({
        passed: false,
        summary: "Unsupported 80% discount claim.",
        flaggedClaims: [
          {
            claimText: "80% off everything",
            reason: "Not in verified business facts",
            suggestedFix: "Mention 15% off first subscription with LUMINA15",
          },
        ],
      })
      .mockResolvedValueOnce({
        passed: true,
        summary: "Claims grounded after refinement.",
        flaggedClaims: [],
      });

    const runner: LlmRunner = {
      generateDraft: vi.fn().mockResolvedValue({
        title: "Mega Sale",
        caption: "Get 80% off everything today!",
        hashtags: ["#LuminaBrew"],
        cta: "Shop now!",
      }),
      validateClaims: validateMock,
      refineDraft: vi.fn().mockResolvedValue({
        title: "Subscription Offer",
        caption: "Get 15% off your first subscription with code LUMINA15.",
        hashtags: ["#LuminaBrew"],
        cta: "Use LUMINA15!",
      }),
    };

    const result = await runContentGenerationGraph({
      business: sampleBusiness,
      brief: sampleBrief,
      runner,
    });

    expect(runner.refineDraft).toHaveBeenCalledTimes(1);
    expect(result.validation.passed).toBe(true);
    expect(result.validation.revisionCount).toBe(1);
    expect(result.draft.caption).toContain("LUMINA15");
  });

  it("caps auto-refinement loops at 2 iterations", async () => {
    const runner: LlmRunner = {
      generateDraft: vi.fn().mockResolvedValue({
        title: "Bad Draft",
        caption: "100% guaranteed cure!",
        hashtags: ["#Coffee"],
        cta: "Buy now!",
      }),
      validateClaims: vi.fn().mockResolvedValue({
        passed: false,
        summary: "Still ungrounded",
        flaggedClaims: [
          {
            claimText: "100% guaranteed cure",
            reason: "Unsupported claim",
            suggestedFix: "Remove guarantee",
          },
        ],
      }),
      refineDraft: vi.fn().mockResolvedValue({
        title: "Still Bad",
        caption: "100% guaranteed!",
        hashtags: ["#Coffee"],
        cta: "Buy now!",
      }),
    };

    const result = await runContentGenerationGraph({
      business: sampleBusiness,
      brief: sampleBrief,
      runner,
    });

    expect(runner.refineDraft).toHaveBeenCalledTimes(2);
    expect(result.validation.passed).toBe(false);
    expect(result.validation.revisionCount).toBe(2);
  });
});
