import { useCallback, useEffect, useState } from "react";
import {
  ChevronRight,
  Film,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PlaySquare,
  Settings,
  Sparkles,
  Youtube,
} from "lucide-react";
import { CommentsView } from "./components/CommentsView";
import { DashboardView } from "./components/DashboardView";
import { LoginPage } from "./components/LoginPage";
import { ManagerChatView } from "./components/ManagerChatView";
import { SettingsView } from "./components/SettingsView";
import { VideosScriptsView } from "./components/VideosScriptsView";
import { api, type AuthUser, type ConnectedChannel } from "./lib/api";

export type NavTab = "dashboard" | "videos" | "comments" | "chat" | "settings";

const VALID_TABS: NavTab[] = ["dashboard", "videos", "comments", "chat", "settings"];

function getInitialTab(): NavTab {
  const param = new URLSearchParams(window.location.search).get("tab");
  if (param && VALID_TABS.includes(param as NavTab)) {
    return param as NavTab;
  }
  return "dashboard";
}

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>(getInitialTab);
  const [channel, setChannel] = useState<ConnectedChannel | null>(null);

  const refreshChannelStatus = useCallback(async () => {
    try {
      const res = await api.getYoutubeStatus();
      setChannel(res.channel);
    } catch {
      setChannel(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (active) {
          setUser(res.user);
          return api.getYoutubeStatus().then((yt) => {
            if (active) setChannel(yt.channel);
          });
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setChannel(null);
        }
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setChannel(null);
      setActiveTab("dashboard");
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0D12] text-sm text-slate-400">
        Memuat studio pribadi...
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onSuccess={(u) => {
          setUser(u);
          void refreshChannelStatus();
        }}
      />
    );
  }

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "dashboard", label: "Ringkasan", icon: LayoutDashboard },
    { id: "videos", label: "Video & Skrip", icon: Film },
    { id: "comments", label: "Komentar", icon: MessageSquareText },
    { id: "chat", label: "Chat Manager AI", icon: Sparkles },
    { id: "settings", label: "Pengaturan", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#0B0D12] text-slate-100 flex flex-col md:flex-row">
      <aside className="w-full md:w-[272px] shrink-0 bg-[#12161F] border-b md:border-b-0 md:border-r border-white/10 flex flex-col md:sticky md:top-0 md:h-screen">
        <div className="p-4 md:p-5 border-b border-white/10 flex items-center justify-between md:justify-start gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-red-500 to-red-700 text-white flex items-center justify-center shadow-lg shadow-red-600/20 shrink-0">
              <PlaySquare className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-white leading-tight truncate">
                Personal Manager
              </div>
              <div className="text-xs text-slate-400 truncate">Studio Analitik Pribadi</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#171C28] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        {/* Channel status quick card (desktop) */}
        <div className="hidden md:block px-3.5 pt-4">
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className="w-full text-left rounded-xl border border-white/10 bg-[#171C28] p-3 hover:border-red-500/40 hover:bg-[#1B2130] transition group cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                <Youtube className="h-3.5 w-3.5 text-red-400" />
                Channel Pribadi
              </span>
              <ChevronRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-slate-300 transition" />
            </div>
            <div className="mt-1.5 flex items-center gap-2 min-w-0">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  channel ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span className="text-xs font-medium text-slate-200 truncate">
                {channel ? channel.channelTitle : "Belum terhubung"}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400 leading-snug truncate">
              {channel
                ? `${channel.subscriberCount.toLocaleString("id-ID")} subscriber • ${channel.videoCount.toLocaleString("id-ID")} video`
                : "Hubungkan OAuth YouTube di Pengaturan"}
            </p>
          </button>
        </div>

        <nav className="p-2.5 md:p-3.5 flex md:flex-col gap-1 overflow-x-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-red-500/30 ${
                  active
                    ? "bg-red-500/15 text-red-300 border border-red-500/25 shadow-sm"
                    : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? "text-red-400" : "text-slate-400"}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center justify-between gap-2 p-4 border-t border-white/10">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">Masuk sebagai</div>
            <div className="text-sm font-medium text-slate-100 truncate" title={user.email}>
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            aria-label="Keluar"
            className="rounded-xl border border-transparent p-2 text-slate-400 hover:border-white/10 hover:bg-white/5 hover:text-white transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 max-w-6xl w-full mx-auto">
        {activeTab === "dashboard" && (
          <DashboardView onNavigate={setActiveTab} onChannelChange={refreshChannelStatus} />
        )}
        {activeTab === "videos" && (
          <VideosScriptsView onNavigate={setActiveTab} onChannelChange={refreshChannelStatus} />
        )}
        {activeTab === "comments" && <CommentsView onNavigate={setActiveTab} />}
        {activeTab === "chat" && <ManagerChatView onNavigate={setActiveTab} />}
        {activeTab === "settings" && (
          <SettingsView onChannelChange={refreshChannelStatus} />
        )}
      </main>
    </div>
  );
}
