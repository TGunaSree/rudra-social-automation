import { GoogleGenAI, Type } from "@google/genai";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type {
  ClaimValidationResult,
  FlaggedClaim,
  PlatformType,
} from "@rudra/shared";
import { env } from "../config/env.js";

export interface BusinessContext {
  name: string;
  industry: string;
  description: string;
  verifiedFacts: string[];
}

export interface ContentBrief {
  topic: string;
  targetAudience: string;
  tone: string;
  platforms: PlatformType[];
  feedback?: string;
  previousDraft?: GeneratedContentDraft;
}

export interface GeneratedContentDraft {
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
}

export interface LlmRunner {
  generateDraft(params: {
    business: BusinessContext;
    brief: ContentBrief;
  }): Promise<GeneratedContentDraft>;
  validateClaims(params: {
    business: BusinessContext;
    draft: GeneratedContentDraft;
  }): Promise<{ passed: boolean; summary: string; flaggedClaims: FlaggedClaim[] }>;
  refineDraft(params: {
    business: BusinessContext;
    brief: ContentBrief;
    draft: GeneratedContentDraft;
    flaggedClaims: FlaggedClaim[];
  }): Promise<GeneratedContentDraft>;
}

const ContentState = Annotation.Root({
  business: Annotation<BusinessContext>(),
  brief: Annotation<ContentBrief>(),
  draft: Annotation<GeneratedContentDraft>(),
  validation: Annotation<ClaimValidationResult>(),
  revisionCount: Annotation<number>(),
});

function getGeminiClient(): GoogleGenAI {
  if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY === "your-gemini-api-key-here") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add a valid Google Gemini API key to your environment."
    );
  }
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
}

const DRAFT_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Short post title (3-6 words)." },
    caption: { type: Type.STRING, description: "Engaging social media caption." },
    hashtags: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Relevant hashtags starting with #.",
    },
    cta: { type: Type.STRING, description: "Call-to-action line." },
  },
  required: ["title", "caption", "hashtags", "cta"],
};

function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("503") ||
    msg.includes("429") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("RESOURCE_EXHAUSTED") ||
    msg.includes("high demand")
  );
}

async function generateJsonWithRetry<T>(params: {
  ai: GoogleGenAI;
  primaryModel: string;
  prompt: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const candidates = Array.from(
    new Set([
      params.primaryModel,
      "gemini-3.5-flash-lite",
      "gemini-3.6-flash",
      "gemini-3.7-flash",
    ])
  );

  let lastError: unknown;
  for (const model of candidates) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await params.ai.models.generateContent({
          model,
          contents: params.prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: params.schema,
          },
        });
        return JSON.parse(response.text ?? "{}") as T;
      } catch (err) {
        lastError = err;
        if (!isTransientGeminiError(err)) {
          const msg = err instanceof Error ? err.message : String(err);
          // 404 model not found -> try next fallback model immediately
          if (msg.includes("404") || msg.includes("NOT_FOUND")) {
            break;
          }
          throw err;
        }
        await new Promise((r) => setTimeout(r, attempt * 700));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini API temporarily unavailable");
}

