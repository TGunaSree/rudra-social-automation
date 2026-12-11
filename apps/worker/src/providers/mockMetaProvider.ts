import { randomInt } from "node:crypto";
import type { PlatformType } from "@rudra/shared";

export interface PublishInput {
  platform: PlatformType;
  caption: string;
  hashtags: string[];
  cta: string;
  businessName: string;
}

export interface PublishResult {
  externalPostId: string;
  externalPermalink: string;
  providerLabel: string;
}

export interface SocialPublisherProvider {
  publish(input: PublishInput): Promise<PublishResult>;
}

/**
 * Clearly labeled Mock Meta Graph Publisher for Facebook Pages and Instagram Business accounts.
 * Simulates realistic network latency and returns deterministic mock external IDs/permalinks.
 */
export class MockMetaProvider implements SocialPublisherProvider {
  readonly label = "MockMetaProvider (Simulated Facebook / Instagram API)";

  async publish(input: PublishInput): Promise<PublishResult> {
    await new Promise((resolve) => setTimeout(resolve, 450));

    const suffix = randomInt(1000000, 9999999);
    if (input.platform === "FACEBOOK") {
      const externalPostId = `fb_mock_${suffix}`;
      return {
        externalPostId,
        externalPermalink: `https://facebook.mock.rudra.ai/posts/${externalPostId}`,
        providerLabel: this.label,
      };
    }

    const externalPostId = `ig_mock_${suffix}`;
    return {
      externalPostId,
      externalPermalink: `https://instagram.mock.rudra.ai/p/${externalPostId}`,
      providerLabel: this.label,
    };
  }
}
