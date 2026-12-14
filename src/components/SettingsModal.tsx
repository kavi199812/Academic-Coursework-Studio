"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Key,
  Loader2,
  RotateCcw,
  Shield,
  Sliders,
  Trash2,
  X,
} from "lucide-react";

interface SettingsData {
  name: string;
  email: string;
  isAdmin: boolean;
  canUseDefaultKey: boolean;
  hasApiKey: boolean;
  maskedApiKey: string;
  defaultKeyAvailable: boolean;
  systemPrompt: string;
  humanizePrompt: string;
  defaultSystemPrompt: string;
  defaultHumanizePrompt: string;
}

interface ManagedUser {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  canUseDefaultKey: boolean;
  hasPersonalKey: boolean;
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated?: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  onUpdated,
}: SettingsModalProps) {
  const [tab, setTab] = useState<"api" | "prompts" | "admin">("api");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);

  const [name, setName] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [humanizePrompt, setHumanizePrompt] = useState("");
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError("");
    setSuccess("");
    setApiKeyInput("");
    setLoading(true);

    fetch("/api/settings", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
          return;
        }
        setSettings(data.settings);
        setManagedUsers(data.managedUsers || []);
        setName(data.settings.name || "");
        setSystemPrompt(data.settings.systemPrompt || "");
        setHumanizePrompt(data.settings.humanizePrompt || "");
      })
      .catch(() => setError("Failed to load settings."))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  async function handleSave(clearApiKey = false) {
    setError("");
    setSuccess("");
    setSaving(true);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          apiKey: clearApiKey ? undefined : apiKeyInput.trim() || undefined,
          clearApiKey,
          systemPrompt,
          humanizePrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings.");
        return;
      }

      setSettings((prev) =>
        prev
          ? {
              ...prev,
              name: data.name,
              hasApiKey: data.hasApiKey,
              maskedApiKey: data.maskedApiKey,
            }
          : prev
      );
      setApiKeyInput("");
      setSuccess(
        clearApiKey
          ? "Personal API key removed."
          : "Settings saved securely."
      );
      onUpdated?.();
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDefaultKey(userId: string, nextValue: boolean) {
    setTogglingUserId(userId);
    setError("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, canUseDefaultKey: nextValue }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update user permission.");
        return;
      }
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, canUseDefaultKey: nextValue } : u
        )
      );
    } catch {
      setError("Network error updating user.");
    } finally {
      setTogglingUserId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4">
      <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Account &amp; AI Settings
            </h2>
            <p className="text-xs text-slate-500">
              Manage your encrypted Anthropic API key and custom academic prompts
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-3 sm:px-6 bg-slate-50/70 gap-1 overflow-x-auto shrink-0">
          <button
            onClick={() => setTab("api")}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === "api"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Key className="h-4 w-4" />
            API Key &amp; Profile
          </button>
          <button
            onClick={() => setTab("prompts")}
            className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === "prompts"
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sliders className="h-4 w-4" />
            System Prompts
          </button>
          {settings?.isAdmin && (
            <button
              onClick={() => setTab("admin")}
              className={`flex items-center gap-1.5 sm:gap-2 px-3 py-2.5 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
                tab === "admin"
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Shield className="h-4 w-4" />
              Admin Access
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading settings...
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {error}
                </div>
              )}
              {success && (
                <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700 flex items-center gap-2">
                  <Check className="h-4 w-4" />
                  {success}
                </div>
              )}

              {tab === "api" && settings && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Student Display Name (appears on .docx Cover Page)
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          Personal Anthropic API Key
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Encrypted with AES-256-GCM before saving to SQLite.
                        </p>
                      </div>
                      {settings.hasApiKey ? (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                          Saved: {settings.maskedApiKey}
                        </span>
                      ) : (
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                          Not set
                        </span>
                      )}
                    </div>

                    <input
                      type="password"
                      value={apiKeyInput}
                      onChange={(e) => setApiKeyInput(e.target.value)}
                      placeholder={
                        settings.hasApiKey
                          ? "Enter a new sk-ant-... key to replace existing key"
                          : "sk-ant-api03-..."
                      }
                      className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    {settings.hasApiKey && (
                      <button
                        type="button"
                        onClick={() => handleSave(true)}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove saved personal key
                      </button>
                    )}
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-white">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-sm font-medium text-slate-900">
                          Shared Fallback API Key Status
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {settings.canUseDefaultKey || settings.isAdmin
                            ? settings.defaultKeyAvailable
                              ? "Enabled for your account. Used automatically if you don't set a personal key."
                              : "Enabled for your account, but DEFAULT_ANTHROPIC_API_KEY is not configured in server .env."
                            : "Not enabled for your account. Please enter your personal Anthropic API key above."}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-medium px-2.5 py-1 rounded-full shrink-0 ${
                          (settings.canUseDefaultKey || settings.isAdmin) &&
                          settings.defaultKeyAvailable
                            ? "bg-indigo-100 text-indigo-800"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {settings.canUseDefaultKey || settings.isAdmin
                          ? "Permitted"
                          : "Disabled"}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {tab === "prompts" && settings && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-medium text-slate-700">
                        Pass 1: Analytical Drafting System Prompt
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setSystemPrompt(settings.defaultSystemPrompt)
                        }
                        className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset Default
                      </button>
                    </div>
                    <textarea
                      rows={7}
                      value={systemPrompt}
                      onChange={(e) => setSystemPrompt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-medium text-slate-700">
                        Pass 2: Human-Cadence &amp; Burstiness Rewriting Prompt
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setHumanizePrompt(settings.defaultHumanizePrompt)
                        }
                        className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-700 font-medium"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset Default
                      </button>
                    </div>
                    <textarea
                      rows={7}
                      value={humanizePrompt}
                      onChange={(e) => setHumanizePrompt(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}

              {tab === "admin" && settings?.isAdmin && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Toggle whether each student account is permitted to use the
                    server&apos;s fallback{" "}
                    <code className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-800">
                      DEFAULT_ANTHROPIC_API_KEY
                    </code>
                    .
                  </p>
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full min-w-[420px] text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">User</th>
                          <th className="px-4 py-2.5 font-medium">Own Key</th>
                          <th className="px-4 py-2.5 font-medium text-right">
                            Allow Default Key
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {managedUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900 flex items-center gap-1.5">
                                {u.name}
                                {u.isAdmin && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700 font-semibold">
                                    ADMIN
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500">
                                {u.email}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {u.hasPersonalKey ? (
                                <span className="text-emerald-700 font-medium">
                                  Configured
                                </span>
                              ) : (
                                <span className="text-slate-400">None</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                disabled={togglingUserId === u.id}
                                onClick={() =>
                                  handleToggleDefaultKey(
                                    u.id,
                                    !u.canUseDefaultKey
                                  )
                                }
                                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                                  u.canUseDefaultKey
                                    ? "bg-indigo-600 text-white hover:bg-indigo-700"
                                    : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                }`}
                              >
                                {togglingUserId === u.id
                                  ? "..."
                                  : u.canUseDefaultKey
                                    ? "Enabled"
                                    : "Disabled"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {tab !== "admin" && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-200/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={saving || loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-sm"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Settings
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
