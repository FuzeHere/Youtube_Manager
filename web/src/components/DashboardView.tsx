import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  Film,
  MessageSquareText,
  RefreshCw,
  Sparkles,
  Users,
  XCircle,
  Youtube,
} from "lucide-react";
import type { NavTab } from "../App";
import {
  api,
  ApiError,
  type AIHealth,
  type AuditLogItem,
  type ConnectedChannel,
  type YoutubeSettings,
} from "../lib/api";

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
  onChannelChange?: () => void;
}

export function DashboardView({ onNavigate, onChannelChange }: DashboardViewProps) {
  const [aiHealth, setAiHealth] = useState<AIHealth | null>(null);
  const [youtube, setYoutube] = useState<YoutubeSettings | null>(null);
  const [channel, setChannel] = useState<ConnectedChannel | null>(null);
  const [videosCount, setVideosCount] = useState(0);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [aiRes, ytRes, statusRes, logsRes] = await Promise.all([
          api.getAiHealth(),
          api.getYoutubeSettings(),
          api.getYoutubeStatus(),
          api.listAuditLogs(8),
        ]);
        if (!active) return;
        setAiHealth(aiRes.ai);
        setYoutube(ytRes.youtube);
        setChannel(statusRes.channel);
        setVideosCount(statusRes.videosCount);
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

  async function handleSync() {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const res = await api.syncYoutube();
      setChannel(res.channel);
      setVideosCount(res.syncedVideosCount);
      setSyncMsg(
        `Sinkronisasi selesai: ${res.syncedVideosCount} video diperbarui${
          res.analyticsAvailable ? " (termasuk metrik Analytics)." : "."
        }`,
      );
      onChannelChange?.();
    } catch (err) {
      setSyncMsg(err instanceof ApiError ? err.message : "Gagal menyinkronkan data YouTube.");
    } finally {
      setSyncing(false);
    }
  }

  const comboCount = aiHealth?.modelsCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#171C28] via-[#12161F] to-[#12161F] p-6 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-red-600/15 blur-3xl"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-300">
              <Sparkles className="h-3.5 w-3.5" />
              {channel ? `Terhubung: ${channel.channelTitle}` : "Personal YouTube Manager • 1 Channel Pribadi"}
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {channel ? channel.channelTitle : "Ringkasan Studio Channel Anda"}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {channel
                ? `${channel.subscriberCount.toLocaleString("id-ID")} subscriber • ${channel.viewCount.toLocaleString("id-ID")} total tayangan • ${videosCount.toLocaleString("id-ID")} video tersinkron di studio.`
                : "Pantau performa video yang sudah di-upload, evaluasi efektivitas skrip dari data real, dan kumpulkan seluruh komentar penonton dalam satu asisten pribadi."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            {channel ? (
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 disabled:opacity-60 transition cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Menyinkronkan..." : "Sinkronkan Data"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("settings")}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition cursor-pointer"
              >
                <Youtube className="h-4 w-4" />
                Hubungkan YouTube
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate("chat")}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1B2130] px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-white/10 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-red-400" />
              Buka Chat Manager AI
            </button>
          </div>
        </div>

        {syncMsg && (
          <div className="relative mt-4 rounded-xl border border-white/10 bg-[#0F131B]/90 px-4 py-2.5 text-xs text-slate-200">
            {syncMsg}
          </div>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Channel YouTube
            </span>
            <div className="h-8 w-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center">
              <Youtube className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            {loading ? (
              <div className="text-sm text-slate-400">Memeriksa...</div>
            ) : channel ? (
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                Terhubung
              </div>
            ) : youtube?.oauthConfigured ? (
              <div className="flex items-center gap-2 text-sky-300 font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                Kredensial Siap
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-300 font-semibold">
                <XCircle className="h-5 w-5 shrink-0" />
                Belum Diatur
              </div>
            )}
            <p className="text-xs text-slate-400 mt-1.5 truncate">
              {channel
                ? channel.channelHandle || channel.channelId
                : "Klik Hubungkan di menu Pengaturan."}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Subscriber
            </span>
            <div className="h-8 w-8 rounded-lg bg-violet-500/10 text-violet-400 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-white tabular-nums">
              {loading ? "…" : channel ? channel.subscriberCount.toLocaleString("id-ID") : "0"}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              {channel
                ? `${channel.viewCount.toLocaleString("id-ID")} total views`
                : "Menunggu koneksi channel YouTube."}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Video Tersinkron
            </span>
            <div className="h-8 w-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <Film className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-bold text-white tabular-nums">
              {loading ? "…" : videosCount.toLocaleString("id-ID")}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              {videosCount > 0 ? "Siap dianalisis di Video & Skrip." : "Sinkronkan dari YouTube."}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              AI (9router)
            </span>
            <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Bot className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-4">
            {loading ? (
              <div className="text-sm text-slate-400">Memeriksa...</div>
            ) : aiHealth?.ok ? (
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span className="tabular-nums">{comboCount} combo aktif</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-amber-300 font-semibold">
                <XCircle className="h-5 w-5 shrink-0" />
                {aiHealth?.configured ? "Gagal Terhubung" : "Belum Dikonfigurasi"}
              </div>
            )}
            <p
              className="text-xs text-slate-400 mt-1.5 truncate"
              title={aiHealth?.error ?? aiHealth?.baseUrl}
            >
              {aiHealth?.ok
                ? `Model default: ${aiHealth.modelDefault}`
                : (aiHealth?.error ?? "Atur AI_API_KEY di .env")}
            </p>
          </div>
        </div>
      </div>

      {/* Workflow & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-white">Alur Kerja Personal Manager</h3>
            <p className="text-sm text-slate-400 mt-1">
              Tiga langkah utama untuk mengubah data channel menjadi keputusan konten yang terukur.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="w-full text-left rounded-xl border border-white/10 bg-[#171C28] p-4 hover:border-red-500/35 hover:bg-[#1B2130] transition flex items-start justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start gap-3.5">
                <span className="h-7 w-7 rounded-lg bg-red-500/15 border border-red-500/25 text-red-300 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <div>
                  <div className="font-semibold text-slate-100 text-sm">
                    {channel ? "Channel YouTube Sudah Terhubung" : "Hubungkan Channel YouTube"}
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {channel
                      ? `Channel aktif: ${channel.channelTitle}. Klik untuk sinkronisasi ulang atau kelola koneksi.`
                      : "Otorisasi 1 channel pribadi Anda dengan OAuth 2.0 agar data real video & metrik tersinkron."}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("videos")}
              className="w-full text-left rounded-xl border border-white/10 bg-[#171C28] p-4 hover:border-sky-500/35 hover:bg-[#1B2130] transition flex items-start justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start gap-3.5">
                <span className="h-7 w-7 rounded-lg bg-sky-500/15 border border-sky-500/25 text-sky-300 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <div>
                  <div className="font-semibold text-slate-100 text-sm">
                    Analisis Video &amp; Evaluasi Skrip
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Lihat metrik real video yang sudah tayang dan evaluasi efektivitas skrip Anda.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("comments")}
              className="w-full text-left rounded-xl border border-white/10 bg-[#171C28] p-4 hover:border-violet-500/35 hover:bg-[#1B2130] transition flex items-start justify-between gap-4 cursor-pointer"
            >
              <div className="flex items-start gap-3.5">
                <span className="h-7 w-7 rounded-lg bg-violet-500/15 border border-violet-500/25 text-violet-300 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                  3
                </span>
                <div>
                  <div className="font-semibold text-slate-100 text-sm">
                    Pantau Komentar &amp; Tanya Manager AI
                  </div>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    Agregasi komentar seluruh video &amp; tanya jawab strategi lewat Chat Manager AI.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0 mt-1" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#12161F] p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-300" />
              <h3 className="font-semibold text-white">Aktivitas Terbaru</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="text-xs font-medium text-red-400 hover:text-red-300 transition cursor-pointer"
            >
              Lihat semua
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400">Memuat aktivitas...</p>
          ) : logs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/10 bg-[#171C28]/50 p-6 text-center text-sm text-slate-400">
              <MessageSquareText className="h-5 w-5 text-slate-500" />
              Belum ada aktivitas tercatat.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {logs.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-slate-100">{item.action}</span>
                    <span className="text-slate-500 mx-1.5">•</span>
                    <span className="text-slate-400">
                      {item.entity}
                      {item.entityId ? ` #${item.entityId}` : ""}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {new Date(item.createdAt).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
