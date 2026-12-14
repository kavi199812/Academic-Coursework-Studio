import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import WorkspaceClient from "@/components/WorkspaceClient";

export const dynamic = "force-dynamic";

export default async function ProjectWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/api/auth/logout");
  }

  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: { id, userId: user.id },
    include: {
      sections: {
        orderBy: { order: "asc" },
      },
    },
  });

  if (!project) {
    notFound();
  }

  return (
    <WorkspaceClient
      initialProject={{
        id: project.id,
        title: project.title,
        moduleCode: project.moduleCode,
        targetWords: project.targetWords,
        facts: project.facts,
        references: project.references,
        sections: project.sections.map((s) => ({
          id: s.id,
          title: s.title,
          content: s.content,
          targetWords: s.targetWords,
          instructions: s.instructions,
          order: s.order,
          isReferenceList: s.isReferenceList,
        })),
      }}
    />
  );
}
