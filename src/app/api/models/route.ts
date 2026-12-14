import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAnthropicClient } from "@/lib/claude";
import { CLAUDE_MODELS } from "@/lib/prompts";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const anthropic = createAnthropicClient(user);
    const page = await anthropic.models.list({ limit: 50 });

    const liveModels = (page.data || [])
      .filter((m) => m.id && m.id.startsWith("claude-"))
      .map((m) => ({
        id: m.id,
        label: m.display_name || m.id,
        description: "",
      }));

    if (liveModels.length > 0) {
      // Put Sonnet models first as the ideal default for academic coursework
      liveModels.sort((a, b) => {
        const aSonnet = a.id.includes("sonnet") ? 0 : 1;
        const bSonnet = b.id.includes("sonnet") ? 0 : 1;
        return aSonnet - bSonnet;
      });

      return NextResponse.json(
        { models: liveModels, source: "live" },
        { headers: { "Cache-Control": "no-store, private" } }
      );
    }
  } catch {
    // Fall back to static active list if API key isn't configured yet
  }

  return NextResponse.json(
    { models: CLAUDE_MODELS, source: "fallback" },
    { headers: { "Cache-Control": "no-store, private" } }
  );
}
