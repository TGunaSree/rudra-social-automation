# AI-Powered Social Media Content & Publishing Automation Platform

> **Technical Evaluation Project — RUDRA Omniverse Pvt. Limited**  
> **Architecture & System Design Specification (Option A: Unified TypeScript + Google Gemini)**

---

## 1. Executive Summary

This platform enables businesses to generate platform-tailored social media content (Facebook & Instagram) using **LangGraph.js** and **Google Gemini**, automatically validate copy against verified business facts to prevent unsupported claims, enforce a strict human-in-the-loop **Approval Workflow**, and reliably schedule or immediately publish posts via **Redis + BullMQ** background workers backed by **PostgreSQL**.

### Requirement Traceability Matrix

| Assignment Requirement | Planned Implementation |
|---|---|
| Business details, topic, audience, tone inputs | `BusinessProfile` entity (with **Verified Business Facts**) + AI Studio brief form |
| AI captions, hashtags, and CTAs | LangGraph.js `generate_content` node using Google Gemini (`gemini-3-flash-preview` / `gemini-3.8-flash`) with structured JSON output |
| Edit and regenerate content | Inline studio editor + contextual regeneration (`regenerate_with_feedback`) |
| Prevent unsupported business claims | LangGraph.js `validate_claims` node checking numbers, guarantees, offers, and capabilities against `verifiedFacts` + auto-refinement loop |
| Approve, Reject, Edit & Approval History | Enforced state machine (`DRAFT → PENDING_APPROVAL → APPROVED / REJECTED`) + immutable `ApprovalLog` audit table |
| Strict approval gate before publishing | API & BullMQ Worker guard verifying `status === APPROVED` and matching `approvedVersion` |
| Facebook & Instagram support | Platform-specific copy tailoring, live FB/IG post previews, and per-platform `PublishJob` targets |
| Immediate & scheduled publishing | BullMQ delayed jobs (`delay: 0` or `scheduledAt - now`) |
| Background jobs, retries, idempotency | Redis + BullMQ exponential backoff retries + deterministic `idempotencyKey` (`UNIQUE` DB constraint + BullMQ `jobId`) |
| Clearly labeled Mock Publishing Provider | `MockMetaProvider` simulating FB Graph API & IG Content Publishing API (plus a **Simulate Transient Failure** demo toggle) |
| Dashboard metrics & job details | Real-time KPI cards (`Total`, `Scheduled`, `Published`, `Failed`), status tabs, and Job Details inspection drawer |
| Proper architecture, Docker & tests | Monorepo (`apps/web`, `apps/api`, `apps/worker`), `docker-compose.yml`, Prisma + PostgreSQL, Vitest/Jest automated test suite |

---

## 2. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui | Interactive Dashboard, AI Content Studio, Approval Queue, Scheduler, Live FB/IG Previews |
| **Backend API** | Node.js, TypeScript, Fastify (or Express), Zod | REST API, JWT Auth, request validation, LangGraph execution, job enqueuing |
| **Background Worker** | Node.js, TypeScript, **BullMQ** | Asynchronous immediate/scheduled publishing, retries, backoff, idempotent execution |
| **AI Orchestration** | **LangGraph.js (`@langchain/langgraph`)** + **Google Gemini (`@google/genai` / `@langchain/google-genai`)** | Multi-step stateful content generation, claim verification, and conditional refinement |
| **Database** | **PostgreSQL** + Prisma ORM | Relational storage for users, business profiles, posts, approval history, and publish jobs |
| **Queue / Cache** | **Redis** | BullMQ job queue, delayed scheduling, retry state |
| **Testing** | Vitest + Supertest | Unit tests (claim validator, state machine, idempotency) & API/worker integration tests |
| **Deployment** | Docker & Docker Compose + Cloud Hosting (Vercel + Railway/Render) | Reproducible local setup & mandatory live public deployment |

---

## 3. System Architecture

