import { useEffect, useState } from "react";
import { LayoutDashboard, LogOut, PlaySquare, Settings, Users } from "lucide-react";
import { CreatorsView } from "./components/CreatorsView";
import { DashboardView } from "./components/DashboardView";
import { LoginPage } from "./components/LoginPage";
import { SettingsView } from "./components/SettingsView";
import { api, type AuthUser } from "./lib/api";

type NavTab = "dashboard" | "creators" | "settings";

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((res) => {
        if (active) setUser(res.user);
      })
      .catch(() => {
        if (active) setUser(null);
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
      setActiveTab("dashboard");
    }
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memuat sesi...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={(u) => setUser(u)} />;
  }

  const navItems: { id: NavTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: "dashboard", label: "Ringkasan", icon: LayoutDashboard },
    { id: "creators", label: "Kreator", icon: Users },
    { id: "settings", label: "Pengaturan", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="p-4 md:p-5 border-b border-slate-200 flex items-center justify-between md:justify-start gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-red-600 text-white flex items-center justify-center">
              <PlaySquare className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-slate-900 leading-tight">Manager YouTuber</div>
              <div className="text-xs text-slate-500">Fase 0 • Fondasi</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="md:hidden inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        <nav className="p-2 md:p-3 flex md:flex-col gap-1 overflow-x-auto flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-red-50 text-red-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center justify-between gap-2 p-4 border-t border-slate-200">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">Masuk sebagai</div>
            <div className="text-sm font-medium text-slate-800 truncate" title={user.email}>
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Keluar"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <main className="flex-1 p-4 md:p-8 max-w-6xl w-full mx-auto">
        {activeTab === "dashboard" && <DashboardView onNavigate={setActiveTab} />}
        {activeTab === "creators" && <CreatorsView />}
        {activeTab === "settings" && <SettingsView />}
      </main>
    </div>
  );
}
