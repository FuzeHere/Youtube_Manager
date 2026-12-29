import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Users,
  XCircle,
  Youtube,
} from "lucide-react";
import {
  api,
  type AIHealth,
  type AuditLogItem,
  type Creator,
  type YoutubeSettings,
} from "../lib/api";

interface DashboardViewProps {
  onNavigate: (tab: "dashboard" | "creators" | "settings") => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [aiHealth, setAiHealth] = useState<AIHealth | null>(null);
  const [youtube, setYoutube] = useState<YoutubeSettings | null>(null);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [creatorsRes, aiRes, ytRes, logsRes] = await Promise.all([
          api.listCreators(),
          api.getAiHealth(),
          api.getYoutubeSettings(),
          api.listAuditLogs(8),
        ]);
        if (!active) return;
        setCreators(creatorsRes.creators);
        setAiHealth(aiRes.ai);
        setYoutube(ytRes.youtube);
        setLogs(logsRes.logs);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const activeCreators = creators.filter((c) => c.status === "active").length;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Ringkasan</h2>
        <p className="text-sm text-slate-500 mt-1">
          Fondasi Fase 0 — status kreator, koneksi YouTube API, dan layanan AI 9router.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Kreator Dikelola</span>
            <Users className="h-5 w-5 text-slate-400" />
          </div>
          <div className="mt-3">
            <div className="text-3xl font-bold text-slate-900">
              {loading ? "…" : creators.length}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {loading ? "Memuat..." : `${activeCreators} aktif`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("creators")}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 cursor-pointer"
          >
            Kelola kreator <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">Koneksi YouTube API</span>
            <Youtube className="h-5 w-5 text-red-500" />
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="text-sm text-slate-500">Memeriksa...</div>
            ) : youtube?.oauthConfigured ? (
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                Kredensial Siap
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-700 font-semibold">
                <XCircle className="h-5 w-5" />
                Belum Diatur
              </div>
            )}
            <p className="text-xs text-slate-500 mt-1">
              Simpan Client ID &amp; Secret sekarang, hubungkan channel pada Fase 1.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 cursor-pointer"
          >
            Buka panduan YouTube <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-600">AI (9router)</span>
            <Bot className="h-5 w-5 text-indigo-500" />
          </div>
          <div className="mt-3">
            {loading ? (
              <div className="text-sm text-slate-500">Memeriksa...</div>
            ) : aiHealth?.ok ? (
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                Terhubung ({aiHealth.modelsCount ?? 0} model)
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-700 font-semibold">
                <XCircle className="h-5 w-5" />
                {aiHealth?.configured ? "Gagal Terhubung" : "Belum Dikonfigurasi"}
              </div>
            )}
            <p className="text-xs text-slate-500 mt-1 truncate" title={aiHealth?.error ?? aiHealth?.baseUrl}>
              {aiHealth?.ok ? aiHealth.baseUrl : aiHealth?.error ?? "Atur AI_API_KEY di .env"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 cursor-pointer"
          >
            Lihat detail AI <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-5 w-5 text-slate-500" />
          <h3 className="font-semibold text-slate-900">Aktivitas Terbaru</h3>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Memuat aktivitas...</p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada aktivitas tercatat.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((item) => (
              <div key={item.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-slate-800">{item.action}</span>
                  <span className="text-slate-400 mx-1.5">•</span>
                  <span className="text-slate-600">
                    {item.entity}
                    {item.entityId ? ` #${item.entityId}` : ""}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {new Date(item.createdAt).toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
