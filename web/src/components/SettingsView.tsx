import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  XCircle,
  Youtube,
} from "lucide-react";
import {
  api,
  ApiError,
  type AIHealth,
  type AuditLogItem,
  type YoutubeSettings,
} from "../lib/api";

type SettingsSubTab = "youtube" | "ai" | "audit";

const FEATURE_LABELS: Record<string, string> = {
  default: "Default (Umum)",
  skill: "Transkrip → SKILL.md",
  comments: "Analisis Komentar",
  ideas: "Ide Judul & Thumbnail",
  report: "Ringkasan Laporan",
  strategy: "Post-mortem & Strategi",
};

export function SettingsView() {
  const [subTab, setSubTab] = useState<SettingsSubTab>("youtube");

  const [youtube, setYoutube] = useState<YoutubeSettings | null>(null);
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [ytLoading, setYtLoading] = useState(true);
  const [ytSaving, setYtSaving] = useState(false);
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
      const res = await api.getYoutubeSettings();
      setYoutube(res.youtube);
      setClientId(res.youtube.clientId);
    } finally {
      setYtLoading(false);
    }
  }

  async function loadAiHealth() {
    setAiLoading(true);
    try {
      const res = await api.getAiHealth();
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
    loadYoutube();
    loadAiHealth();
  }, []);

  useEffect(() => {
    if (subTab === "audit") {
      loadAuditLogs();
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
        text: "Kredensial YouTube berhasil disimpan. Client Secret disimpan terenkripsi di database.",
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

  async function handleCopyRedirectUri() {
    if (!youtube?.redirectUri) return;
    try {
      await navigator.clipboard.writeText(youtube.redirectUri);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: ignored if clipboard denied
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Pengaturan</h2>
        <p className="text-sm text-slate-500 mt-1">
          Konfigurasi koneksi YouTube API, status 9router AI, dan log aktivitas.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setSubTab("youtube")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "youtube"
              ? "bg-red-50 text-red-700"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Youtube className="h-4 w-4" />
          Koneksi YouTube
        </button>

        <button
          type="button"
          onClick={() => setSubTab("ai")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "ai"
              ? "bg-red-50 text-red-700"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Bot className="h-4 w-4" />
          Status AI (9router)
        </button>

        <button
          type="button"
          onClick={() => setSubTab("audit")}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "audit"
              ? "bg-red-50 text-red-700"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Activity className="h-4 w-4" />
          Log Aktivitas
        </button>
      </div>

      {subTab === "youtube" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-slate-900">
                Panduan Setup Google Cloud &amp; YouTube OAuth
              </h3>
              <a
                href="https://console.cloud.google.com/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
              >
                Buka Google Cloud <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <ol className="space-y-3 text-sm text-slate-700 list-decimal pl-5">
              <li>
                <span className="font-medium text-slate-900">Buat Project Google Cloud:</span>{" "}
                Buka Google Cloud Console lalu buat project baru, misalnya{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded text-xs">manager-youtube</code>.
              </li>
              <li>
                <span className="font-medium text-slate-900">Aktifkan API YouTube:</span>{" "}
                Masuk ke <em>APIs &amp; Services → Library</em>, lalu aktifkan{" "}
                <strong>YouTube Data API v3</strong> dan <strong>YouTube Analytics API</strong>.
              </li>
              <li>
                <span className="font-medium text-slate-900">Atur Layar Persetujuan OAuth:</span>{" "}
                Masuk ke <em>OAuth consent screen</em>, pilih <strong>External</strong>, isi nama
                aplikasi, lalu tambahkan email akun YouTube yang akan dihubungkan pada bagian{" "}
                <strong>Test users</strong> (tidak perlu verifikasi publik untuk pemakaian pribadi).
              </li>
              <li>
                <span className="font-medium text-slate-900">Buat OAuth 2.0 Client ID:</span>{" "}
                Masuk ke <em>Credentials → Create Credentials → OAuth client ID</em>, pilih tipe{" "}
                <strong>Web application</strong>.
              </li>
              <li>
                <span className="font-medium text-slate-900">
                  Masukkan Authorized Redirect URI:
                </span>{" "}
                Salin alamat di bawah ini lalu tempel pada kolom{" "}
                <em>Authorized redirect URIs</em> di Google Cloud Console:
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 p-2.5">
                  <code className="text-xs text-slate-800 break-all flex-1">
                    {youtube?.redirectUri ?? "Memuat..."}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyRedirectUri}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? "Tersalin" : "Salin"}
                  </button>
                </div>
              </li>
              <li>
                <span className="font-medium text-slate-900">Simpan Kredensial:</span>{" "}
                Salin <strong>Client ID</strong> dan <strong>Client Secret</strong> dari Google
                Cloud lalu masukkan pada formulir di samping.
              </li>
            </ol>
          </div>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Kredensial OAuth YouTube</h3>
              <p className="text-xs text-slate-500 mt-1">
                Client Secret dienkripsi (AES-256-GCM) sebelum disimpan ke SQLite dan tidak pernah
                dikirim ulang ke browser.
              </p>
            </div>

            {ytMessage && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-sm ${
                  ytMessage.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {ytMessage.text}
              </div>
            )}

            <form onSubmit={handleSaveYoutube} className="space-y-4">
              <div>
                <label htmlFor="yt-client-id" className="block text-sm font-medium text-slate-700 mb-1">
                  Client ID
                </label>
                <input
                  id="yt-client-id"
                  type="text"
                  disabled={ytLoading}
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="xxxxx.apps.googleusercontent.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="yt-client-secret" className="block text-sm font-medium text-slate-700">
                    Client Secret
                  </label>
                  {youtube?.hasClientSecret && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Tersimpan &amp; terenkripsi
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
                      ? "Kosongkan jika tidak ingin mengganti secret"
                      : "Masukkan Client Secret dari Google Cloud"
                  }
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <button
                type="submit"
                disabled={ytSaving || ytLoading}
                className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
              >
                {ytSaving ? "Menyimpan..." : "Simpan Kredensial"}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <button
                type="button"
                disabled
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-red-600/40 px-4 py-2.5 text-sm font-semibold text-white cursor-not-allowed"
              >
                <Youtube className="h-4 w-4" />
                Hubungkan Channel YouTube (Aktif di Fase 1)
              </button>
              <p className="text-xs text-slate-500">
                {youtube?.oauthConfigured
                  ? "Kredensial sudah tersimpan dan siap digunakan saat sinkronisasi OAuth YouTube diaktifkan di Fase 1."
                  : "Simpan Client ID dan Client Secret terlebih dahulu sebagai persiapan Fase 1."}
              </p>
            </div>
          </div>
        </div>
      )}

      {subTab === "ai" && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Status Layanan AI (9router)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Semua panggilan AI diarahkan dari backend melalui <code className="bg-slate-100 px-1 py-0.5 rounded">AIService</code>. API key hanya dibaca dari <code className="bg-slate-100 px-1 py-0.5 rounded">.env</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={loadAiHealth}
              disabled={aiLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${aiLoading ? "animate-spin" : ""}`} />
              Cek Ulang
            </button>
          </div>

          {aiLoading ? (
            <p className="text-sm text-slate-500">Memeriksa koneksi ke 9router...</p>
          ) : aiHealth ? (
            <div className="space-y-5">
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  aiHealth.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {aiHealth.ok ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1 text-sm">
                  <div className="font-semibold">
                    {aiHealth.ok
                      ? `Terhubung ke 9router (${aiHealth.modelsCount ?? 0} model terdeteksi)`
                      : "Belum terhubung ke 9router"}
                  </div>
                  <div className="text-xs opacity-90">
                    Endpoint: <code>{aiHealth.baseUrl || "-"}</code>
                  </div>
                  {aiHealth.error && <div className="text-xs">{aiHealth.error}</div>}
                </div>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-slate-900 mb-2">
                  Pemetaan Fitur → Model
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Fitur</th>
                        <th className="px-4 py-2.5 font-medium">Model Aktif</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Object.entries(aiHealth.featureModels).map(([feature, model]) => (
                        <tr key={feature}>
                          <td className="px-4 py-2.5 text-slate-800">
                            {FEATURE_LABELS[feature] ?? feature}
                          </td>
                          <td className="px-4 py-2.5">
                            <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-800">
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
                  <h4 className="text-sm font-semibold text-slate-900 mb-2">
                    Contoh Model Tersedia di 9router
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {aiHealth.sampleModels.map((modelId) => (
                      <span
                        key={modelId}
                        className="rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-mono text-slate-700"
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
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-slate-900">Log Aktivitas</h3>
            <button
              type="button"
              onClick={loadAuditLogs}
              disabled={logsLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${logsLoading ? "animate-spin" : ""}`} />
              Muat Ulang
            </button>
          </div>

          {logsLoading ? (
            <p className="text-sm text-slate-500">Memuat log...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada catatan log.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Waktu</th>
                    <th className="px-4 py-2.5 font-medium">Aktor</th>
                    <th className="px-4 py-2.5 font-medium">Aksi</th>
                    <th className="px-4 py-2.5 font-medium">Entitas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">{item.actor}</td>
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-800">{item.action}</td>
                      <td className="px-4 py-2.5 text-slate-600">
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
