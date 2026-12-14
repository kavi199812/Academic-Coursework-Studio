"use client";

import { useState, useRef, useEffect, useCallback, ChangeEvent } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  Eye,
  FileText,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  AlertCircle,
  BookMarked,
  Database,
} from "lucide-react";
import {
  CLAUDE_MODELS,
  ClaudeModelOption,
  DEFAULT_MODEL_ID,
} from "@/lib/prompts";
import { countWords } from "@/lib/templates";
import SettingsModal from "./SettingsModal";

export interface WorkspaceSection {
  id: string;
  title: string;
  content: string;
  targetWords: number;
  instructions: string;
  order: number;
  isReferenceList: boolean;
}

export interface WorkspaceProject {
  id: string;
  title: string;
  moduleCode: string;
  targetWords: number;
  facts: string;
  references: string;
  sections: WorkspaceSection[];
}

interface WorkspaceClientProps {
  initialProject: WorkspaceProject;
}

function renderSimpleMarkdown(md: string): string {
  const escaped = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const lines = escaped.split(/\r?\n/);
  const htmlParts: string[] = [];
  let inList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      continue;
    }

    const formatInline = (text: string) =>
      text
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");

    if (line.startsWith("### ")) {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      htmlParts.push(
        `<h3 class="text-base font-semibold text-slate-900 mt-5 mb-2">${formatInline(line.slice(4))}</h3>`
      );
    } else if (line.startsWith("## ")) {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      htmlParts.push(
        `<h2 class="text-lg font-bold text-slate-900 mt-6 mb-2">${formatInline(line.slice(3))}</h2>`
      );
    } else if (line.startsWith("# ")) {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      htmlParts.push(
        `<h1 class="text-xl font-bold text-slate-900 mt-6 mb-3">${formatInline(line.slice(2))}</h1>`
      );
    } else if (/^[-*]\s+/.test(line)) {
      if (!inList) {
        htmlParts.push('<ul class="list-disc pl-6 space-y-1.5 my-3">');
        inList = true;
      }
      htmlParts.push(
        `<li class="text-slate-800 leading-relaxed">${formatInline(line.replace(/^[-*]\s+/, ""))}</li>`
      );
    } else {
      if (inList) {
        htmlParts.push("</ul>");
        inList = false;
      }
      htmlParts.push(
        `<p class="text-slate-800 leading-7 mb-3.5 text-justify">${formatInline(line)}</p>`
      );
    }
  }

  if (inList) htmlParts.push("</ul>");
  return htmlParts.join("");
}

