import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { countWords } from "@/lib/templates";
import DashboardClient, { ProjectSummary } from "@/components/DashboardClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/api/auth/logout");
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

  const initialProjects: ProjectSummary[] = projects.map((p) => ({
    id: p.id,
    title: p.title,
    moduleCode: p.moduleCode,
    targetWords: p.targetWords,
    wordCount: p.sections
      .filter((s) => !s.isReferenceList)
      .reduce((sum, s) => sum + countWords(s.content), 0),
    sectionCount: p.sections.length,
    updatedAt: p.updatedAt.toISOString(),
  }));

  return (
    <DashboardClient
      user={{
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        hasApiKey: Boolean(user.encryptedApiKey),
        canUseDefaultKey: user.canUseDefaultKey,
      }}
      initialProjects={initialProjects}
    />
  );
}