```mermaid
flowchart LR
    User["User / Evaluator Browser"] --> Web["Next.js Frontend (React + TS)"]
    Web -->|REST + SSE/Polling| API["Node.js API Server (Fastify + TS)"]
    API -->|Prisma ORM| PG[("PostgreSQL")]
    API -->|Invoke Graph| LG["LangGraph.js Workflow"]
    LG -->|Structured Output| Gemini["Google Gemini API"]
    API -->|Enqueue Job| Redis[("Redis")]
    Redis -->|Consume Jobs| Worker["BullMQ Worker Process"]
    Worker -->|Idempotency & Status Updates| PG
    Worker -->|Publish Payload| MockMeta["MockMetaProvider (FB & IG)"]
```

### Monorepo Directory Layout

```text
rudra-social-automation/
├── apps/
│   ├── web/                    # Next.js App Router frontend
│   ├── api/                    # Node.js + Fastify REST API + LangGraph service
│   └── worker/                 # Standalone BullMQ consumer process
├── packages/
│   └── shared/                 # Shared TypeScript types, Zod schemas, Prisma client, idempotency helpers
├── prisma/
│   ├── schema.prisma           # PostgreSQL schema
│   └── seed.ts                 # Demo evaluator account, sample business profile & seeded posts
├── docs/
│   └── ARCHITECTURE.md         # This specification
├── docker-compose.yml          # PostgreSQL, Redis, API, Worker, Web
├── .env.example                # Documented environment variables
└── README.md                   # Setup, architecture, live URL & demo credentials
```

---

## 4. AI Content Generation & Claim Validation (LangGraph.js)

Instead of a single fragile prompt, content creation runs as a deterministic **LangGraph `StateGraph`** powered by Google Gemini (`GEMINI_API_KEY`).

### Graph State (`ContentGraphState`)

```typescript
interface ContentGraphState {
  businessProfile: {
    name: string;
    industry: string;
    description: string;
    verifiedFacts: string[]; // Grounding whitelist (pricing, offers, metrics, guarantees)
  };
  brief: {
    topic: string;
    targetAudience: string;
    tone: string;
    platforms: ("FACEBOOK" | "INSTAGRAM")[];
    feedback?: string; // Optional user guidance on regeneration
  };
  draft: {
    caption: string;
    hashtags: string[];
    cta: string;
    platformNotes?: {
      facebook?: string;
      instagram?: string;
    };
  };
  validation: {
    passed: boolean;
    flaggedClaims: Array<{
      claimText: string;
      reason: string;
      suggestedFix: string;
    }>;
  };
  revisionCount: number;
}
```

### Graph Flow

```mermaid
flowchart TD
    Start([Start]) --> Gen["Node 1: generate_content (Gemini Structured Output)"]
    Gen --> Val["Node 2: validate_claims (Fact-Check vs verifiedFacts)"]
    Val --> Check{"passed == true OR revisionCount >= 2?"}
    Check -->|No| Refine["Node 3: auto_refine (Remove/Ground Unsupported Claims)"]
    Refine --> Val
    Check -->|Yes| End([Return Draft + Validation Report])
```

1. **`generate_content`**: Calls Gemini with strict JSON Schema output (`caption`, `hashtags`, `cta`), instructing the model to rely *only* on `businessProfile.verifiedFacts` for concrete numbers, discounts, certifications, or guarantees.
2. **`validate_claims`**: Acts as an independent compliance auditor. Scans the generated `caption` and `cta` for any factual/promotional claim (e.g., *"50% off"*, *"100% guaranteed"*, *"FDA approved"*, *"#1 rated"*) not explicitly supported by `verifiedFacts`.
3. **`auto_refine` (Conditional Edge)**: If `passed === false` and `revisionCount < 2`, rewrites only the flagged phrases to stay faithful to `verifiedFacts`, increments `revisionCount`, and re-validates. Any remaining unverified claims are surfaced as amber/red inline warnings in the UI.

---

## 5. Approval System & Versioning State Machine

Publishing is strictly gated behind explicit human approval.

```mermaid
stateDiagram-v2
    [*] --> DRAFT: AI Generate / Create
    DRAFT --> PENDING_APPROVAL: Submit for Review
    PENDING_APPROVAL --> APPROVED: Explicit Approve
    PENDING_APPROVAL --> REJECTED: Reject (with Reason)
    REJECTED --> DRAFT: Edit / Regenerate
    APPROVED --> DRAFT: Content Edited (Version Bumped)
    APPROVED --> [*]: Eligible for Publish / Schedule
```

