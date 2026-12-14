"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Download,
  FileText,
  FolderPlus,
  Layers,
  Loader2,
  LogOut,
  Plus,
  Settings,
  Trash2,
  X,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import SettingsModal from "./SettingsModal";
import { CASE_STUDY_6000_TEMPLATE } from "@/lib/templates";

export interface ProjectSummary {
  id: string;
  title: string;
  moduleCode: string;
  targetWords: number;
  wordCount: number;
  sectionCount: number;
  updatedAt: string;
}

interface DashboardClientProps {
  user: {
    name: string;
    email: string;
    isAdmin: boolean;
    hasApiKey: boolean;
    canUseDefaultKey: boolean;
  };
  initialProjects: ProjectSummary[];
}

export default function DashboardClient({
  user,
  initialProjects,
}: DashboardClientProps) {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>(initialProjects);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [moduleCode, setModuleCode] = useState("");
  const [targetWords, setTargetWords] = useState(6000);
  const [template, setTemplate] = useState<"case-study-6000" | "blank">(
    "case-study-6000"
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleCreateProject(e: FormEvent) {
    e.preventDefault();
    setCreateError("");
    setCreating(true);

    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, moduleCode, targetWords, template }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Failed to create project.");
        return;
      }

      router.push(`/project/${data.project.id}`);
    } catch {
      setCreateError("Network error while creating project.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteProject(projectId: string, projectTitle: string) {
    if (
      !window.confirm(
        `Delete "${projectTitle}"? This permanently removes all sections, facts, and references for this project.`
      )
    ) {
      return;
    }

    setDeletingId(projectId);
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
      }
    } finally {
      setDeletingId(null);
    }
  }

  const needsApiKeyWarning = !user.hasApiKey && !user.canUseDefaultKey;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="hidden sm:block">
              <span className="font-semibold text-slate-900 block leading-none">
                Academic Coursework Studio
              </span>
              <span className="text-[11px] text-slate-500">
                My Projects Dashboard
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="text-right hidden md:block mr-1">
              <div className="text-sm font-medium text-slate-900 leading-tight">
                {user.name}
              </div>
              <div className="text-xs text-slate-500">{user.email}</div>
            </div>

            <button
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
            >
              <Settings className="h-4 w-4 text-slate-500" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {needsApiKeyWarning && (
          <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-amber-900">
                  Add your Anthropic API key to enable Claude AI drafting
                </h3>
                <p className="text-xs text-amber-800 mt-0.5">
                  Your key is encrypted with AES-256-GCM and stored privately in
                  your account.
                </p>
              </div>
            </div>
            <button
              onClick={() => setSettingsOpen(true)}
              className="shrink-0 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors"
            >
              Configure API Key
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">My Projects</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage your long-form assignments, case studies, and reports.
            </p>
          </div>

          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2.5 rounded-xl text-sm shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
              <FolderPlus className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              No coursework projects yet
            </h2>
            <p className="text-sm text-slate-500 max-w-md mx-auto mt-1.5">
              Create your first project using the 6,000-word Case Study Template
              (Balanced Scorecard, McKinsey 7S, SWOT/PESTLE/Porter&apos;s) or a
              blank outline.
            </p>
            <button
              onClick={() => setCreateOpen(true)}
              className="mt-5 inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2.5 rounded-xl text-sm shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Create First Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((project) => {
              const pct = Math.min(
                100,
                Math.round(
                  (project.wordCount / Math.max(1, project.targetWords)) * 100
                )
              );

              return (
                <div
                  key={project.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-indigo-200 transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold">
                        {project.moduleCode || "COURSEWORK"}
                      </span>
                      <div className="flex items-center gap-1">
                        <a
                          href={`/api/projects/${project.id}/export`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          title="Export .docx"
                        >
                          <Download className="h-4 w-4" />
                        </a>
                        <button
                          onClick={() =>
                            handleDeleteProject(project.id, project.title)
                          }
                          disabled={deletingId === project.id}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete project"
                        >
                          {deletingId === project.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <Link
                      href={`/project/${project.id}`}
                      className="block mt-3 group"
                    >
                      <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-2">
                        {project.title}
                      </h3>
                    </Link>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                        <span>
                          <strong className="text-slate-900">
                            {project.wordCount.toLocaleString()}
                          </strong>{" "}
                          / {project.targetWords.toLocaleString()} words
                        </span>
                        <span className="font-medium text-indigo-600">
                          {pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      {project.sectionCount} sections
                    </span>
                    <Link
                      href={`/project/${project.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Open Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* New Project Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                Create New Project
              </h2>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="p-4 sm:p-6 space-y-5">
              {createError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Assignment / Case Study Title{" "}
                  <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Strategic Management Analysis of Tesla Inc."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Module Code
                  </label>
                  <input
                    type="text"
                    value={moduleCode}
                    onChange={(e) => setModuleCode(e.target.value)}
                    placeholder="e.g., MBA7042"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Overall Target Word Count
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    step={100}
                    value={targetWords}
                    onChange={(e) => setTargetWords(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Structure Template
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTemplate("case-study-6000");
                      setTargetWords(6000);
                    }}
                    className={`text-left p-4 rounded-xl border-2 transition-all ${
                      template === "case-study-6000"
                        ? "border-indigo-600 bg-indigo-50/50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                      <Layers className="h-4 w-4 text-indigo-600" />
                      Case Study Template (6,000 Words)
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">
                      Pre-loaded with 9 academic sections (Balanced Scorecard,
                      McKinsey 7S, SWOT/PESTLE/Porter&apos;s, Harvard Refs).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTemplate("blank")}
                    className={`text-left p-4 rounded-xl border-2 transition-all ${
                      template === "blank"
                        ? "border-indigo-600 bg-indigo-50/50"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                      <FileText className="h-4 w-4 text-slate-600" />
                      Blank Project
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">
                      Start with a clean slate (Introduction + Reference List)
                      and add your own custom sections.
                    </p>
                  </button>
                </div>

                {template === "case-study-6000" && (
                  <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    <div className="font-medium text-slate-800 mb-1">
                      Included Sections:
                    </div>
                    <ol className="list-decimal list-inside space-y-0.5">
                      {CASE_STUDY_6000_TEMPLATE.map((s) => (
                        <li key={s.title} className="truncate">
                          {s.title}{" "}
                          {s.targetWords > 0 && (
                            <span className="text-slate-400">
                              ({s.targetWords.toLocaleString()}w)
                            </span>
                          )}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-sm"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  {creating ? "Creating..." : "Create & Open Workspace"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onUpdated={() => router.refresh()}
      />
    </div>
  );
}
