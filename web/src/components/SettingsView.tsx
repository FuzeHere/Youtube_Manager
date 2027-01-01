import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldCheck,
  Unlink,
  XCircle,
  Youtube,
} from "lucide-react";
import {
  api,
  ApiError,
  type AIHealth,
  type AuditLogItem,
  type ConnectedChannel,
  type YoutubeSettings,
} from "../lib/api";

interface SettingsViewProps {
  onChannelChange?: () => void;
}

type SettingsSubTab = "youtube" | "ai" | "audit";

const FEATURE_LABELS: Record<string, string> = {
  default: "Default (Umum)",
  skill: "Analisis & Sintesis Skrip",
  comments: "Ringkasan Komentar",
  ideas: "Rekomendasi Topik & Judul",
  report: "Laporan Performa Channel",
  strategy: "Strategi & Evaluasi Video",
};

export function SettingsView({ onChannelChange }: SettingsViewProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>("youtube");

  const [youtube, setYoutube] = useState<YoutubeSettings | null>(null);
  const [channel, setChannel] = useState<ConnectedChannel | null>(null);
  const [videosCount, setVideosCount] = useState(0);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [ytLoading, setYtLoading] = useState(true);
  const [ytSaving, setYtSaving] = useState(false);
  const [ytSyncing, setYtSyncing] = useState(false);
  const [ytDisconnecting, setYtDisconnecting] = useState(false);
  const [ytMessage, setYtMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  const [aiHealth, setAiHealth] = useState<AIHealth | null>(null);
  const [aiLoading, setAiLoading] = useState(true);

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  async function loadYoutube() {
    setYtLoading(true);
    try {
      const [settingsRes, statusRes] = await Promise.all([
        api.getYoutubeSettings(),
        api.getYoutubeStatus(),
      ]);
      setYoutube(settingsRes.youtube);
      setClientId(settingsRes.youtube.clientId);
      setChannel(statusRes.channel);
      setVideosCount(statusRes.videosCount);
    } finally {
      setYtLoading(false);
    }
  }

  async function loadAiHealth(force = false) {
    setAiLoading(true);
    try {
      const res = await api.getAiHealth(force);
      setAiHealth(res.ai);
    } finally {
      setAiLoading(false);
    }
  }

  async function loadAuditLogs() {
    setLogsLoading(true);
    try {
      const res = await api.listAuditLogs(50);
      setLogs(res.logs);
    } finally {
      setLogsLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ytParam = params.get("yt");
    const reason = params.get("reason");
    if (ytParam === "connected") {
      setYtMessage({
        type: "success",
        text: "Channel YouTube berhasil terhubung dan data awal telah disinkronkan.",
      });
      window.history.replaceState({}, "", "/");
    } else if (ytParam === "error") {
      setYtMessage({
        type: "error",
        text: reason ? `Gagal menghubungkan YouTube: ${reason}` : "Gagal menghubungkan YouTube.",
      });
      window.history.replaceState({}, "", "/");
    }

    void loadYoutube();
    void loadAiHealth(false);
  }, []);

  useEffect(() => {
    if (subTab === "audit") {
      void loadAuditLogs();
    }
  }, [subTab]);

  async function handleSaveYoutube(event: FormEvent) {
    event.preventDefault();
    setYtSaving(true);
    setYtMessage(null);

    try {
      const res = await api.saveYoutubeSettings({
        clientId,
        clientSecret: clientSecret.trim() ? clientSecret.trim() : undefined,
      });
      setYoutube(res.youtube);
      setClientSecret("");
      setYtMessage({
        type: "success",
        text: "Kredensial YouTube berhasil disimpan. Client Secret dienkripsi di database.",
      });
    } catch (err) {
      setYtMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Gagal menyimpan pengaturan YouTube.",
      });
    } finally {
      setYtSaving(false);
    }
  }

  async function handleSyncChannel() {
    setYtSyncing(true);
    setYtMessage(null);
    try {
      const res = await api.syncYoutube();
      setChannel(res.channel);
      setVideosCount(res.syncedVideosCount);
      setYtMessage({
        type: "success",
        text: `Sinkronisasi selesai: ${res.syncedVideosCount} video diperbarui${
          res.analyticsAvailable
            ? " (dengan metrik YouTube Analytics)."
            : " (statistik dasar Data API; aktifkan YouTube Analytics API bila perlu retensi & watch time)."
        }`,
      });
      onChannelChange?.();
    } catch (err) {
      setYtMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Gagal menyinkronkan data YouTube.",
      });
    } finally {
      setYtSyncing(false);
    }
  }

  async function handleDisconnectChannel() {
    setYtDisconnecting(true);
    setYtMessage(null);
    try {
      await api.disconnectYoutube();
      setChannel(null);
      setVideosCount(0);
      setYtMessage({
        type: "success",
        text: "Koneksi channel YouTube telah diputuskan dan cache video dihapus.",
      });
      onChannelChange?.();
    } catch (err) {
      setYtMessage({
        type: "error",
        text: err instanceof ApiError ? err.message : "Gagal memutuskan koneksi YouTube.",
      });
    } finally {
      setYtDisconnecting(false);
    }
  }

  async function handleCopyRedirectUri() {
    if (!youtube?.redirectUri) return;
    try {
      await navigator.clipboard.writeText(youtube.redirectUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Pengaturan</h2>
        <p className="text-sm text-slate-400 mt-1">
          Konfigurasi koneksi 1 channel YouTube pribadi, status AI 9router, dan log aktivitas.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setSubTab("youtube")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "youtube"
              ? "bg-red-500/15 text-red-300 border border-red-500/25"
              : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
          }`}
        >
          <Youtube className="h-4 w-4" />
          Koneksi YouTube
        </button>

        <button
          type="button"
          onClick={() => setSubTab("ai")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "ai"
              ? "bg-red-500/15 text-red-300 border border-red-500/25"
              : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
          }`}
        >
          <Bot className="h-4 w-4" />
          Status AI (9router)
        </button>

        <button
          type="button"
          onClick={() => setSubTab("audit")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "audit"
              ? "bg-red-500/15 text-red-300 border border-red-500/25"
              : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
          }`}
        >
          <Activity className="h-4 w-4" />
          Log Aktivitas
        </button>
      </div>

      {subTab === "youtube" && (
        <div className="space-y-6">
          {ytMessage && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                ytMessage.type === "success"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-red-500/30 bg-red-500/10 text-red-200"
              }`}
            >
              {ytMessage.text}
            </div>
          )}

          {channel && (
            <div className="rounded-2xl border border-emerald-500/25 bg-[#12161F] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                {channel.thumbnailUrl ? (
                  <img
                    src={channel.thumbnailUrl}
                    alt={channel.channelTitle}
                    className="h-14 w-14 rounded-full object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-red-500/15 border border-red-500/25 text-red-400 flex items-center justify-center shrink-0">
                    <Youtube className="h-7 w-7" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold text-white truncate">
                      {channel.channelTitle}
                    </h3>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Terhubung
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 tabular-nums">
                    {channel.channelHandle ? `${channel.channelHandle} • ` : ""}
                    {channel.subscriberCount.toLocaleString("id-ID")} subscriber •{" "}
                    {channel.viewCount.toLocaleString("id-ID")} views •{" "}
                    {videosCount.toLocaleString("id-ID")} video tersinkron
                  </p>
                  {channel.lastSyncedAt && (
                    <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      Sinkron terakhir: {new Date(channel.lastSyncedAt).toLocaleString("id-ID")}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleSyncChannel}
                  disabled={ytSyncing}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-500 disabled:opacity-60 transition cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${ytSyncing ? "animate-spin" : ""}`} />
                  {ytSyncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectChannel}
                  disabled={ytDisconnecting}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28] px-4 py-2 text-sm font-medium text-slate-300 hover:border-red-500/40 hover:text-red-300 disabled:opacity-60 transition cursor-pointer"
                >
                  <Unlink className="h-4 w-4" />
                  Putuskan Koneksi
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-white">
                  Panduan Setup Google Cloud &amp; YouTube OAuth
                </h3>
                <a
                  href="https://console.cloud.google.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-300 transition"
                >
                  Buka Google Cloud <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <ol className="space-y-3.5 text-sm text-slate-300 list-decimal pl-5">
                <li>
                  <span className="font-semibold text-white">Buat Project Google Cloud:</span>{" "}
                  Buat project baru di Google Cloud Console, misalnya{" "}
                  <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-xs text-slate-200">
                    personal-youtube-manager
                  </code>
                  .
                </li>
                <li>
                  <span className="font-semibold text-white">Aktifkan API YouTube:</span> Masuk ke{" "}
                  <em>APIs &amp; Services → Library</em>, lalu aktifkan{" "}
                  <strong className="text-white">YouTube Data API v3</strong> dan{" "}
                  <strong className="text-white">YouTube Analytics API</strong>.
                </li>
                <li>
                  <span className="font-semibold text-white">Atur Layar Persetujuan OAuth:</span>{" "}
                  Pilih <strong className="text-white">External</strong>, isi nama aplikasi, lalu
                  tambahkan email akun channel YouTube pribadi Anda pada bagian{" "}
                  <strong className="text-white">Test users</strong>.
                </li>
                <li>
                  <span className="font-semibold text-white">Buat OAuth 2.0 Client ID:</span>{" "}
                  Masuk ke <em>Credentials → Create Credentials → OAuth client ID</em>, pilih tipe{" "}
                  <strong className="text-white">Web application</strong>.
                </li>
                <li>
                  <span className="font-semibold text-white">
                    Masukkan Authorized Redirect URI:
                  </span>{" "}
                  Salin alamat di bawah ini lalu tempel pada kolom{" "}
                  <em>Authorized redirect URIs</em> di Google Cloud Console:
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28] p-2.5">
                    <code className="text-xs text-slate-200 break-all flex-1">
                      {youtube?.redirectUri ?? "Memuat..."}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyRedirectUri}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#12161F] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 shrink-0 transition cursor-pointer"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copied ? "Tersalin" : "Salin"}
                    </button>
                  </div>
                </li>
                <li>
                  <span className="font-semibold text-white">Simpan &amp; Hubungkan:</span>{" "}
                  Masukkan <strong className="text-white">Client ID</strong> dan{" "}
                  <strong className="text-white">Client Secret</strong> lalu klik{" "}
                  <strong className="text-white">Hubungkan Channel YouTube</strong>.
                </li>
              </ol>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-white">Kredensial OAuth YouTube</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Client Secret dan token OAuth dienkripsi (AES-256-GCM) sebelum disimpan ke SQLite
                  dan tidak pernah dikirim ulang ke browser.
                </p>
              </div>

              <form onSubmit={handleSaveYoutube} className="space-y-4">
                <div>
                  <label
                    htmlFor="yt-client-id"
                    className="block text-sm font-medium text-slate-200 mb-1.5"
                  >
                    Client ID
                  </label>
                  <input
                    id="yt-client-id"
                    type="text"
                    disabled={ytLoading}
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="xxxxx.apps.googleusercontent.com"
                    className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="yt-client-secret"
                      className="block text-sm font-medium text-slate-200"
                    >
                      Client Secret
                    </label>
                    {youtube?.hasClientSecret && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Terenkripsi
                      </span>
                    )}
                  </div>
                  <input
                    id="yt-client-secret"
                    type="password"
                    disabled={ytLoading}
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder={
                      youtube?.hasClientSecret
                        ? "Biarkan kosong untuk mempertahankan secret"
                        : "GOCSPX-..."
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
                  />
                </div>

                <button
                  type="submit"
                  disabled={ytSaving || ytLoading}
                  className="w-full rounded-xl border border-white/10 bg-[#171C28] px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"
                >
                  {ytSaving ? "Menyimpan..." : "Simpan Kredensial YouTube"}
                </button>
              </form>

              <div className="pt-4 border-t border-white/10 space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Status Kredensial</span>
                  {youtube?.oauthConfigured ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-medium">
                      <CheckCircle2 className="h-4 w-4" />
                      Siap digunakan
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                      <XCircle className="h-4 w-4" />
                      Belum lengkap
                    </span>
                  )}
                </div>

                {youtube?.oauthConfigured ? (
                  <a
                    href="/api/youtube/oauth/start"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition cursor-pointer"
                  >
                    <Link2 className="h-4 w-4" />
                    {channel ? "Hubungkan Ulang Channel YouTube" : "Hubungkan Channel YouTube"}
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full rounded-xl border border-white/10 bg-[#171C28] px-4 py-2.5 text-sm font-medium text-slate-500 cursor-not-allowed"
                  >
                    Simpan Client ID &amp; Secret Dulu
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === "ai" && (
        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">Koneksi 9router AI</h3>
              <p className="text-xs text-slate-400 mt-1">
                Endpoint, API key, dan pemetaan model diambil dari{" "}
                <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
                  .env
                </code>{" "}
                melalui{" "}
                <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
                  AIService.ts
                </code>
                .
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadAiHealth(true)}
              disabled={aiLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${aiLoading ? "animate-spin" : ""}`} />
              Cek Ulang
            </button>
          </div>

          {aiLoading && !aiHealth ? (
            <p className="text-sm text-slate-400">Memeriksa koneksi ke 9router...</p>
          ) : aiHealth ? (
            <div className="space-y-6">
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  aiHealth.ok
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-100"
                }`}
              >
                {aiHealth.ok ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1 text-sm">
                  <div className="font-semibold">
                    {aiHealth.ok
                      ? `Terhubung ke 9router (${aiHealth.modelsCount ?? 0} model combo terdeteksi)`
                      : "Belum terhubung ke 9router"}
                  </div>
                  <div className="text-xs opacity-90">
                    Endpoint: <code>{aiHealth.baseUrl || "-"}</code>
                  </div>
                  {aiHealth.error && <div className="text-xs opacity-90">{aiHealth.error}</div>}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-white mb-2.5">
                  Pemetaan Fitur → Model
                </h4>
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#171C28] text-slate-300 border-b border-white/10">
                      <tr>
                        <th className="px-4 py-3 font-medium">Fitur</th>
                        <th className="px-4 py-3 font-medium">Model Aktif</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {Object.entries(aiHealth.featureModels).map(([feature, model]) => (
                        <tr key={feature} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 text-slate-200">
                            {FEATURE_LABELS[feature] ?? feature}
                          </td>
                          <td className="px-4 py-3">
                            <code className="rounded-md bg-[#171C28] border border-white/10 px-2 py-0.5 text-xs text-slate-200">
                              {model}
                            </code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {aiHealth.sampleModels && aiHealth.sampleModels.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-white mb-2.5">
                    Model Combo Tersedia di 9router
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {aiHealth.sampleModels.map((modelId) => (
                      <span
                        key={modelId}
                        className="rounded-lg bg-[#171C28] border border-white/10 px-3 py-1.5 text-xs font-mono text-emerald-300"
                      >
                        {modelId}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {subTab === "audit" && (
        <div className="rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-white">Log Aktivitas</h3>
            <button
              type="button"
              onClick={() => void loadAuditLogs()}
              disabled={logsLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>

          {logsLoading ? (
            <p className="text-sm text-slate-400">Memuat log aktivitas...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-400">Belum ada log aktivitas.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#171C28] text-slate-300 border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3 font-medium">Waktu</th>
                    <th className="px-4 py-3 font-medium">Aktor</th>
                    <th className="px-4 py-3 font-medium">Aksi</th>
                    <th className="px-4 py-3 font-medium">Entitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map((item) => (
                    <tr key={item.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap tabular-nums">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-3 text-slate-200">{item.actor}</td>
                      <td className="px-4 py-3 font-medium text-white">{item.action}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {item.entity}
                        {item.entityId ? ` #${item.entityId}` : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
