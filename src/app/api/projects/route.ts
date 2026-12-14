import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  BLANK_PROJECT_TEMPLATE,
  CASE_STUDY_6000_TEMPLATE,
  countWords,
} from "@/lib/templates";

export const dynamic = "force-dynamic";

const createProjectSchema = z.object({
  title: z.string().trim().min(2, "Project title is required").max(200),
  moduleCode: z.string().trim().max(50).optional().default(""),
  targetWords: z.coerce.number().int().min(100).max(100000).default(6000),
  template: z.enum(["case-study-6000", "blank"]).default("case-study-6000"),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      sections: {
        select: {
          id: true,
          content: true,
          isReferenceList: true,
        },
      },
    },
  });

  const formatted = projects.map((p) => {
    const wordCount = p.sections
      .filter((s) => !s.isReferenceList)
      .reduce((sum, s) => sum + countWords(s.content), 0);

    return {
      id: p.id,
      title: p.title,
      moduleCode: p.moduleCode,
      targetWords: p.targetWords,
      wordCount,
      sectionCount: p.sections.length,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  return NextResponse.json({ projects: formatted });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid project data" },
        { status: 400 }
      );
    }

    const { title, moduleCode, targetWords, template } = parsed.data;
    const sectionTemplates =
      template === "case-study-6000"
        ? CASE_STUDY_6000_TEMPLATE
        : BLANK_PROJECT_TEMPLATE;

    const project = await prisma.project.create({
      data: {
        userId: user.id,
        title,
        moduleCode,
        targetWords,
        sections: {
          create: sectionTemplates.map((s, idx) => ({
            title: s.title,
            targetWords: s.targetWords,
            instructions: s.instructions,
            isReferenceList: Boolean(s.isReferenceList),
            order: idx,
          })),
        },
      },
      include: {
        sections: {
          orderBy: { order: "asc" },
        },
      },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error("Create project error:", error);
    return NextResponse.json(
      { error: "Failed to create project." },
      { status: 500 }
    );
  }
}