export default function WorkspaceClient({
  initialProject,
}: WorkspaceClientProps) {
  const [project, setProject] = useState<WorkspaceProject>(initialProject);
  const [sections, setSections] = useState<WorkspaceSection[]>(
    initialProject.sections
  );
  const [activeSectionId, setActiveSectionId] = useState<string>(
    initialProject.sections[0]?.id || ""
  );

  // Mobile responsive pane switcher & collapsible AI controls
  const [mobilePane, setMobilePane] = useState<"sections" | "editor" | "vault">(
    "editor"
  );
  const [mobileControlsOpen, setMobileControlsOpen] = useState(true);

  // Editor & Generation state
  const [availableModels, setAvailableModels] =
    useState<ClaudeModelOption[]>(CLAUDE_MODELS);
  const [model, setModel] = useState<string>(DEFAULT_MODEL_ID);
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [generating, setGenerating] = useState(false);
  const [generationStatus, setGenerationStatus] = useState("");
  const [errorBanner, setErrorBanner] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved">(
    "saved"
  );

  // Paragraph refiner state
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [selectionRange, setSelectionRange] = useState<{
    start: number;
    end: number;
    text: string;
  } | null>(null);
  const [refining, setRefining] = useState(false);

  // Add / Rename section state
  const [addingSection, setAddingSection] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [newSectionTarget, setNewSectionTarget] = useState(500);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Vault upload & modal state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Abort controller for streaming
  const abortControllerRef = useRef<AbortController | null>(null);

  // Debounce timers for auto-save
  const sectionSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const projectSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeSection =
    sections.find((s) => s.id === activeSectionId) || sections[0] || null;

  const totalBodyWords = sections
    .filter((s) => !s.isReferenceList)
    .reduce((sum, s) => sum + countWords(s.content), 0);

  const progressPct = Math.min(
    100,
    Math.round((totalBodyWords / Math.max(1, project.targetWords)) * 100)
  );

  // Fetch live active Claude models from user's Anthropic account
  const loadLiveModels = useCallback(() => {
    fetch("/api/models", { cache: "no-store", credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.models?.length > 0) {
          setAvailableModels(data.models);
          setModel((current) =>
            data.models.some((m: ClaudeModelOption) => m.id === current)
              ? current
              : data.models[0].id
          );
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadLiveModels();
  }, [loadLiveModels]);

  // Clear selection when switching sections
  useEffect(() => {
    setSelectionRange(null);
  }, [activeSectionId]);

  const persistSection = useCallback(
    async (
      sectionId: string,
      patch: Partial<
        Pick<
          WorkspaceSection,
          "title" | "content" | "targetWords" | "instructions"
        >
      >
    ) => {
      setSaveState("saving");
      try {
        const res = await fetch(
          `/api/projects/${project.id}/sections/${sectionId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          }
        );
        if (res.ok) {
          setSaveState("saved");
        } else {
          setSaveState("unsaved");
        }
      } catch {
        setSaveState("unsaved");
      }
    },
    [project.id]
  );

  const scheduleSectionSave = useCallback(
    (
      sectionId: string,
      patch: Partial<
        Pick<
          WorkspaceSection,
          "title" | "content" | "targetWords" | "instructions"
        >
      >
    ) => {
      setSaveState("unsaved");
      if (sectionSaveTimer.current) {
        clearTimeout(sectionSaveTimer.current);
      }
      sectionSaveTimer.current = setTimeout(() => {
        persistSection(sectionId, patch);
      }, 750);
    },
    [persistSection]
  );

  const persistProjectVault = useCallback(
    async (patch: Partial<Pick<WorkspaceProject, "facts" | "references">>) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/projects/${project.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        setSaveState(res.ok ? "saved" : "unsaved");
      } catch {
        setSaveState("unsaved");
      }
    },
    [project.id]
  );

  const scheduleProjectSave = useCallback(
    (patch: Partial<Pick<WorkspaceProject, "facts" | "references">>) => {
      setSaveState("unsaved");
      if (projectSaveTimer.current) {
        clearTimeout(projectSaveTimer.current);
      }
      projectSaveTimer.current = setTimeout(() => {
        persistProjectVault(patch);
      }, 750);
    },
    [persistProjectVault]
  );

  function updateActiveSectionField<
    K extends "title" | "content" | "targetWords" | "instructions",
  >(field: K, value: WorkspaceSection[K]) {
    if (!activeSection) return;
    const id = activeSection.id;
    setSections((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: value } : s))
    );
    scheduleSectionSave(id, { [field]: value });
  }

  function handleVaultChange(field: "facts" | "references", value: string) {
    setProject((prev) => ({ ...prev, [field]: value }));
    scheduleProjectSave({ [field]: value });
  }

  async function handleAddSection() {
    if (!newSectionTitle.trim()) return;
    setErrorBanner("");
    try {
      const res = await fetch(`/api/projects/${project.id}/sections`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newSectionTitle.trim(),
          targetWords: newSectionTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to add section.");
        return;
      }
      setSections((prev) => [...prev, data.section]);
      setActiveSectionId(data.section.id);
      setNewSectionTitle("");
      setNewSectionTarget(500);
      setAddingSection(false);
    } catch {
      setErrorBanner("Network error while adding section.");
    }
  }

  async function handleRenameSubmit(sectionId: string) {
    const trimmed = renameValue.trim();
    setRenamingId(null);
    if (!trimmed) return;
    setSections((prev) =>
      prev.map((s) => (s.id === sectionId ? { ...s, title: trimmed } : s))
    );
    await persistSection(sectionId, { title: trimmed });
  }

  async function handleDeleteSection(section: WorkspaceSection) {
    if (sections.length <= 1) {
      setErrorBanner("A project must have at least one section.");
      return;
    }
    if (!window.confirm(`Delete section "${section.title}"?`)) return;

    const res = await fetch(
      `/api/projects/${project.id}/sections/${section.id}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      const remaining = sections.filter((s) => s.id !== section.id);
      setSections(remaining);
      if (activeSectionId === section.id) {
        setActiveSectionId(remaining[0]?.id || "");
      }
    }
  }

  async function handleMoveSection(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sections.length) return;

    const reordered = [...sections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    const withOrder = reordered.map((s, idx) => ({ ...s, order: idx }));
    setSections(withOrder);

    await fetch(`/api/projects/${project.id}/sections`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionIds: withOrder.map((s) => s.id) }),
    });
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    setUploadingFile(true);
    setErrorBanner("");
    setUploadSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to extract text from file.");
        return;
      }

      const divider = project.facts.trim()
        ? `\n\n--- Extracted from ${data.fileName} ---\n`
        : `--- Extracted from ${data.fileName} ---\n`;
      const nextFacts = `${project.facts}${divider}${data.text}`;

      setProject((prev) => ({ ...prev, facts: nextFacts }));
      await persistProjectVault({ facts: nextFacts });
      setUploadSuccess(
        `Extracted ${data.characters.toLocaleString()} chars from ${data.fileName}`
      );
      setTimeout(() => setUploadSuccess(""), 5000);
    } catch {
      setErrorBanner("Network error during file upload.");
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleSyncReferences() {
    const refSection = sections.find((s) => s.isReferenceList);
    if (!refSection) {
      setErrorBanner("No Reference List section found in this project.");
      return;
    }
    if (!project.references.trim()) {
      setErrorBanner("Add references in the Academic References vault first.");
      return;
    }
    setSections((prev) =>
      prev.map((s) =>
        s.id === refSection.id ? { ...s, content: project.references } : s
      )
    );
    await persistSection(refSection.id, { content: project.references });
    setActiveSectionId(refSection.id);
  }

  async function handleGenerate(mode: "standard" | "humanize") {
    if (!activeSection || generating) return;

    setErrorBanner("");
    setGenerating(true);
    setEditorMode("write");
    setSelectionRange(null);
    setGenerationStatus(
      mode === "humanize"
        ? "Pass 1/2: Drafting rigorous analytical content..."
        : "Connecting to Claude..."
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Ensure latest facts, references, and instructions are saved first
    const targetSectionId = activeSection.id;

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          projectId: project.id,
          sectionId: targetSectionId,
          model,
          mode,
          instructions: activeSection.instructions,
          targetWords: activeSection.targetWords,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setErrorBanner(
          errData.error || "Generation failed. Check your API key in Settings."
        );
        return;
      }

      if (!res.body) {
        setErrorBanner("Streaming response unavailable.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      let accumulatedText = "";
      let startedStreaming = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        sseBuffer += decoder.decode(value, { stream: true });
        const events = sseBuffer.split("\n\n");
        sseBuffer = events.pop() || "";

        for (const rawEvent of events) {
          const dataLine = rawEvent
            .split("\n")
            .find((line) => line.startsWith("data: "));
          if (!dataLine) continue;

          try {
            const payload = JSON.parse(dataLine.slice(6));
            if (payload.type === "status") {
              setGenerationStatus(payload.message);
            } else if (payload.type === "chunk" && typeof payload.text === "string") {
              if (!startedStreaming) {
                startedStreaming = true;
                accumulatedText = "";
              }
              accumulatedText += payload.text;
              setSections((prev) =>
                prev.map((s) =>
                  s.id === targetSectionId
                    ? { ...s, content: accumulatedText }
                    : s
                )
              );
            } else if (payload.type === "error") {
              setErrorBanner(payload.message || "Claude generation error.");
            } else if (payload.type === "done") {
              setSaveState("saved");
            }
          } catch {
            // ignore malformed SSE chunk
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setErrorBanner("Connection interrupted during generation.");
      }
    } finally {
      setGenerating(false);
      setGenerationStatus("");
      abortControllerRef.current = null;
    }
  }

  function handleStopGeneration() {
    abortControllerRef.current?.abort();
  }

  function handleEditorSelect() {
    const el = textareaRef.current;
    if (!el || generating || refining) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (end - start >= 15) {
      const selected = el.value.slice(start, end).trim();
      if (selected.length >= 15) {
        setSelectionRange({ start, end, text: el.value.slice(start, end) });
        return;
      }
    }
    setSelectionRange(null);
  }

  async function handleRefineSelection() {
    if (!activeSection || !selectionRange || refining) return;
    setRefining(true);
    setErrorBanner("");

    try {
      const res = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: project.id,
          selectedText: selectionRange.text,
          sectionTitle: activeSection.title,
          model,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Failed to refine selection.");
        return;
      }

      const before = activeSection.content.slice(0, selectionRange.start);
      const after = activeSection.content.slice(selectionRange.end);
      const updatedContent = `${before}${data.refinedText}${after}`;

      setSections((prev) =>
        prev.map((s) =>
          s.id === activeSection.id ? { ...s, content: updatedContent } : s
        )
      );
      setSelectionRange(null);
      await persistSection(activeSection.id, { content: updatedContent });
    } catch {
      setErrorBanner("Network error while refining paragraph.");
    } finally {
      setRefining(false);
    }
  }

  return (
    <div className="h-[100dvh] flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Workspace Header */}
      <header className="h-14 bg-white border-b border-slate-200 px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/dashboard"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            title="Back to My Projects"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="h-7 w-7 rounded-md bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold text-slate-900 truncate">
                {project.title}
              </h1>
              {project.moduleCode && (
                <span className="hidden sm:inline-flex text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 shrink-0">
                  {project.moduleCode}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden md:inline-flex items-center gap-1 text-xs text-slate-500 mr-1">
            {saveState === "saving" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                Saving...
              </>
            ) : saveState === "saved" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Saved
              </>
            ) : (
              <span className="text-amber-600">Unsaved changes</span>
            )}
          </span>

          <a
            href={`/api/projects/${project.id}/export`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export Full Report (.docx)</span>
            <span className="sm:hidden">.docx</span>
          </a>

          <button
            onClick={() => setSettingsOpen(true)}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors"
            title="Account & API Key Settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Pane Switcher */}
      <div className="lg:hidden grid grid-cols-3 border-b border-slate-200 bg-white text-xs font-medium shrink-0">
        <button
          onClick={() => setMobilePane("sections")}
          className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
            mobilePane === "sections"
              ? "border-indigo-600 text-indigo-600 bg-indigo-50/40"
              : "border-transparent text-slate-600"
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          <span>Sections ({sections.length})</span>
        </button>
        <button
          onClick={() => setMobilePane("editor")}
          className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
            mobilePane === "editor"
              ? "border-indigo-600 text-indigo-600 bg-indigo-50/40"
              : "border-transparent text-slate-600"
          }`}
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Editor</span>
        </button>
        <button
          onClick={() => setMobilePane("vault")}
          className={`flex items-center justify-center gap-1.5 py-3 border-b-2 transition-colors ${
            mobilePane === "vault"
              ? "border-indigo-600 text-indigo-600 bg-indigo-50/40"
              : "border-transparent text-slate-600"
          }`}
        >
          <Database className="h-3.5 w-3.5" />
          <span>Facts &amp; Refs</span>
        </button>
      </div>

      {/* Main 3-Pane Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT SIDEBAR: Section & Word Count Manager */}
        <aside
          className={`${
            mobilePane === "sections" ? "flex" : "hidden"
          } lg:flex flex-col w-full lg:w-72 xl:w-80 bg-white border-r border-slate-200 shrink-0 overflow-hidden`}
        >
          {/* Overall Word Count Progress */}
          <div className="p-4 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-700">
                Total Word Count
              </span>
              <span className="font-semibold text-indigo-600">
                {progressPct}%
              </span>
            </div>
            <div className="text-lg font-bold text-slate-900">
              {totalBodyWords.toLocaleString()}{" "}
              <span className="text-xs font-normal text-slate-500">
                / {project.targetWords.toLocaleString()} target
              </span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
              <div
                className={`h-full rounded-full transition-all ${
                  progressPct >= 95 ? "bg-emerald-500" : "bg-indigo-600"
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Section List */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-1">
            {sections.map((section, idx) => {
              const words = countWords(section.content);
              const isActive = section.id === activeSection?.id;

              return (
                <div
                  key={section.id}
                  onClick={() => {
                    setActiveSectionId(section.id);
                    setMobilePane("editor");
                  }}
                  className={`group rounded-xl p-2.5 cursor-pointer border transition-all ${
                    isActive
                      ? "bg-indigo-50/80 border-indigo-200 shadow-2xs"
                      : "bg-white border-transparent hover:bg-slate-50 hover:border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {renamingId === section.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={renameValue}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={() => handleRenameSubmit(section.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              handleRenameSubmit(section.id);
                            } else if (e.key === "Escape") {
                              setRenamingId(null);
                            }
                          }}
                          className="w-full text-xs font-medium px-2 py-1 rounded border border-indigo-400 bg-white focus:outline-none"
                        />
                      ) : (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                            {idx + 1}.
                          </span>
                          <span
                            className={`text-xs font-medium leading-snug line-clamp-2 ${
                              isActive ? "text-indigo-950" : "text-slate-800"
                            }`}
                          >
                            {section.title}
                          </span>
                        </div>
                      )}

                      <div className="mt-1.5 flex items-center gap-2 pl-4">
                        {section.isReferenceList ? (
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-medium">
                            Reference Tracker
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            <strong
                              className={
                                words >= section.targetWords &&
                                section.targetWords > 0
                                  ? "text-emerald-600"
                                  : "text-slate-700"
                              }
                            >
                              {words.toLocaleString()}
                            </strong>
                            {section.targetWords > 0 &&
                              ` / ${section.targetWords.toLocaleString()}w`}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Section Actions */}
                    <div
                      className="flex items-center gap-0.5 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleMoveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => handleMoveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => {
                          setRenamingId(section.id);
                          setRenameValue(section.title);
                        }}
                        className="p-1 rounded hover:bg-slate-200/70 text-slate-400 hover:text-slate-700"
                        title="Rename section"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => handleDeleteSection(section)}
                        className="p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-600"
                        title="Delete section"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Add Section Footer */}
          <div className="p-3 border-t border-slate-200 bg-slate-50/70">
            {addingSection ? (
              <div className="space-y-2">
                <input
                  type="text"
                  autoFocus
                  value={newSectionTitle}
                  onChange={(e) => setNewSectionTitle(e.target.value)}
                  placeholder="Section title..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={newSectionTarget}
                    onChange={(e) => setNewSectionTarget(Number(e.target.value))}
                    className="w-24 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Target words"
                  />
                  <button
                    onClick={handleAddSection}
                    className="flex-1 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium"
                  >
                    Add
                  </button>
                  <button
                    onClick={() => setAddingSection(false)}
                    className="px-2.5 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setAddingSection(true)}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/50 text-xs font-medium text-slate-600 hover:text-indigo-700 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Section
              </button>
            )}
          </div>
        </aside>

        {/* CENTER PANE: Rich Editor & 2-Step Generation Controls */}
        <main
          className={`${
            mobilePane === "editor" ? "flex" : "hidden"
          } lg:flex flex-col flex-1 min-w-0 bg-slate-50 overflow-y-auto lg:overflow-hidden`}
        >
          {activeSection ? (
            <>
              {/* Section Controls & Generation Bar */}
              <div className="bg-white border-b border-slate-200 p-3 sm:p-4 space-y-2.5 sm:space-y-3 shrink-0">
                {errorBanner && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span className="break-words">{errorBanner}</span>
                    </div>
                    <button
                      onClick={() => setErrorBanner("")}
                      className="text-red-500 hover:text-red-800 font-medium shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateActiveSectionField("title", e.target.value)
                    }
                    className="flex-1 min-w-0 text-sm sm:text-base font-semibold text-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    placeholder="Section Title"
                  />

                  <button
                    type="button"
                    onClick={() => setMobileControlsOpen((v) => !v)}
                    className="lg:hidden inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 shrink-0"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                    <span>AI</span>
                    {mobileControlsOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                    <label className="text-xs text-slate-500">Target:</label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      step={50}
                      value={activeSection.targetWords}
                      onChange={(e) =>
                        updateActiveSectionField(
                          "targetWords",
                          Number(e.target.value)
                        )
                      }
                      className="w-24 px-2.5 py-1.5 text-xs font-medium text-slate-800 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <span className="text-xs text-slate-500">words</span>
                  </div>
                </div>

                <div
                  className={`${
                    mobileControlsOpen ? "block" : "hidden"
                  } lg:block space-y-2.5`}
                >
                  <div className="flex sm:hidden items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs text-slate-500">Target:</label>
                      <input
                        type="number"
                        min={0}
                        max={50000}
                        step={50}
                        value={activeSection.targetWords}
                        onChange={(e) =>
                          updateActiveSectionField(
                            "targetWords",
                            Number(e.target.value)
                          )
                        }
                        className="w-20 px-2 py-1 text-xs font-medium text-slate-800 rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <span className="text-xs text-slate-500">words</span>
                    </div>

                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setEditorMode("write")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          editorMode === "write"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Edit3 className="h-3 w-3" />
                        Write
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorMode("preview")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          editorMode === "preview"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                    </div>
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      value={activeSection.instructions}
                      onChange={(e) =>
                        updateActiveSectionField("instructions", e.target.value)
                      }
                      placeholder="Section-specific instructions for Claude (e.g., frameworks to apply, arguments to emphasize, specific facts to connect)..."
                      className="w-full px-3 py-2 text-xs text-slate-700 bg-slate-50 rounded-lg border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                    />
                  </div>

                  {/* Model Selector + Generate Buttons */}
                  <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
                      <select
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        disabled={generating}
                        className="w-full sm:w-auto max-w-full text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      >
                        {availableModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>

                      {!generating ? (
                        <div className="grid grid-cols-1 sm:flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleGenerate("standard")}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors"
                          >
                            <FileText className="h-3.5 w-3.5 text-slate-500" />
                            Generate (Standard)
                          </button>

                          <button
                            type="button"
                            onClick={() => handleGenerate("humanize")}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-xs transition-colors"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Generate &amp; Auto-Humanize (2-Step)
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStopGeneration}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
                        >
                          <Square className="h-3 w-3 fill-current" />
                          Stop
                        </button>
                      )}
                    </div>

                    {/* Write / Preview Toggle (Desktop/Tablet) */}
                    <div className="hidden sm:inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setEditorMode("write")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          editorMode === "write"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Edit3 className="h-3 w-3" />
                        Write
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorMode("preview")}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                          editorMode === "preview"
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        Preview
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Streaming Pipeline Status */}
                {generating && generationStatus && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-medium text-indigo-800">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span>{generationStatus}</span>
                  </div>
                )}
              </div>

              {/* Floating Paragraph-Level Refiner Bar */}
              {selectionRange && editorMode === "write" && (
                <div className="mx-3 sm:mx-4 mt-3 px-3.5 py-2.5 rounded-xl bg-slate-900 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
                  <div className="text-xs">
                    <span className="font-semibold text-indigo-300">
                      {countWords(selectionRange.text)} words selected
                    </span>{" "}
                    <span className="text-slate-300 hidden sm:inline">
                      — Rewrite cadence while keeping all facts &amp; citations
                      verbatim
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectionRange(null)}
                      className="text-xs text-slate-400 hover:text-white px-2 py-1"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleRefineSelection}
                      disabled={refining}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                    >
                      {refining ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Wand2 className="h-3.5 w-3.5" />
                      )}
                      {refining
                        ? "Refining..."
                        : "Refine / Humanize Selection"}
                    </button>
                  </div>
                </div>
              )}

              {/* Main Editor / Preview Surface */}
              <div className="flex-1 lg:overflow-y-auto p-3 sm:p-4">
                <div className="max-w-4xl mx-auto min-h-[380px] lg:min-h-0 lg:h-full flex flex-col bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
                  {editorMode === "write" ? (
                    <textarea
                      ref={textareaRef}
                      value={activeSection.content}
                      onChange={(e) =>
                        updateActiveSectionField("content", e.target.value)
                      }
                      onSelect={handleEditorSelect}
                      onMouseUp={handleEditorSelect}
                      onKeyUp={handleEditorSelect}
                      placeholder="Start writing your academic section here, or click 'Generate & Auto-Humanize (2-Step)' above. Highlight any paragraph to refine its cadence..."
                      className="flex-1 w-full min-h-[340px] lg:min-h-0 p-4 sm:p-6 text-[15px] font-serif leading-7 text-slate-800 focus:outline-none resize-none"
                    />
                  ) : (
                    <div
                      className="flex-1 p-4 sm:p-6 overflow-y-auto font-serif text-[15px]"
                      dangerouslySetInnerHTML={{
                        __html: activeSection.content.trim()
                          ? renderSimpleMarkdown(activeSection.content)
                          : '<p class="text-slate-400 italic">No content in this section yet.</p>',
                      }}
                    />
                  )}

                  {/* Editor Footer Status */}
                  <div className="px-4 sm:px-5 py-2 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Section words:{" "}
                      <strong className="text-slate-800">
                        {countWords(activeSection.content).toLocaleString()}
                      </strong>
                      {activeSection.targetWords > 0 &&
                        ` / ${activeSection.targetWords.toLocaleString()}`}
                    </span>
                    <span className="hidden sm:inline">
                      Tip: Highlight any paragraph to open the floating Refiner
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
              Select or create a section from the left sidebar.
            </div>
          )}
        </main>

        {/* RIGHT SIDEBAR: Context, Data & Reference Vault */}
        <aside
          className={`${
            mobilePane === "vault" ? "flex" : "hidden"
          } lg:flex flex-col w-full lg:w-80 xl:w-96 bg-white border-l border-slate-200 shrink-0 overflow-y-auto lg:overflow-hidden`}
        >
          {/* Facts & Data Box */}
          <div className="min-h-[280px] lg:min-h-0 flex-1 flex flex-col border-b border-slate-200">
            <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Database className="h-4 w-4 text-indigo-600" />
                <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
                  Facts &amp; Data Vault
                </h2>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,application/pdf,text/plain"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-300 hover:border-indigo-400 hover:text-indigo-700 text-[11px] font-medium text-slate-700 transition-colors"
                >
                  {uploadingFile ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Upload className="h-3 w-3" />
                  )}
                  {uploadingFile ? "Parsing..." : "Upload PDF/TXT"}
                </button>
              </div>
            </div>

            {uploadSuccess && (
              <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 text-[11px] text-emerald-700 flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{uploadSuccess}</span>
              </div>
            )}

            <textarea
              value={project.facts}
              onChange={(e) => handleVaultChange("facts", e.target.value)}
              placeholder="Paste verified company data, financial figures, annual report metrics, dates, or upload a PDF/TXT case brief above. Claude will strictly ground all factual claims here."
              className="flex-1 w-full p-3.5 text-xs leading-relaxed text-slate-700 focus:outline-none resize-none"
            />
            <div className="px-3.5 py-1.5 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-400 flex justify-between">
              <span>Auto-saved per project</span>
              <span>{countWords(project.facts).toLocaleString()} words</span>
            </div>
          </div>

          {/* Academic References Box */}
          <div className="min-h-[280px] lg:min-h-0 flex-1 flex flex-col">
            <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BookMarked className="h-4 w-4 text-amber-600" />
                <h2 className="text-xs font-semibold text-slate-900 uppercase tracking-wide">
                  Academic References
                </h2>
              </div>

              <button
                type="button"
                onClick={handleSyncReferences}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 transition-colors"
                title="Copy these references into the Harvard Reference List section"
              >
                <Copy className="h-3 w-3" />
                Sync to List
              </button>
            </div>

            <textarea
              value={project.references}
              onChange={(e) => handleVaultChange("references", e.target.value)}
              placeholder="Paste verified Harvard-style references (one per line), e.g.:&#10;Kaplan, R.S. and Norton, D.P. (1996) The Balanced Scorecard: Translating Strategy into Action. Boston: Harvard Business School Press.&#10;Porter, M.E. (2008) 'The five competitive forces that shape strategy', Harvard Business Review, 86(1), pp. 78–93."
              className="flex-1 w-full p-3.5 text-xs leading-relaxed text-slate-700 focus:outline-none resize-none"
            />
            <div className="px-3.5 py-1.5 border-t border-slate-100 bg-slate-50/50 text-[11px] text-slate-400 flex justify-between">
              <span>Harvard citation source vault</span>
              <span>
                {
                  project.references
                    .split("\n")
                    .map((l) => l.trim())
                    .filter(Boolean).length
                }{" "}
                entries
              </span>
            </div>
          </div>
        </aside>
      </div>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onUpdated={loadLiveModels}
      />
    </div>
  );
}
