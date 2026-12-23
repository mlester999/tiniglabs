import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BookA,
  Check,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { GlossaryEntry } from "../types";

export const PronunciationGlossaryCard: React.FC = () => {
  const [entries, setEntries] = useState<GlossaryEntry[]>([]);
  const [presets, setPresets] = useState<Array<Omit<GlossaryEntry, "id">>>([]);
  const [newTerm, setNewTerm] = useState("");
  const [newSpoken, setNewSpoken] = useState("");
  const [newNote, setNewNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [testInput, setTestInput] = useState(
    "Ayon sa DOTr at DPWH noong 2026, may ₱1.5B budget para sa EDSA at PAGASA!",
  );
  const [testSpoken, setTestSpoken] = useState("");

  useEffect(() => {
    api
      .getGlossary()
      .then((res) => {
        setEntries(res.entries);
        setPresets(res.presets);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const t = window.setTimeout(() => {
      if (!testInput.trim()) {
        setTestSpoken("");
        return;
      }
      api
        .previewGlossary(testInput, entries)
        .then((res) => {
          if (active) setTestSpoken(res.spoken);
        })
        .catch(() => {});
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [testInput, entries]);

  const persist = async (nextList: Array<Partial<GlossaryEntry>>, label: string) => {
    setSaving(true);
    try {
      const res = await api.saveGlossary(nextList);
      setEntries(res.entries);
      setSavedNotice(label);
      window.setTimeout(() => setSavedNotice(null), 2000);
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTerm.trim() || !newSpoken.trim()) return;
    const next = [
      {
        term: newTerm.trim(),
        spoken: newSpoken.trim(),
        note: newNote.trim() || undefined,
        enabled: true,
        wholeWord: true,
        matchCase: false,
      },
      ...entries,
    ];
    setNewTerm("");
    setNewSpoken("");
    setNewNote("");
    await persist(next, "Rule saved!");
  };

  const handleLoadPresets = async () => {
    const existingTerms = new Set(entries.map((e) => e.term.toLowerCase()));
    const toAdd = presets.filter((p) => !existingTerms.has(p.term.toLowerCase()));
    if (toAdd.length === 0) {
      setSavedNotice("All Filipino creator presets are already loaded.");
      window.setTimeout(() => setSavedNotice(null), 2000);
      return;
    }
    await persist([...entries, ...toAdd], `Loaded ${toAdd.length} Filipino presets!`);
  };

  const handleToggle = async (id: string) => {
    const next = entries.map((e) => (e.id === id ? { ...e, enabled: !e.enabled } : e));
    await persist(next, "Updated rule.");
  };

  const handleRemove = async (id: string) => {
    const next = entries.filter((e) => e.id !== id);
    await persist(next, "Removed rule.");
  };

  return (
    <div className="rounded-2xl surface-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookA className="w-4 h-4 text-[#C84B31] shrink-0" />
            <h2 className="text-sm font-semibold text-[#171614]">
              Filipino &amp; Taglish Pronunciation Glossary
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-[#F3EFE7] border border-[#E3DDD2] text-[10.5px] font-mono font-semibold text-[#171614]">
              {entries.filter((e) => e.enabled).length} active
            </span>
          </div>
          <p className="text-xs text-stone-600 leading-relaxed max-w-2xl">
            Teach TinigLabs how to pronounce recurring acronyms, politician names, brands, or slang
            (like <code className="font-mono text-[#171614]">DOTr</code> or{" "}
            <code className="font-mono text-[#171614]">DPWH</code>). Your audio uses the spoken
            spelling while CapCut <code className="font-mono text-[#171614]">.srt</code> captions
            keep the clean original spelling.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadPresets}
          disabled={saving}
          className="btn-press h-8 px-3 rounded-lg bg-[#F3EFE7] hover:bg-[#171614] hover:text-white border border-[#DCD5C8] text-xs font-semibold text-[#171614] inline-flex items-center gap-1.5 whitespace-nowrap transition cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#C84B31]" />
          <span>Load PH Creator Presets ({presets.length || 10})</span>
        </button>
      </div>

      {savedNotice && (
        <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 inline-flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* Add New Rule Form */}
      <form
        onSubmit={handleAdd}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-[#FAF8F4] border border-[#E7E1D6]"
      >
        <input
          type="text"
          value={newTerm}
          onChange={(e) => setNewTerm(e.target.value)}
          placeholder="Written word (e.g. DOTr)"
          className="sm:col-span-3 h-9 rounded-lg bg-white border border-[#DCD5C8] px-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
        />
        <input
          type="text"
          value={newSpoken}
          onChange={(e) => setNewSpoken(e.target.value)}
          placeholder="Pronounced as (e.g. D O T R)"
          className="sm:col-span-4 h-9 rounded-lg bg-white border border-[#DCD5C8] px-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
        />
        <input
          type="text"
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="Optional note (e.g. Agency)"
          className="sm:col-span-3 h-9 rounded-lg bg-white border border-[#DCD5C8] px-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
        />
        <button
          type="submit"
          disabled={saving || !newTerm.trim() || !newSpoken.trim()}
          className="sm:col-span-2 btn-press h-9 px-3 rounded-lg bg-[#171614] hover:bg-[#C84B31] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </form>

      {/* Active Rules List */}
      {entries.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className={`px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition ${
                entry.enabled
                  ? "bg-white border-[#E3DDD2]"
                  : "bg-[#FAF8F4] border-[#ECE6DB] opacity-60"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={entry.enabled}
                  onChange={() => handleToggle(entry.id)}
                  className="accent-[#C84B31] cursor-pointer shrink-0"
                  aria-label={`Enable ${entry.term}`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-[#F3EFE7] border border-[#E3DDD2] font-mono font-semibold text-[#171614] break-all">
                      {entry.term}
                    </span>
                    <ArrowRight className="w-3 h-3 text-stone-400 shrink-0" />
                    <span className="font-medium text-[#C84B31] break-words min-w-0">{entry.spoken}</span>
                  </div>
                  {entry.note && (
                    <div className="text-[10.5px] text-stone-400 truncate mt-0.5">{entry.note}</div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleRemove(entry.id)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                title={`Remove ${entry.term}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[#DCD5C8] bg-[#FAF8F4] px-4 py-4 text-center text-xs text-stone-500">
          No custom pronunciation rules yet. Add your first term above or click{" "}
          <strong className="text-[#171614]">Load PH Creator Presets</strong>.
        </div>
      )}

      {/* Live Speech Normalizer Preview */}
      <div className="rounded-xl bg-[#FAF8F4] border border-[#E7E1D6] p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[10.5px] font-mono uppercase tracking-[0.1em] sm:tracking-[0.12em] font-semibold text-stone-500">
            Live Spoken Preview (Audio vs. Original Captions)
          </span>
          <span className="text-[10.5px] font-mono text-emerald-700 font-semibold">
            Auto-handles ₱1.5B, PHP, %, &amp; Years
          </span>
        </div>
        <input
          type="text"
          value={testInput}
          onChange={(e) => setTestInput(e.target.value)}
          className="w-full h-9 rounded-lg bg-white border border-[#DCD5C8] px-3 text-xs text-[#171614] outline-none focus:border-[#171614]"
          placeholder="Type any Taglish line to preview how the voice reads it..."
        />
        {testSpoken && (
          <div className="rounded-lg bg-white border border-[#E3DDD2] px-3 py-2 text-xs text-[#171614] break-words">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#C84B31] font-semibold mr-2">
              Voice Reads:
            </span>
            <span>{testSpoken}</span>
          </div>
        )}
      </div>
    </div>
  );
};
