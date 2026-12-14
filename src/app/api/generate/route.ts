import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createAnthropicClient } from "@/lib/claude";
import {
  DEFAULT_HUMANIZE_PROMPT,
  DEFAULT_MODEL_ID,
  DEFAULT_SYSTEM_PROMPT,
  isValidClaudeModelId,
} from "@/lib/prompts";

export const runtime = "nodejs";
export const maxDuration = 300;

const generateSchema = z.object({
  projectId: z.string().min(1),
  sectionId: z.string().min(1),
  model: z.string().default(DEFAULT_MODEL_ID),
  mode: z.enum(["standard", "humanize"]).default("humanize"),
  instructions: z.string().max(4000).optional(),
  targetWords: z.coerce.number().int().min(50).max(20000).optional(),
});

function sseEvent(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid generation request" },
      { status: 400 }
    );
  }

  const { projectId, sectionId, model, mode, instructions, targetWords } =
    parsed.data;

  const selectedModel = isValidClaudeModelId(model)
    ? model.trim()
    : DEFAULT_MODEL_ID;

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: {
      sections: { orderBy: { order: "asc" } },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const section = project.sections.find((s) => s.id === sectionId);
  if (!section) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  let anthropic;
  try {
    anthropic = createAnthropicClient(user);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Anthropic API key is not configured.",
      },
      { status: 400 }
    );
  }

  const effectiveTargetWords = targetWords ?? section.targetWords ?? 500;
  const effectiveInstructions =
    instructions !== undefined ? instructions : section.instructions;

  const systemPrompt = user.systemPrompt?.trim() || DEFAULT_SYSTEM_PROMPT;
  const humanizePrompt = user.humanizePrompt?.trim() || DEFAULT_HUMANIZE_PROMPT;

  const outlineSummary = project.sections
    .map((s, idx) => `${idx + 1}. ${s.title} (${s.targetWords} words)`)
    .join("\n");

  const pass1UserPrompt = `Assignment Title: ${project.title}
Module Code: ${project.moduleCode || "Not specified"}
Overall Assignment Target: ${project.targetWords} words

Full Assignment Outline:
${outlineSummary}

---
CURRENT SECTION TO WRITE:
Section Title: ${section.title}
Target Word Count: Approximately ${effectiveTargetWords} words
Section-Specific Instructions:
${effectiveInstructions || "Write a rigorous, well-structured postgraduate academic section addressing the section title."}

---
VERIFIED FACTS & DATA VAULT (Ground ALL factual claims strictly in this material):
${project.facts.trim() || "[No facts provided yet — write analytically using conceptual frameworks without fabricating company financial metrics.]"}

---
VERIFIED ACADEMIC REFERENCES VAULT (Cite ONLY from these sources in Harvard format):
${project.references.trim() || "[No references provided yet — do not invent citations.]"}

---
Write the complete "${section.title}" section now (~${effectiveTargetWords} words). Output clean Markdown without preamble.`;

  const maxTokens = Math.min(8192, Math.max(1500, Math.ceil(effectiveTargetWords * 2.2)));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        let finalContent = "";

        if (mode === "standard") {
          controller.enqueue(
            encoder.encode(
              sseEvent({
                type: "status",
                message: `Drafting "${section.title}" with ${selectedModel}...`,
              })
            )
          );

          const responseStream = anthropic.messages.stream({
            model: selectedModel,
            max_tokens: maxTokens,
            system: systemPrompt,
            messages: [{ role: "user", content: pass1UserPrompt }],
          });

          for await (const event of responseStream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              finalContent += event.delta.text;
              controller.enqueue(
                encoder.encode(
                  sseEvent({ type: "chunk", text: event.delta.text })
                )
              );
            }
          }
        } else {
          // 2-Step Pipeline: Pass 1 (Analytical Drafting) -> Pass 2 (Human-Cadence & Burstiness Rewriting)
          controller.enqueue(
            encoder.encode(
              sseEvent({
                type: "status",
                message: `Pass 1/2: Drafting analytical content grounded in Facts & References...`,
              })
            )
          );

          const pass1Response = await anthropic.messages.create({
            model: selectedModel,
            max_tokens: maxTokens,
            system: systemPrompt,
            messages: [{ role: "user", content: pass1UserPrompt }],
          });

          const pass1Draft = pass1Response.content
            .filter((block) => block.type === "text")
            .map((block) => block.text)
            .join("\n")
            .trim();

          if (!pass1Draft) {
            throw new Error("Pass 1 returned an empty draft.");
          }

          controller.enqueue(
            encoder.encode(
              sseEvent({
                type: "status",
                message:
                  "Pass 2/2: Rewriting for human cadence, burstiness & cliché removal...",
              })
            )
          );

          const pass2UserPrompt = `Rewrite the following postgraduate academic draft for "${section.title}" (target ~${effectiveTargetWords} words).
Preserve 100% of all factual figures, dates, company specifics, and Harvard in-text citations exactly as they appear in the draft.

--- PASS 1 DRAFT ---
${pass1Draft}
--- END DRAFT ---

Output ONLY the rewritten academic prose in Markdown.`;

          const pass2Stream = anthropic.messages.stream({
            model: selectedModel,
            max_tokens: maxTokens,
            system: humanizePrompt,
            messages: [{ role: "user", content: pass2UserPrompt }],
          });

          for await (const event of pass2Stream) {
            if (
              event.type === "content_block_delta" &&
              event.delta.type === "text_delta"
            ) {
              finalContent += event.delta.text;
              controller.enqueue(
                encoder.encode(
                  sseEvent({ type: "chunk", text: event.delta.text })
                )
              );
            }
          }
        }

        // Persist the generated content to SQLite immediately
        if (finalContent.trim()) {
          await prisma.section.update({
            where: { id: section.id },
            data: { content: finalContent },
          });
          await prisma.project.update({
            where: { id: project.id },
            data: { updatedAt: new Date() },
          });
        }

        controller.enqueue(encoder.encode(sseEvent({ type: "done" })));
        controller.close();
      } catch (error) {
        console.error("Generation pipeline error:", error);
        const message =
          error instanceof Error
            ? error.message
            : "Generation failed. Check your Anthropic API key and model access.";
        controller.enqueue(
          encoder.encode(sseEvent({ type: "error", message }))
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
