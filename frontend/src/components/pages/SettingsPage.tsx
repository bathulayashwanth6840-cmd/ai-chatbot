import { useState } from 'react';
import { Check, Save, Shield, Sparkles } from 'lucide-react';
import type { SystemStatus, WorkspaceSettings } from '../../types/support';

interface SettingsPageProps {
  settings: WorkspaceSettings;
  onSaveSettings: (updated: WorkspaceSettings) => void;
  status: SystemStatus | null;
}

export function SettingsPage({ settings, onSaveSettings, status }: SettingsPageProps) {
  const [form, setForm] = useState<WorkspaceSettings>(settings);
  const [saved, setSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white sm:text-2xl">Workspace & AI Settings</h1>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">
          Configure workspace identity, Groq inference model, and Hindsight memory retention rules.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="surface-card space-y-4 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Workspace & Profile</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Workspace Name
              </label>
              <input
                value={form.workspaceName}
                onChange={(e) => setForm({ ...form, workspaceName: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Active Agent Name
              </label>
              <input
                value={form.agentName}
                onChange={(e) => setForm({ ...form, agentName: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Agent Role</label>
              <input
                value={form.agentRole}
                onChange={(e) => setForm({ ...form, agentRole: e.target.value })}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Urgent SLA Threshold (Minutes)
              </label>
              <input
                type="number"
                min={5}
                max={240}
                value={form.slaAlertMinutes}
                onChange={(e) => setForm({ ...form, slaAlertMinutes: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="surface-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Sparkles className="h-4 w-4 text-blue-400" />
              Groq & Hindsight Configuration
            </h2>
            <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[11px] text-slate-300">
              Groq: {status?.groq_connected ? 'Connected' : 'Disconnected'} · Hindsight:{' '}
              {status?.hindsight_connected ? 'Connected' : 'Disconnected'} · DB:{' '}
              {status?.database_connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Groq Model</label>
            <select
              value={form.groqModel}
              onChange={(e) => setForm({ ...form, groqModel: e.target.value })}
              className="w-full rounded-xl border border-slate-800 bg-[#070d19] px-3.5 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="openai/gpt-oss-20b">openai/gpt-oss-20b</option>
              <option value="qwen/qwen3.8-27b">qwen/qwen3.8-27b</option>
              <option value="openai/gpt-oss-120b">openai/gpt-oss-120b</option>
              <option value="llama-3.3-70b-versatile">llama-3.3-70b-versatile</option>
            </select>
          </div>

          <div className="space-y-3 pt-1">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#081022] p-3.5 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-white">
                  Auto-recall Hindsight customer banks on ticket open
                </p>
                <p className="text-[11px] text-slate-400">
                  Fetch past worked/failed resolutions whenever a ticket loads.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.autoRecallEnabled}
                onChange={(e) => setForm({ ...form, autoRecallEnabled: e.target.checked })}
                className="h-4 w-4 accent-blue-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#081022] p-3.5 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-white">
                  Retain resolution feedback in organizational memory
                </p>
                <p className="text-[11px] text-slate-400">
                  Share anonymized fixes across all agents via <code className="text-cyan-300">supportiq-organization</code>.
                </p>
              </div>
              <input
                type="checkbox"
                checked={form.autoRetainFeedback}
                onChange={(e) => setForm({ ...form, autoRetainFeedback: e.target.checked })}
                className="h-4 w-4 accent-blue-500"
              />
            </label>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/10 p-3 text-xs text-blue-200">
            <Shield className="h-4 w-4 shrink-0 text-blue-400" />
            <span>
              API secrets (`GROQ_API_KEY` and `HINDSIGHT_API_KEY`) are stored safely on the
              FastAPI server in <code className="text-cyan-300">backend/.env</code>.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
              <Check className="h-4 w-4" />
              Settings saved
            </span>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-950/40 transition hover:from-blue-500 hover:to-indigo-500 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}
