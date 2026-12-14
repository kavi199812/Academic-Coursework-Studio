import Link from "next/link";
import { redirect } from "next/navigation";
import {
  BookOpen,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
  Upload,
  ArrowRight,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-slate-50 via-white to-indigo-50/40">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <span className="font-semibold text-slate-900 tracking-tight block leading-none">
                Academic Coursework Studio
              </span>
              <span className="text-[11px] text-slate-500">
                Postgraduate Writing Workspace
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 px-2.5 sm:px-3 py-2 rounded-lg transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="text-xs sm:text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white px-3 sm:px-4 py-2 rounded-lg shadow-sm transition-colors whitespace-nowrap"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-12 sm:pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-medium mb-5">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            Built for 6,000-Word MBA &amp; Honours Case Studies
          </div>
          <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-tight max-w-3xl mx-auto">
            Structure, ground, and draft long-form academic coursework with precision.
          </h1>
          <p className="mt-4 sm:mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
            A dedicated 3-pane writing studio powered by Anthropic Claude. Ground every section in your verified facts and Harvard references, refine cadence paragraph-by-paragraph, and export university-formatted Word documents.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-6 py-3 rounded-xl shadow-sm transition-all"
            >
              Start Writing Free
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium px-6 py-3 rounded-xl transition-all"
            >
              Sign In to Workspace
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-24">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900">
                6,000-Word Case Study Preset
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Start immediately with 9 structured sections including Balanced Scorecard, McKinsey 7S, SWOT, PESTLE, and Porter&apos;s Five Forces.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900">
                2-Step Human-Cadence Pipeline
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Pass 1 drafts deeply analytical prose from your facts; Pass 2 rewrites for natural sentence burstiness while keeping 100% of figures and citations intact.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
                <Upload className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900">
                Facts &amp; Reference Vault
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Upload PDF or TXT case study documents straight into your Facts vault and keep verified Harvard references pinned beside your editor.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="h-10 w-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-4">
                <FileText className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-slate-900">
                University-Ready .docx Export
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                One-click export formatted to A4, 1-inch margins, Times New Roman 12pt, 1.5 line spacing, cover page, TOC placeholder, and reference list.
              </p>
            </div>
          </div>

          <div className="mt-10 bg-slate-900 text-slate-100 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="h-6 w-6 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-semibold text-white">
                  Private Multi-User Isolation &amp; Encrypted API Keys
                </h4>
                <p className="text-sm text-slate-300 mt-1">
                  Every student account is strictly isolated. Personal Anthropic API keys are encrypted at rest with AES-256-GCM.
                </p>
              </div>
            </div>
            <Link
              href="/register"
              className="shrink-0 bg-white text-slate-900 hover:bg-slate-100 font-medium text-sm px-4 py-2.5 rounded-lg transition-colors"
            >
              Get Started
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
