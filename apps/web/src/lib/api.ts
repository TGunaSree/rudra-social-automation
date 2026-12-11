export type Platform = "FACEBOOK" | "INSTAGRAM";
export type PostStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
export type JobStatus =
  | "QUEUED"
  | "SCHEDULED"
  | "PROCESSING"
  | "PUBLISHED"
  | "FAILED";

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  industry: string;
  description: string;
  verifiedFacts: string[];
  brandColor: string;
  createdAt: string;
}

export interface FlaggedClaim {
  claimText: string;
  reason: string;
  suggestedFix: string;
}

export interface ClaimValidationResult {
  passed: boolean;
  summary: string;
  flaggedClaims: FlaggedClaim[];
  revisionCount: number;
}

export interface ApprovalHistoryItem {
  id: string;
  action: string;
  fromStatus: PostStatus | null;
  toStatus: PostStatus;
  postVersion: number;
  comment: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string };
}

export interface AttemptLog {
  attempt: number;
  timestamp: string;
  status: string;
  message: string;
}

export interface PublishJob {
  id: string;
  postId: string;
  platform: Platform;
  idempotencyKey: string;
  bullmqJobId: string | null;
  postVersion: number;
  status: JobStatus;
  attempts: number;
  maxAttempts: number;
  simulateFailuresRemaining: number;
  lastError: string | null;
  attemptLogs: AttemptLog[];
  externalPostId: string | null;
  externalPermalink: string | null;
  scheduledFor: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  post?: {
    id: string;
    title: string;
    caption: string;
    hashtags: string[];
    cta: string;
    status: PostStatus;
    version: number;
    businessProfile: {
      id: string;
      name: string;
      brandColor: string;
    };
  };
}

export interface Post {
  id: string;
  businessProfileId: string;
  title: string;
  topic: string;
  targetAudience: string;
  tone: string;
  caption: string;
  hashtags: string[];
  cta: string;
  platforms: Platform[];
  status: PostStatus;
  version: number;
  approvedVersion: number | null;
  validationResult: ClaimValidationResult | null;
  createdAt: string;
  updatedAt: string;
  businessProfile: {
    id: string;
    name: string;
    industry: string;
    brandColor: string;
  };
  publishJobs?: PublishJob[];
  approvalHistory?: ApprovalHistoryItem[];
}

export interface DashboardMetrics {
  totalPosts: number;
  draftPosts: number;
  pendingApprovalPosts: number;
  approvedPosts: number;
  scheduledPosts: number;
  publishedPosts: number;
  failedJobs: number;
  processingJobs: number;
  queuedJobs: number;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

const TOKEN_KEY = "prism_social_token";
const USER_KEY = "prism_social_user";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: User): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      clearSession();
      if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    throw new Error(data.error ?? `Request failed with status ${res.status}`);
  }

  return data;
}