### Enforcement Rules
* **Version Pinning (`version` integer):** Every content edit increments `post.version`. When approved, `post.approvedVersion = post.version` is stored.
* **Re-approval on Edit:** Editing an already-`APPROVED` post automatically transitions it back to `DRAFT` and clears `approvedVersion`.
* **Immutable Audit Trail (`ApprovalHistory`):** Every transition (`CREATED`, `EDITED`, `REGENERATED`, `SUBMITTED`, `APPROVED`, `REJECTED`) appends a record with `actorId`, `fromStatus`, `toStatus`, `postVersion`, `comment`, and `createdAt`.
* **Dual Guard:** Both `POST /api/posts/:id/publish` and the BullMQ Worker independently verify `post.status === 'APPROVED'` and `post.approvedVersion === job.postVersion` before dispatching to `MockMetaProvider`.

---

## 6. Background Publishing, Retries & Idempotency (Redis + BullMQ)

### Queue & Job Lifecycle
* **Queue Name:** `social-publish`
* **Immediate Publish:** Enqueued with `delay: 0` (`status: QUEUED`).
* **Scheduled Publish:** Enqueued with `delay: Math.max(0, scheduledFor.getTime() - Date.now())` (`status: SCHEDULED`).
* **Multi-Platform Isolation:** Selecting both Facebook and Instagram creates **two** independent `PublishJob` records and two BullMQ jobs so one platform's transient failure never blocks or duplicates the other.

### Idempotency Guarantee (Preventing Duplicate Publishing)
1. **Deterministic Key:**
   ```ts
   const idempotencyKey = sha256(`${postId}:${platform}:${postVersion}:${scheduleSlotIso}`);
   ```
2. **Database Uniqueness:** `PublishJob.idempotencyKey` has a PostgreSQL `UNIQUE` constraint—duplicate API requests or double-clicks return the existing job rather than creating a second one.
3. **BullMQ Deduplication:** Enqueued with `{ jobId: idempotencyKey }` so Redis rejects duplicate queue entries.
4. **Worker Pre-Flight Check:** Before calling the provider, the worker reads `PublishJob` inside a transaction; if `status === 'PUBLISHED'` (or `externalPostId` is already set), it exits immediately as a safe no-op.

### Retry & Failure Handling
* **BullMQ Retry Policy:** `attempts: 4`, `backoff: { type: 'exponential', delay: 5000 }` (retries at ~5s, 15s, 45s).
* **Status Tracking:**
  * Attempt starts → `PROCESSING`, `attempts` incremented, `attemptLogs` appended.
  * Transient error → stays `QUEUED`/`PROCESSING` while BullMQ schedules next retry, recording `lastError`.
  * Final attempt exhausted → marked `FAILED` in PostgreSQL (`Failed Jobs` KPI increments).
* **Mock Provider (`MockMetaProvider`):**
  * Clearly labeled `"Mock Meta Graph Provider (Simulated FB/IG)"`.
  * Returns realistic mock `externalPostId` (e.g., `fb_mock_984210`) and mock permalink.
  * Includes an optional `simulateTransientFailures` counter (e.g., fail first 1–2 attempts, succeed on retry) exposed as a **"Test Retry Recovery"** toggle in the publish modal so evaluators can observe BullMQ retries live.

---

## 7. PostgreSQL Database Schema (ER Overview)

```mermaid
erDiagram
    User ||--o{ BusinessProfile : owns
    User ||--o{ Post : authors
    User ||--o{ ApprovalHistory : performs
    BusinessProfile ||--o{ Post : grounds
    Post ||--o{ ApprovalHistory : logs
    Post ||--o{ PublishJob : targets

    User {
        string id PK
        string email UK
        string passwordHash
        string name
        string role
        datetime createdAt
    }
    BusinessProfile {
        string id PK
        string userId FK
        string name
        string industry
        string description
        string[] verifiedFacts
        datetime createdAt
    }
    Post {
        string id PK
        string userId FK
        string businessProfileId FK
        string topic
        string targetAudience
        string tone
        string caption
        string[] hashtags
        string cta
        string[] platforms
        enum status "DRAFT | PENDING_APPROVAL | APPROVED | REJECTED"
        int version
        int approvedVersion
        json validationResult
        datetime createdAt
        datetime updatedAt
    }
    ApprovalHistory {
        string id PK
        string postId FK
        string actorId FK
        string action
        string fromStatus
        string toStatus
        int postVersion
        string comment
        datetime createdAt
    }
    PublishJob {
        string id PK
        string postId FK
        enum platform "FACEBOOK | INSTAGRAM"
        string idempotencyKey UK
        string bullmqJobId
        int postVersion
        enum status "QUEUED | SCHEDULED | PROCESSING | PUBLISHED | FAILED"
        int attempts
        int maxAttempts
        int simulateFailuresRemaining
        string lastError
        json attemptLogs
        string externalPostId
        string externalPermalink
        datetime scheduledFor
        datetime publishedAt
        datetime createdAt
        datetime updatedAt
    }
```

