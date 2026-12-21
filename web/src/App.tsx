import React, { useCallback, useEffect, useState } from "react";
import {
  AudioWaveform,
  Bot,
  Clapperboard,
  History,
  Home,
  Mic,
  Settings,
} from "lucide-react";
import { api } from "./api";
import { HomePage } from "./components/HomePage";
import { DirectorStudio, scriptToBeats } from "./components/DirectorStudio";
import { HardwareReadinessMini } from "./components/HardwareMeter";
import { VoiceLibrary } from "./components/VoiceLibrary";
import { RenderHistory } from "./components/RenderHistory";
import { McpHub } from "./components/McpHub";
import { SettingsView } from "./components/SettingsView";
import { WaveformPlayer, type PlayerTrack } from "./components/WaveformPlayer";
import type {
  AppConfig,
  BeatCardData,
  EmotionPreset,
  HardwareHealth,
  IntegrationSnippets,
  MasteringPresetId,
  MasteringSettings,
  RenderRecord,
  ScriptTemplate,
  VoiceProfile,
} from "./types";

type NavPage = "home" | "studio" | "voices" | "history" | "mcp" | "settings";

const DEFAULT_MASTERING: MasteringSettings = {
  preset: "story_warm",
  enabled: true,
  highpassHz: 75,
  warmthHz: 145,
  warmthDb: 2.2,
  antiMudDb: -1.4,
  presenceDb: 0,
  deessIntensity: 0.55,
  deessAmount: 0.6,
  sibilanceCutDb: -4.5,
  airDb: -3.0,
  compRatio: 2.3,
  lufs: -16,
};

