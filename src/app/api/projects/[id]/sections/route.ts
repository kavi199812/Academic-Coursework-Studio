import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createSectionSchema = z.object({
  title: z.string().trim().min(1, "Section title is required").max(200),
  targetWords: z.coerce.number().int().min(0).max(50000).default(500),
  instructions: z.string().max(4000).optional().default(""),
  isReferenceList: z.boolean().optional().default(false),
});

const reorderSchema = z.object({
  sectionIds: z.array(z.string().min(1)).min(1),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: { sections: { select: { order: true } } },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = createSectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid section data" },
        { status: 400 }
      );
    }

    const maxOrder = project.sections.reduce(
      (max, s) => Math.max(max, s.order),
      -1
    );

    const section = await prisma.section.create({
      data: {
        projectId,
        title: parsed.data.title,
        targetWords: parsed.data.targetWords,
        instructions: parsed.data.instructions,
        isReferenceList: parsed.data.isReferenceList,
        order: maxOrder + 1,
      },
    });

    return NextResponse.json({ section }, { status: 201 });
  } catch (error) {
    console.error("Create section error:", error);
    return NextResponse.json(
      { error: "Failed to add section." },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: { id: true },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid section order payload" },
        { status: 400 }
      );
    }

    const { sectionIds } = parsed.data;

    await prisma.$transaction(
      sectionIds.map((sectionId, idx) =>
        prisma.section.updateMany({
          where: { id: sectionId, projectId },
          data: { order: idx },
        })
      )
    );

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Reorder sections error:", error);
    return NextResponse.json(
      { error: "Failed to reorder sections." },
      { status: 500 }
    );
  }
}
