'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Eye, EyeOff, KeyRound, Sparkles, Trash2, X } from 'lucide-react';
import { testGeminiKey } from '@/lib/ai/component-lookup-client';
import {
  DEFAULT_GEMINI_MODEL,
  SUGGESTED_GEMINI_MODELS,
  normalizeGeminiModelId,
} from '@/lib/ai/models';
import type { AiSettings } from '@/lib/ai/settings';

interface AiSettingsModalProps {
  isOpen: boolean;
  settings: AiSettings;
  onClose: () => void;
  onSave: (settings: AiSettings) => void;
  onClear: () => void;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({
  isOpen,
  settings,
  onClose,
  onSave,
  onClear,
}) => {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [modelId, setModelId] = useState(settings.modelId);
  const [remember, setRemember] = useState(settings.remember);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setApiKey(settings.apiKey);
    setModelId(normalizeGeminiModelId(settings.modelId));
    setRemember(settings.remember);
    setTestMessage(null);
    setError(null);
    setShowKey(false);
  }, [isOpen, settings.apiKey, settings.modelId, settings.remember]);

  if (!isOpen) return null;

  const handleTest = async () => {
    setTesting(true);
    setError(null);
    setTestMessage(null);
    try {
      await testGeminiKey({ apiKey, modelId, remember });
      setTestMessage('Connection verified.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Key verification failed.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    if (!apiKey.trim()) {
      setError('Enter a Gemini API key, or clear the saved key.');
      return;
    }
    onSave({ apiKey, modelId, remember });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl w-full max-w-lg text-sm text-slate-200">
        <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/40">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-violet-600/20 text-violet-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">AI Settings</h2>
              <p className="text-xs text-slate-400">Bring your own Gemini API key</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-4">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 flex gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] text-amber-100/85 leading-relaxed">
              Your key stays in this browser session. If you choose to remember it, it is stored in
              local browser storage only and is never saved in project files. Limit the key to the
              Gemini API and set a billing quota before using it. Google Search grounding needs a
              billed project; on a free key the lookup still runs without live sources and asks you
              to verify every field.
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-violet-400" />
              Gemini API Key
            </label>
            <div className="flex gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                className="flex-1 bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-2 text-white text-xs font-mono placeholder-slate-500 focus:outline-none focus:border-violet-500"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="px-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-slate-300">Model</label>
              <input
                type="text"
                list="gemini-model-suggestions"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                placeholder={DEFAULT_GEMINI_MODEL}
                className="bg-slate-950 border border-slate-700/80 rounded-lg px-3 py-2 text-white text-xs font-mono focus:outline-none focus:border-violet-500"
              />
              <datalist id="gemini-model-suggestions">
                {SUGGESTED_GEMINI_MODELS.map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.label} - {model.note}
                  </option>
                ))}
              </datalist>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Default: {DEFAULT_GEMINI_MODEL}. Gemini 2.5 models are no longer available to new
                API keys.
              </p>
            </div>

            <label className="flex items-end gap-2 pb-2 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="accent-violet-500"
              />
              Remember in this browser
            </label>
          </div>

          {testMessage && (
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              {testMessage}
            </div>
          )}
          {error && <div className="text-[11px] text-red-400">{error}</div>}

          <div className="flex items-center justify-between border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => {
                onClear();
                setApiKey('');
                setRemember(false);
                setTestMessage(null);
                setError(null);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800 transition text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear key
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTest}
                disabled={testing || !apiKey.trim()}
                className="px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition text-xs"
              >
                {testing ? 'Testing…' : 'Test'}
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold shadow-lg shadow-violet-600/20 transition"
              >
                Save settings
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
