import type { PostStatusType } from "./schemas.js";

const VALID_TRANSITIONS: Record<PostStatusType, PostStatusType[]> = {
  DRAFT: ["PENDING_APPROVAL", "DRAFT"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "DRAFT"],
  APPROVED: ["DRAFT"],
  REJECTED: ["DRAFT", "PENDING_APPROVAL"],
};

export function canTransitionPostStatus(
  from: PostStatusType,
  to: PostStatusType
): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

/**
 * Editing an APPROVED or REJECTED post bumps its version and returns it to DRAFT
 * so unreviewed changes can never be published without explicit re-approval.
 */
export function resolveEditTransition(currentStatus: PostStatusType): {
  nextStatus: PostStatusType;
  clearApprovedVersion: boolean;
  bumpVersion: boolean;
} {
  if (currentStatus === "APPROVED" || currentStatus === "REJECTED") {
    return {
      nextStatus: "DRAFT",
      clearApprovedVersion: true,
      bumpVersion: true,
    };
  }
  return {
    nextStatus: currentStatus === "PENDING_APPROVAL" ? "DRAFT" : currentStatus,
    clearApprovedVersion: false,
    bumpVersion: true,
  };
}

export function isPostEligibleForPublish(post: {
  status: PostStatusType;
  version: number;
  approvedVersion: number | null;
}): { eligible: boolean; reason?: string } {
  if (post.status !== "APPROVED") {
    return {
      eligible: false,
      reason: `Post must be APPROVED before publishing (current status: ${post.status})`,
    };
  }
  if (post.approvedVersion === null || post.approvedVersion !== post.version) {
    return {
      eligible: false,
      reason: `Post version v${post.version} has not been explicitly approved (approved version: ${post.approvedVersion ?? "none"})`,
    };
  }
  return { eligible: true };
}
