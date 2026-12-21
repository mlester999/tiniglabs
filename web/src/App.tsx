import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Clapperboard,
  History,
  Home,
  Menu,
  Mic,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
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

const TinigMark: React.FC = () => (
  <span className="inline-flex items-end gap-[2.5px] h-4" aria-hidden="true">
    <span className="w-[3px] h-2.5 rounded-full bg-[#111113]" />
    <span className="w-[3px] h-4 rounded-full bg-[#111113]" />
    <span className="w-[3px] h-3 rounded-full bg-[#F97316]" />
  </span>
);

export const App: React.FC = () => {
  const [page, setPage] = useState<NavPage>("home");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tinig.leftSidebar") !== "hidden";
    } catch {
      return true;
    }
  });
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
            subtitle: `${r[0].voiceName} · ${r[0].durationSec}s`,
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
            title: jomar.name,
            subtitle: jomar.subtitle,
            audioUrl: jomar.audioUrl,
            filePath: jomar.audioPath,
            badge: "48kHz",
          });
        }
      })
      .catch((err) => console.error("Init error:", err));
  }, []);

  const toggleDesktopSidebar = useCallback(() => {
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("tinig.leftSidebar", next ? "open" : "hidden");
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleDesktopSidebar();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleDesktopSidebar]);

  const navigate = (next: NavPage) => {
    setPage(next);
    setMobileMenuOpen(false);
  };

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
    navigate("studio");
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
    navigate("studio");
  };

  const navItems: Array<{ id: NavPage; label: string; icon: React.ElementType; badge?: string }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "studio", label: "Director Studio", icon: Clapperboard },
    { id: "voices", label: "Voice Cast", icon: Mic, badge: voices.length ? String(voices.length) : undefined },
    { id: "history", label: "History", icon: History, badge: renders.length ? String(renders.length) : undefined },
    { id: "mcp", label: "Connect Agents", icon: Bot, badge: "MCP" },
    { id: "settings", label: "Hardware & GPU", icon: Settings },
  ];

  const activeNav = navItems.find((n) => n.id === page) || navItems[0];

  const SidebarContent = (
    <div className="flex flex-col justify-between h-full p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1.5 pt-0.5">
          <button
            onClick={() => navigate("home")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <TinigMark />
            <span className="text-[17px] font-bold tracking-[-0.03em] text-[#111113]">
              Tinig
            </span>
          </button>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>

          <button
            onClick={toggleDesktopSidebar}
            className="hidden lg:flex p-1.5 rounded-full text-zinc-500 hover:text-zinc-900 hover:bg-black/[0.05] transition cursor-pointer"
            title="Hide left sidebar (Ctrl+B)"
            aria-label="Hide left sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full px-3 py-2 rounded-xl text-[13px] font-medium flex items-center justify-between transition cursor-pointer ${
                  active
                    ? "bg-white text-[#111113] shadow-xs ring-1 ring-black/[0.06]"
                    : "text-zinc-600 hover:text-[#111113] hover:bg-black/[0.035]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? "text-[#111113]" : "text-zinc-400"}`} />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="text-[10px] font-mono text-zinc-400">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {health?.performance ? (
        <HardwareReadinessMini
          perf={health.performance}
          ready={health.ready}
          onClick={() => navigate("settings")}
        />
      ) : (
        <div className="p-3 rounded-2xl surface-card text-[11px] text-zinc-500">
          Checking hardware...
        </div>
      )}
    </div>
  );

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-white text-[#111113] overflow-hidden">
      {/* Mobile / Tablet Top Header (< lg) */}
      <header className="lg:hidden h-13 shrink-0 border-b border-[#E5E3DC] bg-white px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="p-1.5 -ml-1 rounded-full hover:bg-[#F5F4F0] text-zinc-700 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            onClick={() => navigate("home")}
            className="flex items-center gap-2 cursor-pointer"
          >
            <TinigMark />
            <span className="text-[15px] font-bold tracking-tight text-[#111113]">Tinig</span>
          </button>
          <span className="text-zinc-300">/</span>
          <span className="text-xs font-medium text-zinc-500 truncate">{activeNav.label}</span>
        </div>

        {health?.performance && (
          <button
            onClick={() => navigate("settings")}
            className="text-[11px] font-mono text-zinc-700 bg-[#F5F4F0] border border-[#E5E3DC] rounded-full px-2.5 py-1 flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>{health.performance.score}/100</span>
          </button>
        )}
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/30 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav className="relative w-[264px] max-w-[82vw] bg-[#F5F4F0] border-r border-[#E5E3DC] h-full z-10 shadow-xl">
            {SidebarContent}
          </nav>
        </div>
      )}

      {/* Main Layout */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Desktop Collapsible Warm-Stone Left Rail */}
        {desktopSidebarOpen && (
          <nav className="hidden lg:block w-[232px] shrink-0 border-r border-[#E5E3DC] bg-[#F5F4F0]">
            {SidebarContent}
          </nav>
        )}

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-white">
          {/* Desktop Slim Top Navbar (when Left Sidebar is hidden) */}
          {!desktopSidebarOpen && (
            <div className="hidden lg:flex h-12 shrink-0 border-b border-[#E5E3DC] bg-white px-5 items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={toggleDesktopSidebar}
                  className="px-2.5 py-1.5 rounded-full border border-[#E5E3DC] hover:bg-[#F5F4F0] text-xs font-medium text-zinc-700 flex items-center gap-1.5 transition cursor-pointer"
                  title="Show left sidebar (Ctrl+B)"
                  aria-label="Show left sidebar"
                >
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                  <span>Sidebar</span>
                </button>
                <div className="flex items-center gap-2 pr-2">
                  <TinigMark />
                  <span className="text-sm font-bold tracking-tight text-[#111113]">Tinig</span>
                </div>
                <div className="flex items-center gap-1">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                        page === item.id
                          ? "bg-[#F5F4F0] text-[#111113]"
                          : "text-zinc-500 hover:text-[#111113]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => navigate("studio")}
                className="px-3.5 py-1.5 rounded-full bg-[#111113] hover:bg-zinc-800 text-xs font-medium text-white transition cursor-pointer shrink-0"
              >
                Open Studio
              </button>
            </div>
          )}

          <main className="flex-1 flex min-w-0 min-h-0 overflow-hidden">
            {page === "home" && (
              <HomePage
                voices={voices}
                templates={templates}
                health={health}
                integrations={integrations}
                onOpenStudio={handleOpenStudioWith}
                onLoadTemplate={(tpl) => {
                  setPrimaryVoiceId(tpl.defaultVoice);
                  setBeats(scriptToBeats(tpl.script, tpl.defaultVoice));
                  if (masteringPresets[tpl.defaultMastering]) {
                    setMastering({ ...masteringPresets[tpl.defaultMastering] });
                  }
                  navigate("studio");
                }}
                onOpenPage={(p) => navigate(p)}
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
      </div>

      {/* Persistent Responsive Gallery Waveform Player */}
      <WaveformPlayer track={playerTrack} autoPlay={autoPlay} />
    </div>
  );
};
