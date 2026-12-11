import { createHash, randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function seedIdempotencyKey(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

async function main() {
  const demoEmail = "demo@rudraomniverse.com";
  const existingUser = await prisma.user.findUnique({
    where: { email: demoEmail },
  });

  if (existingUser) {
    console.log("Seed data already exists, skipping.");
    return;
  }

  const user = await prisma.user.create({
    data: {
      email: demoEmail,
      passwordHash: hashPassword("DemoPass123!"),
      name: "Ayush Demo Evaluator",
      role: "ADMIN",
    },
  });

  const lumina = await prisma.businessProfile.create({
    data: {
      userId: user.id,
      name: "Lumina Brew Roasters",
      industry: "Specialty Coffee & Cafe",
      description:
        "Small-batch single-origin coffee roastery in Bengaluru offering ethically sourced Arabica beans, cold brew subscriptions, and weekend tasting flights.",
      verifiedFacts: [
        "100% single-origin Chikmagalur Arabica beans",
        "Roasted fresh every Tuesday and Friday",
        "15% off first monthly subscription with code LUMINA15",
        "Free delivery on orders above Rs 799 across India",
        "Open daily 8 AM to 10 PM at Indiranagar Flagship Cafe",
      ],
      brandColor: "#EC4899",
    },
  });

  const pulsefit = await prisma.businessProfile.create({
    data: {
      userId: user.id,
      name: "PulseFit Studio",
      industry: "Boutique Fitness & Wellness",
      description:
        "High-energy strength, mobility, and recovery studio offering coached small-group classes capped at 12 members.",
      verifiedFacts: [
        "Classes capped at 12 members per coach",
        "7-day intro pass available for Rs 999",
        "Certified strength and mobility trainers on site",
        "Recovery lounge includes infrared sauna access",
      ],
      brandColor: "#6366F1",
    },
  });

  // 1. Approved & Published Post
  const post1 = await prisma.post.create({
    data: {
      userId: user.id,
      businessProfileId: lumina.id,
      title: "Friday Fresh Roast Drop",
      topic: "Freshly roasted Chikmagalur Arabica subscription launch",
      targetAudience: "Remote professionals & specialty coffee lovers",
      tone: "Warm, energetic, and artisanal",
      caption:
        "Your Friday morning ritual just got an upgrade. Our 100% single-origin Chikmagalur Arabica beans are roasted fresh every Tuesday and Friday—now with 15% off your first monthly subscription using code LUMINA15, plus free delivery across India on orders above Rs 799.",
      hashtags: [
        "#LuminaBrew",
        "#SpecialtyCoffee",
        "#ChikmagalurArabica",
        "#FreshRoast",
        "#CoffeeSubscription",
      ],
      cta: "Claim 15% off your first bag with LUMINA15 today!",
      platforms: ["FACEBOOK", "INSTAGRAM"],
      status: "APPROVED",
      version: 1,
      approvedVersion: 1,
      validationResult: {
        passed: true,
        summary: "All promotional claims match verified business facts.",
        flaggedClaims: [],
        revisionCount: 0,
      },
    },
  });

  await prisma.approvalHistory.createMany({
    data: [
      {
        postId: post1.id,
        actorId: user.id,
        action: "CREATED",
        fromStatus: null,
        toStatus: "DRAFT",
        postVersion: 1,
        comment: "Generated via LangGraph + Gemini Content Studio",
      },
      {
        postId: post1.id,
        actorId: user.id,
        action: "SUBMITTED",
        fromStatus: "DRAFT",
        toStatus: "PENDING_APPROVAL",
        postVersion: 1,
      },
      {
        postId: post1.id,
        actorId: user.id,
        action: "APPROVED",
        fromStatus: "PENDING_APPROVAL",
        toStatus: "APPROVED",
        postVersion: 1,
        comment: "Verified discount code LUMINA15 and shipping threshold.",
      },
    ],
  });

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  await prisma.publishJob.createMany({
    data: [
      {
        postId: post1.id,
        platform: "FACEBOOK",
        idempotencyKey: seedIdempotencyKey(`${post1.id}:FACEBOOK:v1:seed1`),
        bullmqJobId: "seed-fb-published-1",
        postVersion: 1,
        status: "PUBLISHED",
        attempts: 1,
        maxAttempts: 4,
        attemptLogs: [
          {
            attempt: 1,
            timestamp: oneHourAgo.toISOString(),
            status: "SUCCESS",
            message: "Published to Mock Meta Graph API (Facebook Page)",
          },
        ],
        externalPostId: "fb_mock_8842190",
        externalPermalink: "https://facebook.mock.rudra.ai/posts/fb_mock_8842190",
        publishedAt: oneHourAgo,
      },
      {
        postId: post1.id,
        platform: "INSTAGRAM",
        idempotencyKey: seedIdempotencyKey(`${post1.id}:INSTAGRAM:v1:seed1`),
        bullmqJobId: "seed-ig-published-1",
        postVersion: 1,
        status: "PUBLISHED",
        attempts: 2,
        maxAttempts: 4,
        attemptLogs: [
          {
            attempt: 1,
            timestamp: new Date(oneHourAgo.getTime() - 15000).toISOString(),
            status: "FAILED",
            message: "Simulated Meta Graph API 503 transient timeout",
          },
          {
            attempt: 2,
            timestamp: oneHourAgo.toISOString(),
            status: "SUCCESS",
            message: "Retry succeeded on Mock Instagram Business API",
          },
        ],
        externalPostId: "ig_mock_5520183",
        externalPermalink: "https://instagram.mock.rudra.ai/p/ig_mock_5520183",
        publishedAt: oneHourAgo,
      },
    ],
  });

  // 2. Approved & Scheduled Post + 1 Failed Job Example
  const post2 = await prisma.post.create({
    data: {
      userId: user.id,
      businessProfileId: pulsefit.id,
      title: "Small-Group Strength 7-Day Pass",
      topic: "7-day intro pass for coached small-group strength classes",
      targetAudience: "Busy founders & working professionals aged 25-40",
      tone: "Bold, motivating, and approachable",
      caption:
        "Skip crowded gym floors. At PulseFit Studio, every coached strength and mobility session is capped at 12 members—plus you get infrared sauna recovery access. Start with our 7-day intro pass for Rs 999.",
      hashtags: [
        "#PulseFitStudio",
        "#StrengthTraining",
        "#SmallGroupFitness",
        "#MobilityFirst",
        "#RecoveryLounge",
      ],
      cta: "Book your Rs 999 7-day intro pass before spots fill up!",
      platforms: ["FACEBOOK", "INSTAGRAM"],
      status: "APPROVED",
      version: 1,
      approvedVersion: 1,
      validationResult: {
        passed: true,
        summary: "All pricing, capacity, and amenity claims verified.",
        flaggedClaims: [],
        revisionCount: 0,
      },
    },
  });

  await prisma.approvalHistory.createMany({
    data: [
      {
        postId: post2.id,
        actorId: user.id,
        action: "CREATED",
        fromStatus: null,
        toStatus: "DRAFT",
        postVersion: 1,
      },
      {
        postId: post2.id,
        actorId: user.id,
        action: "APPROVED",
        fromStatus: "PENDING_APPROVAL",
        toStatus: "APPROVED",
        postVersion: 1,
        comment: "Approved for weekend campaign push.",
      },
    ],
  });

  await prisma.publishJob.createMany({
    data: [
      {
        postId: post2.id,
        platform: "INSTAGRAM",
        idempotencyKey: seedIdempotencyKey(`${post2.id}:INSTAGRAM:v1:sched1`),
        bullmqJobId: "seed-ig-scheduled-1",
        postVersion: 1,
        status: "SCHEDULED",
        attempts: 0,
        maxAttempts: 4,
        attemptLogs: [],
        scheduledFor: tomorrow,
      },
      {
        postId: post2.id,
        platform: "FACEBOOK",
        idempotencyKey: seedIdempotencyKey(`${post2.id}:FACEBOOK:v1:fail1`),
        bullmqJobId: "seed-fb-failed-1",
        postVersion: 1,
        status: "FAILED",
        attempts: 4,
        maxAttempts: 4,
        lastError: "MockMetaProvider: Upstream rate limit exceeded (429) after 4 attempts",
        attemptLogs: [
          {
            attempt: 1,
            timestamp: new Date(now.getTime() - 180000).toISOString(),
            status: "FAILED",
            message: "Upstream rate limit exceeded (429)",
          },
          {
            attempt: 2,
            timestamp: new Date(now.getTime() - 120000).toISOString(),
            status: "FAILED",
            message: "Upstream rate limit exceeded (429)",
          },
          {
            attempt: 3,
            timestamp: new Date(now.getTime() - 60000).toISOString(),
            status: "FAILED",
            message: "Upstream rate limit exceeded (429)",
          },
          {
            attempt: 4,
            timestamp: new Date(now.getTime() - 10000).toISOString(),
            status: "FAILED",
            message: "Max retry attempts reached",
          },
        ],
      },
    ],
  });

  // 3. Pending Approval Post (ready for evaluator to Approve/Reject!)
  const post3 = await prisma.post.create({
    data: {
      userId: user.id,
      businessProfileId: lumina.id,
      title: "Indiranagar Weekend Tasting Flight",
      topic: "Saturday tasting session at Indiranagar Flagship Cafe",
      targetAudience: "Weekend cafe explorers in Bengaluru",
      tone: "Playful and inviting",
      caption:
        "Weekend plans sorted! Drop by our Indiranagar Flagship Cafe (open daily 8 AM to 10 PM) to taste our latest 100% single-origin Chikmagalur Arabica roast.",
      hashtags: ["#Indiranagar", "#BengaluruCoffee", "#LuminaBrew", "#WeekendVibes"],
      cta: "Visit us this Saturday between 8 AM and 10 PM!",
      platforms: ["INSTAGRAM", "FACEBOOK"],
      status: "PENDING_APPROVAL",
      version: 1,
      validationResult: {
        passed: true,
        summary: "Cafe hours and coffee origin match verified facts.",
        flaggedClaims: [],
        revisionCount: 0,
      },
    },
  });

  await prisma.approvalHistory.createMany({
    data: [
      {
        postId: post3.id,
        actorId: user.id,
        action: "CREATED",
        fromStatus: null,
        toStatus: "DRAFT",
        postVersion: 1,
      },
      {
        postId: post3.id,
        actorId: user.id,
        action: "SUBMITTED",
        fromStatus: "DRAFT",
        toStatus: "PENDING_APPROVAL",
        postVersion: 1,
        comment: "Ready for marketing manager review.",
      },
    ],
  });

  console.log("Seeded demo evaluator account, business profiles, posts, and publish jobs.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