export const App: React.FC = () => {
  const [page, setPage] = useState<NavPage>("home");
  const [health, setHealth] = useState<HardwareHealth | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [emotions, setEmotions] = useState<EmotionPreset[]>([]);
  const [masteringPresets, setMasteringPresets] = useState<
    Record<MasteringPresetId, MasteringSettings>
  >({} as Record<MasteringPresetId, MasteringSettings>);
  const [templates, setTemplates] = useState<ScriptTemplate[]>([]);
  const [renders, setRenders] = useState<RenderRecord[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationSnippets | null>(null);

  const [primaryVoiceId, setPrimaryVoiceId] = useState<string>("jomar");
  const [beats, setBeats] = useState<BeatCardData[]>([]);
  const [mastering, setMastering] = useState<MasteringSettings>(DEFAULT_MASTERING);
  const [activeRender, setActiveRender] = useState<RenderRecord | null>(null);
  const [playerTrack, setPlayerTrack] = useState<PlayerTrack | null>(null);
  const [autoPlay, setAutoPlay] = useState(false);

  const loadVoices = useCallback(async () => {
    const v = await api.getVoices();
    setVoices(v);
  }, []);

  const loadRenders = useCallback(async () => {
    const r = await api.getRenders();
    setRenders(r);
  }, []);

  useEffect(() => {
    Promise.all([
      api.getHealth(),
      api.getVoices(),
      api.getEmotions(),
      api.getMasteringPresets(),
      api.getTemplates(),
      api.getRenders(),
      api.getIntegrations(),
    ])
      .then(([hc, v, e, mp, tpl, r, intg]) => {
        setHealth(hc.health);
        setConfig(hc.config);
        setVoices(v);
        setEmotions(e);
        setMasteringPresets(mp);
        setTemplates(tpl);
        setRenders(r);
        setIntegrations(intg);

        const defaultVoice =
          v.find((x) => x.id === hc.config.defaultVoice)?.id || v[0]?.id || "jomar";
        setPrimaryVoiceId(defaultVoice);

        if (tpl.length > 0) {
          setBeats(scriptToBeats(tpl[0].script, tpl[0].defaultVoice));
          setPrimaryVoiceId(tpl[0].defaultVoice);
          if (mp[tpl[0].defaultMastering]) setMastering({ ...mp[tpl[0].defaultMastering] });
        } else {
          setBeats(
            scriptToBeats(
              "[curious] Isipin mo ito...\n[pause 0.6]\n[suspense] Tahimik ang gabi noong 1521.",
              defaultVoice,
            ),
          );
        }

        if (r.length > 0) {
          setActiveRender(r[0]);
          setPlayerTrack({
            id: r[0].id,
            title: r[0].title,
            subtitle: `${r[0].voiceName} · ${r[0].durationSec}s · ${r[0].mastering.preset}`,
            audioUrl: r[0].audioUrl,
            filePath: r[0].filePath,
            fileName: r[0].fileName,
            durationSec: r[0].durationSec,
            peaks: r[0].peaks,
            badge: r[0].format.toUpperCase(),
          });
        } else if (v.length > 0) {
          const jomar = v.find((x) => x.id === "jomar") || v[0];
          setPlayerTrack({
            id: `ref_${jomar.id}`,
            title: `${jomar.name} · Voice Preview`,
            subtitle: `${jomar.subtitle} · 48 kHz Pure VoxCPM2`,
            audioUrl: jomar.audioUrl,
            filePath: jomar.audioPath,
            badge: "48kHz",
          });
        }
      })
      .catch((err) => console.error("Init error:", err));
  }, []);

  const handlePlayTrack = (track: PlayerTrack, shouldAutoPlay = true) => {
    setAutoPlay(shouldAutoPlay);
    setPlayerTrack(track);
  };

  const handleRenderComplete = (record: RenderRecord) => {
    setActiveRender(record);
    loadRenders();
    api
      .getHealth()
      .then((hc) => {
        setHealth(hc.health);
        setConfig(hc.config);
      })
      .catch(() => {});
  };

  const handleReloadToStudio = (record: RenderRecord) => {
    const vid = record.voiceId === "voice_design" ? primaryVoiceId : record.voiceId;
    setPrimaryVoiceId(vid);
    setBeats(scriptToBeats(record.script, vid));
    setMastering(record.mastering);
    setActiveRender(record);
    setPage("studio");
  };

  const handleOpenStudioWith = (voiceId?: string, initialScript?: string) => {
    const vid = voiceId || primaryVoiceId;
    setPrimaryVoiceId(vid);
    const v = voices.find((x) => x.id === vid);
    if (v && masteringPresets[v.defaultMastering]) {
      setMastering({ ...masteringPresets[v.defaultMastering] });
    }
    if (initialScript && initialScript.trim()) {
      setBeats(scriptToBeats(initialScript, vid));
    }
    setPage("studio");
  };

  return (
    <div className="h-screen w-screen flex flex-col studio-canvas text-zinc-100 overflow-hidden">
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Navigation Rail */}
        <nav className="w-[238px] shrink-0 border-r border-white/[0.07] bg-[#0B0D13]/90 backdrop-blur-xl flex flex-col justify-between p-4">
          <div className="space-y-6">
            {/* Brand Lockup */}
            <button
              onClick={() => setPage("home")}
              className="w-full text-left px-2 pt-1 flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/25 group-hover:scale-105 transition">
                <AudioWaveform className="w-5 h-5 text-zinc-950" />
              </div>
              <div>
                <div className="text-base font-extrabold tracking-tight text-zinc-100 leading-none">
                  Tinig
                </div>
                <div className="text-[10px] font-mono text-amber-300/85 mt-1">
                  Tagalog &amp; Taglish · 48kHz
                </div>
              </div>
            </button>

            {/* Nav Links */}
            <div className="space-y-1">
              {(
                [
                  { id: "home", label: "Home", icon: Home },
                  { id: "studio", label: "Director Studio", icon: Clapperboard },
                  { id: "voices", label: "Voice Cast", icon: Mic, badge: String(voices.length || "") },
                  { id: "history", label: "Render History", icon: History, badge: renders.length ? String(renders.length) : "" },
                  { id: "mcp", label: "MCP & Agents", icon: Bot, badge: "8" },
                  { id: "settings", label: "Settings & GPU", icon: Settings },
                ] as Array<{ id: NavPage; label: string; icon: React.ElementType; badge?: string }>
              ).map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setPage(item.id)}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between transition cursor-pointer ${
                      active
                        ? "bg-amber-500/14 text-amber-200 border border-amber-500/30"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`w-4 h-4 ${active ? "text-amber-400" : "text-zinc-500"}`} />
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.06] text-zinc-400">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Hardware Readiness & GPU/CPU Performance Meter */}
          {health?.performance ? (
            <HardwareReadinessMini
              perf={health.performance}
              ready={health.ready}
              onClick={() => setPage("settings")}
            />
          ) : (
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-[11px] text-zinc-500">
              Scanning GPU &amp; CPU...
            </div>
          )}
        </nav>

        {/* Active Page */}
        <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
          {page === "home" && (
            <HomePage
              voices={voices}
              health={health}
              integrations={integrations}
              onOpenStudio={handleOpenStudioWith}
              onOpenPage={(p) => setPage(p)}
              onPlayTrack={handlePlayTrack}
              onRenderComplete={handleRenderComplete}
            />
          )}

          {page === "studio" && (
            <DirectorStudio
              voices={voices}
              emotions={emotions}
              masteringPresets={masteringPresets}
              templates={templates}
              health={health}
              primaryVoiceId={primaryVoiceId}
              onChangePrimaryVoice={setPrimaryVoiceId}
              beats={beats}
              onChangeBeats={setBeats}
              mastering={mastering}
              onChangeMastering={setMastering}
              activeRender={activeRender}
              onRenderComplete={handleRenderComplete}
              onPlayTrack={handlePlayTrack}
            />
          )}

          {page === "voices" && (
            <VoiceLibrary
              voices={voices}
              onVoicesChanged={loadVoices}
              onUseVoice={(id) => handleOpenStudioWith(id)}
              onPlayTrack={handlePlayTrack}
            />
          )}

          {page === "history" && (
            <RenderHistory
              renders={renders}
              onRefresh={loadRenders}
              onReloadToStudio={handleReloadToStudio}
              onPlayTrack={handlePlayTrack}
            />
          )}

          {page === "mcp" && <McpHub integrations={integrations} />}

          {page === "settings" && (
            <SettingsView
              health={health}
              config={config}
              onUpdated={({ health: h, config: c }) => {
                setHealth(h);
                setConfig(c);
              }}
            />
          )}
        </main>
      </div>

      {/* Persistent Studio Transport & Canvas Waveform Player */}
      <WaveformPlayer track={playerTrack} autoPlay={autoPlay} />
    </div>
  );
};
