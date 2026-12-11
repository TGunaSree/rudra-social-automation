# PrismSocial AI — Social Media Content & Publishing Automation Platform

Built for the **RUDRA Omniverse Pvt. Limited** technical evaluation.

- **Live Web Application:** https://web-production-17d47d0e.up.railway.app
- **Live API Healthcheck:** https://rudra-social-automation-production.up.railway.app/api/health
- **Demo Evaluator Login:** `demo@rudraomniverse.com` / `DemoPass123!` *(or click **Fill Demo Credentials** on `/login`)*

A full-stack AI-powered social media content generation, fact-grounded claim validation, human-in-the-loop approval, and reliable BullMQ background publishing platform targeting **Facebook** and **Instagram**.

---

## Key Features

1. **AI Content Studio (`LangGraph.js` + `Google Gemini`)**
   - Input Business Profile (with **Verified Business Facts**), Topic, Target Audience, Preferred Tone, and Target Platforms (`Facebook`, `Instagram`).
   - Multi-node LangGraph workflow: `generate_content` → `validate_claims` → conditional `auto_refine` loop (up to 2 automatic grounding passes).
   - Real-time **Verify Claims** & **Auto-Fix with Gemini** controls when manually editing copy.
   - Live interactive **Facebook Page** & **Instagram Feed** preview cards.

2. **Strict Human-in-the-Loop Approval System**
   - Enforced post lifecycle: `DRAFT → PENDING_APPROVAL → APPROVED / REJECTED`.
   - Editing an `APPROVED` post automatically bumps its version and returns it to `DRAFT` for re-approval.
   - Immutable `ApprovalHistory` audit log recording every creation, edit, submission, approval, and rejection reason.
   - Dual publish gate in both the REST API and BullMQ worker (`APPROVED` + `approvedVersion === version`).

3. **Reliable Background Publishing (`Redis` + `BullMQ`)**
   - Immediate (`delay: 0`) and scheduled (`delay: scheduledFor - now`) publishing jobs.
   - Per-platform isolated `PublishJob` records for Facebook & Instagram.
   - Deterministic SHA-256 `idempotencyKey` enforced by PostgreSQL `UNIQUE` constraints, BullMQ `jobId` deduplication, and worker pre-flight checks.
   - Exponential backoff retries (`4` attempts) with an optional **"Simulate Transient Failure"** evaluator toggle to observe live BullMQ retry recovery.
   - Clearly labeled **`MockMetaProvider`** simulating Facebook Graph & Instagram Business API responses.

4. **Command Center Dashboard**
   - Live KPI metrics: Total Posts, Scheduled Posts, Published Posts, Failed Jobs.
   - Status filter tabs (`Queued`, `Scheduled`, `Processing`, `Published`, `Failed`), 3-second live auto-refresh, and a **Job Details Drawer** with full attempt logs, idempotency key, BullMQ job ID, and one-click retry/cancel actions.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend API:** Node.js, Express, TypeScript, Zod, JWT Auth
- **AI Orchestration:** LangGraph.js (`@langchain/langgraph`) + Google Gemini (`@google/genai`)
- **Queue & Worker:** Redis + BullMQ
- **Database:** PostgreSQL + Prisma ORM
- **Testing & Packaging:** Vitest + Docker / Docker Compose

---

## Demo Evaluator Credentials

Pre-seeded automatically via `prisma/seed.ts`:
- **Email:** `demo@rudraomniverse.com`
- **Password:** `DemoPass123!`
- *(Also available via the one-click **"Fill Demo Credentials"** button on `/login`.)*

---

## Setup Instructions

### Option 1: Docker Compose (Recommended)

1. Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL, Redis, API (auto-runs `prisma db push` + `seed`), BullMQ Worker, and Next.js Web:
   ```bash
   docker compose up --build
   ```
3. Open `http://localhost:3000`.

### Option 2: Local Development (Without Docker)

Ensure PostgreSQL and Redis are running locally, then:

```bash
cp .env.example .env
# Edit .env with DATABASE_URL, REDIS_URL, GEMINI_API_KEY, JWT_SECRET

npm install
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts

# Build shared workspace package
npm run build --workspace=@rudra/shared

# Run in separate terminals:
npm run dev:api
npm run dev:worker
npm run dev:web
```

---

## Running Automated Tests

```bash
npm test
```

Test suites in `tests/`:
- `tests/shared.test.ts` — SHA-256 idempotency keys, schedule slot normalization, approval state machine, and publish eligibility guards.
- `tests/langgraph.test.ts` — LangGraph conditional routing (`generate_content → validate_claims → auto_refine`) and max-revision cap.
- `tests/worker.test.ts` — Worker idempotency no-op, unapproved-post `UnrecoverableError` guard, and transient failure retry recovery.

---

## Documentation

- [System Architecture & Design Specification](docs/ARCHITECTURE.md)
