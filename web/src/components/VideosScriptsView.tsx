import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  BarChart3,
  Clock,
  Eye,
  FileText,
  Film,
  Heart,
  Info,
  MessageSquare,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Youtube,
} from "lucide-react";
import type { NavTab } from "../App";
import { api, ApiError, type ConnectedChannel, type YoutubeVideoItem } from "../lib/api";

interface VideosScriptsViewProps {
  onNavigate: (tab: NavTab) => void;
  onChannelChange?: () => void;
}

type VideoSubTab = "videos" | "scripts";

const PLANNED_METRICS = [
  { label: "Views", icon: Eye, desc: "Total tayangan tiap video" },
  { label: "Watch Time", icon: Clock, desc: "Total jam/menit tonton" },
  { label: "Retensi / AVD", icon: TrendingUp, desc: "Durasi tonton rata-rata" },
  { label: "Likes", icon: Heart, desc: "Sinyal kepuasan penonton" },
  { label: "Komentar", icon: MessageSquare, desc: "Diskusi & pertanyaan audiens" },
  { label: "Impresi & CTR", icon: BarChart3, desc: "Daya tarik judul & thumbnail" },
];

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return "0:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function VideosScriptsView({ onNavigate, onChannelChange }: VideosScriptsViewProps) {
  const [subTab, setSubTab] = useState<VideoSubTab>("videos");
  const [channel, setChannel] = useState<ConnectedChannel | null>(null);
  const [videos, setVideos] = useState<YoutubeVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [scriptTitle, setScriptTitle] = useState("");
  const [scriptBody, setScriptBody] = useState("");
  const [previewNotice, setPreviewNotice] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const [statusRes, videosRes] = await Promise.all([
        api.getYoutubeStatus(),
        api.listYoutubeVideos(),
      ]);
      setChannel(statusRes.channel);
      setVideos(videosRes.videos);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleSync() {
    setSyncing(true);
    setSyncError(null);
    try {
      const res = await api.syncYoutube();
      setChannel(res.channel);
      const listRes = await api.listYoutubeVideos();
      setVideos(listRes.videos);
      onChannelChange?.();
    } catch (err) {
      setSyncError(err instanceof ApiError ? err.message : "Gagal menyinkronkan video.");
    } finally {
      setSyncing(false);
    }
  }

  function handlePreviewAnalyze(event: FormEvent) {
    event.preventDefault();
    setPreviewNotice(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Video &amp; Evaluasi Skrip
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Analisis performa metrik real video Anda dan ukur efektivitas skrip sebelum atau
            sesudah upload.
          </p>
        </div>

        {channel ? (
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28] px-4 py-2 text-sm font-medium text-slate-100 hover:bg-white/10 disabled:opacity-60 transition cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Menyinkronkan..." : "Sinkronkan Video"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/20 transition cursor-pointer self-start sm:self-auto"
          >
            <Youtube className="h-4 w-4" />
            Hubungkan Channel
          </button>
        )}
      </div>

      {/* Sub tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setSubTab("videos")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "videos"
              ? "bg-red-500/15 text-red-300 border border-red-500/25"
              : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
          }`}
        >
          <Film className="h-4 w-4" />
          Daftar Video {videos.length > 0 ? `(${videos.length})` : ""}
        </button>

        <button
          type="button"
          onClick={() => setSubTab("scripts")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition cursor-pointer ${
            subTab === "scripts"
              ? "bg-red-500/15 text-red-300 border border-red-500/25"
              : "text-slate-400 border border-transparent hover:bg-white/5 hover:text-slate-100"
          }`}
        >
          <FileText className="h-4 w-4" />
          Evaluasi Skrip
        </button>
      </div>

      {syncError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {syncError}
        </div>
      )}

      {subTab === "videos" && (
        <div className="space-y-6">
          {loading ? (
            <div className="rounded-2xl border border-white/10 bg-[#12161F] p-8 text-center text-sm text-slate-400">
              Memuat daftar video...
            </div>
          ) : videos.length > 0 ? (
            <div className="grid grid-cols-1 gap-4">
              {videos.map((v) => (
                <article
                  key={v.youtubeVideoId}
                  className="rounded-2xl border border-white/10 bg-[#12161F] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 hover:border-white/20 transition"
                >
                  <a
                    href={`https://www.youtube.com/watch?v=${v.youtubeVideoId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="relative sm:w-52 aspect-video rounded-xl overflow-hidden bg-[#171C28] border border-white/10 shrink-0 block"
                  >
                    {v.thumbnailUrl ? (
                      <img
                        src={v.thumbnailUrl}
                        alt={v.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        <Film className="h-6 w-6" />
                      </div>
                    )}
                    <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-mono text-white tabular-nums">
                      {formatDuration(v.durationSec)}
                    </span>
                  </a>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div>
                      <a
                        href={`https://www.youtube.com/watch?v=${v.youtubeVideoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-white hover:text-red-300 transition line-clamp-2"
                      >
                        {v.title}
                      </a>
                      <p className="text-xs text-slate-400 mt-1 tabular-nums">
                        Tayang {new Date(v.publishedAt).toLocaleDateString("id-ID", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 text-xs">
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">Views</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.views.toLocaleString("id-ID")}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">Likes</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.likes.toLocaleString("id-ID")}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">Komentar</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.commentsCount.toLocaleString("id-ID")}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">Watch (mnt)</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.watchMinutes > 0 ? v.watchMinutes.toLocaleString("id-ID") : "-"}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">AVD</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.avgViewDurationSec > 0 ? formatDuration(v.avgViewDurationSec) : "-"}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#171C28] border border-white/5 px-2.5 py-2">
                        <div className="text-slate-400">Retensi</div>
                        <div className="font-semibold text-white tabular-nums mt-0.5">
                          {v.avgViewPercentage > 0 ? `${v.avgViewPercentage}%` : "-"}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : channel ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#12161F] p-8 sm:p-10 text-center space-y-4">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 flex items-center justify-center">
                <Film className="h-6 w-6" />
              </div>
              <div className="max-w-lg mx-auto space-y-1.5">
                <h3 className="text-lg font-semibold text-white">
                  Belum Ada Video Tersinkron
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Channel <strong className="text-white">{channel.channelTitle}</strong> sudah
                  terhubung. Klik tombol di bawah untuk menarik daftar video &amp; metrik real.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSync}
                disabled={syncing}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 disabled:opacity-60 transition cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
                {syncing ? "Menyinkronkan..." : "Sinkronkan Sekarang"}
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#12161F] p-8 sm:p-10 text-center space-y-4">
                <div className="mx-auto h-12 w-12 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center">
                  <Film className="h-6 w-6" />
                </div>
                <div className="max-w-lg mx-auto space-y-1.5">
                  <h3 className="text-lg font-semibold text-white">
                    Menunggu Sinkronisasi Channel YouTube
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Hubungkan channel YouTube Anda di menu Pengaturan untuk menampilkan seluruh
                    video yang pernah di-upload lengkap dengan metrik real dari YouTube Data &amp;
                    Analytics API.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("settings")}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition cursor-pointer"
                >
                  Atur &amp; Hubungkan YouTube <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Metrik Real yang Akan Dianalisis
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {PLANNED_METRICS.map((metric) => {
                    const Icon = metric.icon;
                    return (
                      <div
                        key={metric.label}
                        className="rounded-xl border border-white/10 bg-[#12161F] p-4 flex items-start gap-3"
                      >
                        <div className="h-9 w-9 rounded-lg bg-[#171C28] border border-white/10 text-slate-300 flex items-center justify-center shrink-0">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-100">
                            {metric.label}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">{metric.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === "scripts" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePreviewAnalyze}
            className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-4"
          >
            <div>
              <h3 className="text-lg font-semibold text-white">Draf Skrip Video</h3>
              <p className="text-xs text-slate-400 mt-1">
                Tempel skrip video (video yang sudah tayang maupun rencana baru) untuk dinilai
                efektivitasnya berdasarkan pola data real channel Anda.
              </p>
            </div>

            <div>
              <label
                htmlFor="script-title"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Judul Video / Topik
              </label>
              <input
                id="script-title"
                type="text"
                value={scriptTitle}
                onChange={(e) => setScriptTitle(e.target.value)}
                placeholder="Contoh: 5 Kesalahan Edit Video yang Bikin Penonton Pergi di 30 Detik Pertama"
                className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
              />
            </div>

            <div>
              <label
                htmlFor="script-body"
                className="block text-sm font-medium text-slate-200 mb-1.5"
              >
                Isi Skrip
              </label>
              <textarea
                id="script-body"
                rows={10}
                value={scriptBody}
                onChange={(e) => setScriptBody(e.target.value)}
                placeholder="Tulis atau tempel hook, intro, poin utama, dan penutup skrip Anda di sini..."
                className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs text-slate-400 tabular-nums">
                {scriptBody.trim() ? `${scriptBody.trim().split(/\s+/).length} kata` : "0 kata"}
              </span>
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                Analisis Efektivitas Skrip
              </button>
            </div>

            {previewNotice && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
                <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
                <span>
                  Evaluasi skrip AI berbasis data real channel akan diaktifkan di Tahap 3. Draf
                  Anda tetap aman di tampilan ini.
                </span>
              </div>
            )}
          </form>

          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#12161F] p-6 space-y-4">
            <h3 className="text-lg font-semibold text-white">Yang Akan Dinilai Manager AI</h3>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="rounded-xl border border-white/10 bg-[#171C28] p-3.5">
                <div className="font-semibold text-white text-sm">Kekuatan Hook 30 Detik</div>
                <p className="text-xs text-slate-400 mt-1">
                  Seberapa cepat skrip membuka konflik/janji nilai dibanding video retensi tinggi
                  di channel Anda.
                </p>
              </li>
              <li className="rounded-xl border border-white/10 bg-[#171C28] p-3.5">
                <div className="font-semibold text-white text-sm">Pacing &amp; Risiko Drop-off</div>
                <p className="text-xs text-slate-400 mt-1">
                  Mendeteksi paragraf bertele-tele atau bagian transisi yang rawan membuat
                  penonton menutup video.
                </p>
              </li>
              <li className="rounded-xl border border-white/10 bg-[#171C28] p-3.5">
                <div className="font-semibold text-white text-sm">Kecocokan dengan Data Channel</div>
                <p className="text-xs text-slate-400 mt-1">
                  Membandingkan sudut pandang, durasi estimasi, dan CTA dengan performa video
                  nyata Anda sebelumnya.
                </p>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