export function createGeminiRunner(modelName = env.GEMINI_MODEL): LlmRunner {
  return {
    async generateDraft({ business, brief }) {
      const ai = getGeminiClient();
      const factsList =
        business.verifiedFacts.length > 0
          ? business.verifiedFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")
          : "None provided — do not invent discounts, percentages, certifications, guarantees, or numeric claims.";

      const previousBlock = brief.previousDraft
        ? `\nPrevious Draft to improve:\nCaption: ${brief.previousDraft.caption}\nHashtags: ${brief.previousDraft.hashtags.join(" ")}\nCTA: ${brief.previousDraft.cta}`
        : "";

      const feedbackBlock = brief.feedback
        ? `\nUser Refinement Request: ${brief.feedback}`
        : "";

      const prompt = `You are an expert social media strategist creating content for ${brief.platforms.join(" and ")}.

Business Name: ${business.name}
Industry: ${business.industry}
Business Description: ${business.description}

VERIFIED BUSINESS FACTS (ONLY source of truth for numbers, offers, guarantees, locations, and product specs):
${factsList}

Campaign Brief:
- Topic: ${brief.topic}
- Target Audience: ${brief.targetAudience}
- Preferred Tone: ${brief.tone}
- Platforms: ${brief.platforms.join(", ")}${previousBlock}${feedbackBlock}

Rules:
1. Write a compelling, scroll-stopping social media caption tailored to the target audience and tone.
2. NEVER invent unsupported business claims (no fake discounts, percentages, "100% guaranteed", awards, clinical claims, or unverified specs outside the Verified Business Facts).
3. Include 4 to 7 relevant hashtags (each starting with #).
4. Include a clear, action-oriented CTA aligned with the verified facts.
5. Provide a concise 3-6 word internal title for this post.`;

      const parsed = await generateJsonWithRetry<GeneratedContentDraft>({
        ai,
        primaryModel: modelName,
        prompt,
        schema: DRAFT_JSON_SCHEMA,
      });

      return {
        title: parsed.title?.trim() || `${business.name} Campaign`,
        caption: parsed.caption?.trim() || "",
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`))
          : [],
        cta: parsed.cta?.trim() || "",
      };
    },

    async validateClaims({ business, draft }) {
      const ai = getGeminiClient();
      const factsList =
        business.verifiedFacts.length > 0
          ? business.verifiedFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")
          : "None provided.";

      const prompt = `You are a strict Marketing Compliance & Fact-Checking Auditor.
Compare the drafted social media post against the Verified Business Facts and Business Description.

Business Name: ${business.name}
Business Description: ${business.description}
Verified Business Facts:
${factsList}

Draft to Audit:
Caption: ${draft.caption}
CTA: ${draft.cta}

Task:
Identify ANY unsupported, exaggerated, or fabricated business claim in the Caption or CTA—especially:
- Discounts, prices, or free offers not in Verified Business Facts
- Guarantees ("100% guaranteed", "money-back", "instant results") not explicitly stated
- Certifications, awards, "#1" rankings, statistics, or timelines not in Verified Business Facts
- Product capabilities or locations not grounded in the description or facts

General lifestyle phrasing or welcoming language is fine. Only flag concrete factual/promotional claims that lack grounding.
If everything factual is supported (or there are no ungrounded claims), set passed = true and flaggedClaims = [].`;

      const parsed = await generateJsonWithRetry<{
        passed: boolean;
        summary: string;
        flaggedClaims: FlaggedClaim[];
      }>({
        ai,
        primaryModel: modelName,
        prompt,
        schema: {
          type: Type.OBJECT,
          properties: {
            passed: { type: Type.BOOLEAN },
            summary: { type: Type.STRING },
            flaggedClaims: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  claimText: { type: Type.STRING },
                  reason: { type: Type.STRING },
                  suggestedFix: { type: Type.STRING },
                },
                required: ["claimText", "reason", "suggestedFix"],
              },
            },
          },
          required: ["passed", "summary", "flaggedClaims"],
        },
      });

      const flaggedClaims = Array.isArray(parsed.flaggedClaims)
        ? parsed.flaggedClaims
        : [];

      return {
        passed: Boolean(parsed.passed) && flaggedClaims.length === 0,
        summary:
          parsed.summary?.trim() ||
          (flaggedClaims.length === 0
            ? "All claims are grounded in verified business facts."
            : `${flaggedClaims.length} unsupported claim(s) detected.`),
        flaggedClaims,
      };
    },

    async refineDraft({ business, brief, draft, flaggedClaims }) {
      const ai = getGeminiClient();
      const factsList =
        business.verifiedFacts.length > 0
          ? business.verifiedFacts.map((f, i) => `${i + 1}. ${f}`).join("\n")
          : "None provided.";

      const prompt = `Rewrite this social media post to eliminate all unsupported business claims while keeping the tone (${brief.tone}) and topic (${brief.topic}) engaging.

Business: ${business.name}
Verified Business Facts:
${factsList}

Current Draft:
Title: ${draft.title}
Caption: ${draft.caption}
Hashtags: ${draft.hashtags.join(" ")}
CTA: ${draft.cta}

Flagged Unsupported Claims to Fix:
${flaggedClaims
  .map(
    (c, idx) =>
      `${idx + 1}. Claim: "${c.claimText}" | Issue: ${c.reason} | Fix guidance: ${c.suggestedFix}`
  )
  .join("\n")}

Return the corrected JSON post using ONLY verified facts and safe, honest phrasing.`;

      const parsed = await generateJsonWithRetry<GeneratedContentDraft>({
        ai,
        primaryModel: modelName,
        prompt,
        schema: DRAFT_JSON_SCHEMA,
      });

      return {
        title: parsed.title?.trim() || draft.title,
        caption: parsed.caption?.trim() || draft.caption,
        hashtags: Array.isArray(parsed.hashtags)
          ? parsed.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`))
          : draft.hashtags,
        cta: parsed.cta?.trim() || draft.cta,
      };
    },
  };
}

export function buildContentGraph(runner: LlmRunner = createGeminiRunner()) {
  const workflow = new StateGraph(ContentState)
    .addNode("generate_content", async (state) => {
      const draft = await runner.generateDraft({
        business: state.business,
        brief: state.brief,
      });
      return { draft, revisionCount: 0 };
    })
    .addNode("validate_claims", async (state) => {
      const result = await runner.validateClaims({
        business: state.business,
        draft: state.draft,
      });
      return {
        validation: {
          ...result,
          revisionCount: state.revisionCount,
        },
      };
    })
    .addNode("auto_refine", async (state) => {
      const refined = await runner.refineDraft({
        business: state.business,
        brief: state.brief,
        draft: state.draft,
        flaggedClaims: state.validation.flaggedClaims,
      });
      return {
        draft: refined,
        revisionCount: state.revisionCount + 1,
      };
    })
    .addEdge(START, "generate_content")
    .addEdge("generate_content", "validate_claims")
    .addConditionalEdges("validate_claims", (state) => {
      if (!state.validation.passed && state.revisionCount < 2) {
        return "auto_refine";
      }
      return END;
    })
    .addEdge("auto_refine", "validate_claims");

  return workflow.compile();
}

export async function runContentGenerationGraph(params: {
  business: BusinessContext;
  brief: ContentBrief;
  runner?: LlmRunner;
}): Promise<{
  draft: GeneratedContentDraft;
  validation: ClaimValidationResult;
}> {
  const graph = buildContentGraph(params.runner);
  const result = await graph.invoke({
    business: params.business,
    brief: params.brief,
    draft: { title: "", caption: "", hashtags: [], cta: "" },
    validation: {
      passed: true,
      summary: "",
      flaggedClaims: [],
      revisionCount: 0,
    },
    revisionCount: 0,
  });

  return {
    draft: result.draft,
    validation: result.validation,
  };
}

export async function validateExistingDraft(params: {
  business: BusinessContext;
  draft: GeneratedContentDraft;
  runner?: LlmRunner;
}): Promise<ClaimValidationResult> {
  const runner = params.runner ?? createGeminiRunner();
  const result = await runner.validateClaims({
    business: params.business,
    draft: params.draft,
  });
  return {
    ...result,
    revisionCount: 0,
  };
}