---

## 8. REST API Contracts

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/login` | Authenticate user & issue JWT (includes pre-seeded Demo Evaluator user) |
| `GET` | `/api/auth/me` | Return current authenticated user |
| `GET` / `POST` | `/api/business-profiles` | List or create business profiles with `verifiedFacts` |
| `PUT` | `/api/business-profiles/:id` | Update business details and verified facts |
| `POST` | `/api/ai/generate` | Run LangGraph workflow (Generate → Validate Claims → Refine) via Gemini |
| `POST` | `/api/posts` | Save generated or manual post as `DRAFT` (+ log history) |
| `GET` | `/api/posts` | List posts with filters (`status`, `businessProfileId`) |
| `GET` / `PATCH` | `/api/posts/:id` | Get post + approval history, or edit post (resets `APPROVED → DRAFT`) |
| `POST` | `/api/posts/:id/submit` | Move `DRAFT → PENDING_APPROVAL` |
| `POST` | `/api/posts/:id/approve` | Explicit approval (`PENDING_APPROVAL → APPROVED`), sets `approvedVersion` |
| `POST` | `/api/posts/:id/reject` | Reject (`PENDING_APPROVAL → REJECTED`) with required reason |
| `POST` | `/api/posts/:id/publish` | Immediate or scheduled publish (`APPROVED` only); creates idempotent `PublishJob`s |
| `GET` | `/api/dashboard/metrics` | Returns counts: `totalPosts`, `scheduledPosts`, `publishedPosts`, `failedJobs` |
| `GET` | `/api/jobs` | List `PublishJob`s filterable by `QUEUED`, `SCHEDULED`, `PROCESSING`, `PUBLISHED`, `FAILED` |
| `GET` | `/api/jobs/:id` | Detailed job execution log, BullMQ ID, idempotency key, retry history |
| `POST` | `/api/jobs/:id/retry` | Manually re-enqueue a `FAILED` job |
| `GET` | `/api/health` | Healthcheck verifying API, PostgreSQL, and Redis connectivity |

---

## 9. UI/UX Screen Blueprints & Visual Design System

### Visual Design System ("Prism Studio" Aesthetic)
* **Color & Atmosphere:** Vibrant, crisp SaaS workspace on a soft luminous canvas (`#F8F9FC`) accented with subtle multi-color mesh gradients (indigo, magenta, cyan) and elevated glassmorphic white cards.
* **Primary Brand Gradient:** Electric Indigo (`#4F46E5`) → Vibrant Violet (`#7C3AED`) → Hot Pink (`#EC4899`) for primary CTAs, AI generation triggers, and active navigation pills.
* **Platform-Specific Visual Identity:**
  * **Facebook:** Cobalt Blue (`#1877F2`) badges & authentic Facebook Page post preview cards.
  * **Instagram:** Iconic Sunset Gradient (`#F58529 → #DD2A7B → #8134AF`) badges, story-style avatar rings, and realistic Instagram feed preview cards.
* **Semantic Status Palette:**
  * `PUBLISHED` — Emerald Mint (`#10B981`)
  * `SCHEDULED` — Sky Azure (`#0EA5E9`)
  * `PROCESSING` — Animated Violet Pulse (`#8B5CF6`)
  * `QUEUED` — Warm Amber (`#F59E0B`)
  * `FAILED` — Rose Crimson (`#F43F5E`)
  * `APPROVED` — Teal Green (`#14B8A6`) | `PENDING_APPROVAL` — Indigo (`#6366F1`) | `REJECTED` — Rose (`#E11D48`)
