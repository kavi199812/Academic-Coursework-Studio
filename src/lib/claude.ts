import Anthropic from "@anthropic-ai/sdk";
import { decryptSecret } from "./crypto";

export interface ApiKeyUser {
  encryptedApiKey: string | null;
  canUseDefaultKey: boolean;
  isAdmin: boolean;
}

export function resolveAnthropicApiKey(user: ApiKeyUser): {
  apiKey: string;
  source: "personal" | "default";
} {
  if (user.encryptedApiKey) {
    try {
      const decrypted = decryptSecret(user.encryptedApiKey).trim();
      if (decrypted) {
        return { apiKey: decrypted, source: "personal" };
      }
    } catch {
      throw new Error(
        "Failed to decrypt your saved Anthropic API key. Please re-enter it in Settings."
      );
    }
  }

  const defaultKey = process.env.DEFAULT_ANTHROPIC_API_KEY?.trim();
  if ((user.canUseDefaultKey || user.isAdmin) && defaultKey) {
    return { apiKey: defaultKey, source: "default" };
  }

  throw new Error(
    "No Anthropic API key configured. Open Settings to save your personal ANTHROPIC_API_KEY."
  );
}

export function createAnthropicClient(user: ApiKeyUser): Anthropic {
  const { apiKey } = resolveAnthropicApiKey(user);
  return new Anthropic({ apiKey });
}
