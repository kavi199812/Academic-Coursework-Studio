import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createAnthropicClient } from "@/lib/claude";
import {
  DEFAULT_MODEL_ID,
  PARAGRAPH_REFINER_PROMPT,
  isValidClaudeModelId,
} from "@/lib/prompts";

export const runtime = "nodejs";

const refineSchema = z.object({
  projectId: z.string().min(1),
  selectedText: z.string().trim().min(15, "Select at least a sentence or paragraph to refine.").max(12000),
  sectionTitle: z.string().max(200).optional().default(""),
  model: z.string().default(DEFAULT_MODEL_ID),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = refineSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid refine request" },
        { status: 400 }
      );
    }

    const { projectId, selectedText, sectionTitle, model } = parsed.data;
    const selectedModel = isValidClaudeModelId(model)
      ? model.trim()
      : DEFAULT_MODEL_ID;

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: user.id },
      select: { id: true, title: true },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const anthropic = createAnthropicClient(user);

    const response = await anthropic.messages.create({
      model: selectedModel,
      max_tokens: 2048,
      system: PARAGRAPH_REFINER_PROMPT,
      messages: [
        {
          role: "user",
          content: `Assignment: ${project.title}
Section: ${sectionTitle || "Coursework Section"}

Selected Excerpt to Refine & Humanize:
${selectedText}`,
        },
      ],
    });

    const refinedText = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();

    if (!refinedText) {
      return NextResponse.json(
        { error: "Claude returned an empty refinement." },
        { status: 500 }
      );
    }

    return NextResponse.json({ refinedText });
  } catch (error) {
    console.error("Refine error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to refine selected paragraph.",
      },
      { status: 500 }
    );
  }
}
