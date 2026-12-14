import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decryptSecret, encryptSecret, maskApiKey } from "@/lib/crypto";
import { DEFAULT_HUMANIZE_PROMPT, DEFAULT_SYSTEM_PROMPT } from "@/lib/prompts";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const updateSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  apiKey: z.string().trim().optional(),
  clearApiKey: z.boolean().optional(),
  systemPrompt: z.string().max(8000).optional(),
  humanizePrompt: z.string().max(8000).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Session expired or unauthorized. Please sign out and sign in again." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let maskedApiKey = "";
  if (user.encryptedApiKey) {
    try {
      maskedApiKey = maskApiKey(decryptSecret(user.encryptedApiKey));
    } catch {
      maskedApiKey = "•••••••• (re-save required)";
    }
  }

  let managedUsers: Array<{
    id: string;
    name: string;
    email: string;
    isAdmin: boolean;
    canUseDefaultKey: boolean;
    hasPersonalKey: boolean;
    createdAt: Date;
  }> = [];

  if (user.isAdmin) {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        isAdmin: true,
        canUseDefaultKey: true,
        encryptedApiKey: true,
        createdAt: true,
      },
    });
    managedUsers = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isAdmin: u.isAdmin,
      canUseDefaultKey: u.canUseDefaultKey,
      hasPersonalKey: Boolean(u.encryptedApiKey),
      createdAt: u.createdAt,
    }));
  }

  return NextResponse.json(
    {
      settings: {
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        canUseDefaultKey: user.canUseDefaultKey,
        hasApiKey: Boolean(user.encryptedApiKey),
        maskedApiKey,
        defaultKeyAvailable: Boolean(process.env.DEFAULT_ANTHROPIC_API_KEY?.trim()),
        systemPrompt: user.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
        humanizePrompt: user.humanizePrompt ?? DEFAULT_HUMANIZE_PROMPT,
        defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
        defaultHumanizePrompt: DEFAULT_HUMANIZE_PROMPT,
      },
      managedUsers,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings payload" },
        { status: 400 }
      );
    }

    const { name, apiKey, clearApiKey, systemPrompt, humanizePrompt } = parsed.data;

    const updateData: {
      name?: string;
      encryptedApiKey?: string | null;
      systemPrompt?: string | null;
      humanizePrompt?: string | null;
    } = {};

    if (name !== undefined) {
      updateData.name = name;
    }

    if (clearApiKey) {
      updateData.encryptedApiKey = null;
    } else if (apiKey && apiKey.length > 0) {
      if (!apiKey.startsWith("sk-ant-")) {
        return NextResponse.json(
          { error: "Anthropic API keys must start with 'sk-ant-'." },
          { status: 400 }
        );
      }
      updateData.encryptedApiKey = encryptSecret(apiKey);
    }

    if (systemPrompt !== undefined) {
      updateData.systemPrompt = systemPrompt.trim() || null;
    }

    if (humanizePrompt !== undefined) {
      updateData.humanizePrompt = humanizePrompt.trim() || null;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        encryptedApiKey: true,
        systemPrompt: true,
        humanizePrompt: true,
      },
    });

    let maskedApiKey = "";
    if (updated.encryptedApiKey) {
      maskedApiKey = maskApiKey(decryptSecret(updated.encryptedApiKey));
    }

    return NextResponse.json({
      ok: true,
      hasApiKey: Boolean(updated.encryptedApiKey),
      maskedApiKey,
      name: updated.name,
    });
  } catch (error) {
    console.error("Settings update error:", error);
    return NextResponse.json(
      { error: "Failed to save settings." },
      { status: 500 }
    );
  }
}