* **Micro-Interactions:** Gradient icon wells on KPI cards, smooth hover elevation, live status ping animations, and instant visual feedback on claim verification and job retries.

### Screen Blueprints

1. **Login (`/login`)**: Vibrant split-screen welcome with animated gradient hero + email/password login + **"Fill Demo Evaluator Credentials"** button for instant access.
2. **Dashboard (`/`)**:
   * **Top KPI Row:** Total Posts, Scheduled Posts, Published Posts, Failed Jobs.
   * **Status Filter Tabs:** `All` | `Queued` | `Scheduled` | `Processing` | `Published` | `Failed`.
   * **Live Job & Post Table:** Auto-polls (or uses SSE) every 3 seconds so status changes (`Queued → Processing → Published`) appear live without page refreshes.
   * **Job Details Slide-Over Drawer:** Shows Idempotency Key, BullMQ Job ID, Retry Count (`2/4`), timestamped attempt log, error trace, and mock FB/IG permalink.
3. **AI Content Studio (`/studio`)**:
   * **Left Panel:** Business Profile selector (with editable **Verified Facts** chips), Topic, Target Audience, Tone, Platform checkboxes (`Facebook`, `Instagram`).
   * **Right Panel:**
     * Editable Caption, Hashtags, CTA + **"Regenerate with AI"** modal/prompt.
     * **Claim Guardrail Banner:** Green (`Verified against Business Facts`) or Amber/Red listing flagged claims with a **"Fix with AI"** button.
     * **Live Platform Preview Tabs:** Mock **Facebook Post Card** vs. **Instagram Post Card** rendering the exact caption, hashtags, and CTA.
     * **Actions:** `Save Draft` | `Submit for Approval`.
4. **Approvals (`/approvals`)**:
   * Queue of `PENDING_APPROVAL` posts + historical list.
   * Shows content, Claim Validation status, **Approve**, **Reject (with note)**, **Edit**, and full **Approval & Revision Timeline**.
5. **Schedule & Publish (`/schedule`)**:
   * Select any `APPROVED` post, choose platforms (`Facebook`, `Instagram`), choose **Publish Immediately** or **Schedule Date/Time**, and optional **"Simulate 1 Transient Failure (Demo BullMQ Retry)"** checkbox.
   * Shows upcoming scheduled posts and past published history.

---

## 10. Environment Variables, Docker & Deployment Plan

### Environment Variables (`.env.example`)
* `DATABASE_URL` — PostgreSQL connection string
* `REDIS_URL` — Redis connection string
* `GEMINI_API_KEY` — Google Gemini API key (server-side only)
* `GEMINI_MODEL` — e.g. `gemini-3-flash-preview`
* `JWT_SECRET` — Signing secret for auth tokens
* `NEXT_PUBLIC_API_URL` — Public URL of backend API
* `ENABLE_MOCK_PUBLISHER` — `true` (clearly labeled mock provider)

### Docker & Live Deployment
* **Local Reproducible Setup:** `docker compose up --build` starts `postgres`, `redis`, `api` (runs Prisma migrations + seed on boot), `worker`, and `web`.
* **Live Cloud Hosting (Mandatory Submission):**
  * **Frontend (`apps/web`):** Vercel (or Render/Railway)
  * **Backend (`apps/api`) + Worker (`apps/worker`) + PostgreSQL + Redis:** Railway or Render (free/starter managed Postgres + Redis + 2 Node services)

---

## 11. Automated Testing Plan

* **Unit Tests:**
  * Claim Validator logic (detecting ungrounded percentages/guarantees vs. verified facts).
  * Approval state transitions (ensuring edits invalidate prior approval and bump version).
  * Deterministic idempotency key generation.
* **Integration Tests:**
  * Approval Guard: `POST /api/posts/:id/publish` returns `409 Conflict` if post is `DRAFT`, `PENDING_APPROVAL`, or `REJECTED`.
  * Idempotency: Sending duplicate publish requests with the same payload/slot creates only 1 `PublishJob`.
  * Retry Flow: Worker catches simulated transient failure, increments attempt count, retries, and transitions to `PUBLISHED`.
