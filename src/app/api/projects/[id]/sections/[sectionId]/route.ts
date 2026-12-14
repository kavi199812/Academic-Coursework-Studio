import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const updateSectionSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().max(250000).optional(),
  targetWords: z.coerce.number().int().min(0).max(50000).optional(),
  instructions: z.string().max(4000).optional(),
  isReferenceList: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string; sectionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId, sectionId } = await context.params;
  const section = await prisma.section.findFirst({
    where: {
      id: sectionId,
      projectId,
      project: { userId: user.id },
    },
    select: { id: true },
  });

  if (!section) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateSectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid section data" },
        { status: 400 }
      );
    }

    const updated = await prisma.section.update({
      where: { id: sectionId },
      data: parsed.data,
    });

    await prisma.project.update({
      where: { id: projectId },
      data: { updatedAt: new Date() },
    });

    return NextResponse.json({ section: updated });
  } catch (error) {
    console.error("Update section error:", error);
    return NextResponse.json(
      { error: "Failed to save section." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string; sectionId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId, sectionId } = await context.params;
  const section = await prisma.section.findFirst({
    where: {
      id: sectionId,
      projectId,
      project: { userId: user.id },
    },
    select: { id: true },
  });

  if (!section) {
    return NextResponse.json({ error: "Section not found" }, { status: 404 });
  }

  await prisma.section.delete({ where: { id: sectionId } });
  return NextResponse.json({ ok: true });
}
