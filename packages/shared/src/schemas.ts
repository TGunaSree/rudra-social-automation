import { z } from "zod";

export const PlatformSchema = z.enum(["FACEBOOK", "INSTAGRAM"]);
export type PlatformType = z.infer<typeof PlatformSchema>;

export const PostStatusSchema = z.enum([
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
]);
export type PostStatusType = z.infer<typeof PostStatusSchema>;

export const JobStatusSchema = z.enum([
  "QUEUED",
  "SCHEDULED",
  "PROCESSING",
  "PUBLISHED",
  "FAILED",
]);
export type JobStatusType = z.infer<typeof JobStatusSchema>;

export const ApprovalActionSchema = z.enum([
  "CREATED",
  "EDITED",
  "REGENERATED",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
]);
export type ApprovalActionType = z.infer<typeof ApprovalActionSchema>;

export const FlaggedClaimSchema = z.object({
  claimText: z.string(),
  reason: z.string(),
  suggestedFix: z.string(),
});
export type FlaggedClaim = z.infer<typeof FlaggedClaimSchema>;

export const ClaimValidationResultSchema = z.object({
  passed: z.boolean(),
  summary: z.string(),
  flaggedClaims: z.array(FlaggedClaimSchema),
  revisionCount: z.number().int().nonnegative().default(0),
});
export type ClaimValidationResult = z.infer<typeof ClaimValidationResultSchema>;

export const GenerateContentRequestSchema = z.object({
  businessProfileId: z.string().min(1),
  topic: z.string().min(3, "Topic must be at least 3 characters"),
  targetAudience: z.string().min(2, "Target audience is required"),
  tone: z.string().min(2, "Preferred tone is required"),
  platforms: z
    .array(PlatformSchema)
    .min(1, "Select at least one target platform"),
  feedback: z.string().optional(),
  previousDraft: z
    .object({
      caption: z.string(),
      hashtags: z.array(z.string()),
      cta: z.string(),
    })
    .optional(),
});
export type GenerateContentRequest = z.infer<typeof GenerateContentRequestSchema>;

export const BusinessProfileInputSchema = z.object({
  name: z.string().min(2, "Business name is required"),
  industry: z.string().min(2, "Industry is required"),
  description: z.string().min(10, "Description must be at least 10 characters"),
  verifiedFacts: z.array(z.string().min(2)).default([]),
  brandColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default("#6366F1"),
});
export type BusinessProfileInput = z.infer<typeof BusinessProfileInputSchema>;

export const CreatePostSchema = z.object({
  businessProfileId: z.string().min(1),
  title: z.string().min(2, "Post title is required"),
  topic: z.string().min(2),
  targetAudience: z.string().min(2),
  tone: z.string().min(2),
  caption: z.string().min(5, "Caption is required"),
  hashtags: z.array(z.string()).default([]),
  cta: z.string().min(2, "CTA is required"),
  platforms: z.array(PlatformSchema).min(1),
  validationResult: ClaimValidationResultSchema.optional(),
});
export type CreatePostInput = z.infer<typeof CreatePostSchema>;

export const UpdatePostSchema = z.object({
  title: z.string().min(2).optional(),
  topic: z.string().min(2).optional(),
  targetAudience: z.string().min(2).optional(),
  tone: z.string().min(2).optional(),
  caption: z.string().min(5).optional(),
  hashtags: z.array(z.string()).optional(),
  cta: z.string().min(2).optional(),
  platforms: z.array(PlatformSchema).min(1).optional(),
  validationResult: ClaimValidationResultSchema.optional(),
  isRegenerated: z.boolean().optional(),
});
export type UpdatePostInput = z.infer<typeof UpdatePostSchema>;

export const ApprovalDecisionSchema = z.object({
  comment: z.string().max(500).optional(),
});

export const RejectDecisionSchema = z.object({
  comment: z.string().min(3, "Please provide a reason for rejection").max(500),
});

export const PublishPostSchema = z.object({
  platforms: z.array(PlatformSchema).min(1),
  mode: z.enum(["IMMEDIATE", "SCHEDULED"]),
  scheduledFor: z.string().datetime().optional(),
  simulateFailures: z.number().int().min(0).max(3).default(0),
});
export type PublishPostInput = z.infer<typeof PublishPostSchema>;

export const SOCIAL_PUBLISH_QUEUE = "social-publish";

export interface PublishJobPayload {
  publishJobId: string;
  postId: string;
  platform: PlatformType;
  postVersion: number;
  idempotencyKey: string;
}
