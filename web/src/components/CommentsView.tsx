import { useState } from "react";
import {
  ArrowRight,
  HelpCircle,
  Lightbulb,
  MessageSquareText,
  MessageSquareWarning,
  Search,
  Youtube,
} from "lucide-react";
import type { NavTab } from "../App";

interface CommentsViewProps {
  onNavigate: (tab: NavTab) => void;
}

type CommentFilter = "all" | "question" | "feedback" | "idea";

const CATEGORY_CARDS: {
  id: Exclude<CommentFilter, "all">;
  label: string;
  desc: string;
  icon: typeof HelpCircle;
  accent: string;
}[] = [
  {
    id: "question",
    label: "Pertanyaan Penonton",
    desc: "Hal yang paling sering ditanyakan lintas video.",
    icon: HelpCircle,
    accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
  },
  {
    id: "feedback",
    label: "Masukan & Kritik",
    desc: "Saran perbaikan audio, pacing, atau penjelasan.",
    icon: MessageSquareWarning,
    accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
  },
  {
    id: "idea",
    label: "Ide Konten Audiens",
    desc: "Permintaan topik video lanjutan dari komentar.",
    icon: Lightbulb,
    accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
  },
];

export function CommentsView({ onNavigate }: CommentsViewProps) {
  const [filter, setFilter] = useState<CommentFilter>("all");
  const [query, setQuery] = useState("");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">
            Komentar Seluruh Video
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Semua komentar dari setiap video di channel Anda dikumpulkan, dirangkum, dan
            dikelompokkan agar tidak ada masukan penonton yang terlewat.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/20 transition cursor-pointer self-start sm:self-auto"
        >
          <Youtube className="h-4 w-4" />
          Hubungkan Channel
        </button>
      </div>

      {/* Category summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {CATEGORY_CARDS.map((cat) => {
          const Icon = cat.icon;
          const active = filter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(active ? "all" : cat.id)}
              className={`text-left rounded-2xl border p-5 transition cursor-pointer ${
                active
                  ? "border-red-500/40 bg-[#171C28]"
                  : "border-white/10 bg-[#12161F] hover:bg-[#171C28]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`h-9 w-9 rounded-xl border flex items-center justify-center ${cat.accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="text-2xl font-bold text-white tabular-nums">0</span>
              </div>
              <div className="mt-3.5 text-sm font-semibold text-slate-100">{cat.label}</div>
              <p className="text-xs text-slate-400 mt-1">{cat.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Search & filter bar */}
      <div className="rounded-2xl border border-white/10 bg-[#12161F] p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari komentar, nama penonton, atau judul video..."
            className="w-full rounded-xl border border-white/10 bg-[#171C28] pl-10 pr-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "Semua"],
              ["question", "Pertanyaan"],
              ["feedback", "Masukan"],
              ["idea", "Ide"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                filter === id
                  ? "bg-red-500/15 text-red-300 border border-red-500/25"
                  : "bg-[#171C28] text-slate-400 border border-white/10 hover:text-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty state */}
      <div className="rounded-2xl border border-dashed border-white/15 bg-[#12161F] p-8 sm:p-12 text-center space-y-4">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 text-violet-400 flex items-center justify-center">
          <MessageSquareText className="h-6 w-6" />
        </div>
        <div className="max-w-lg mx-auto space-y-1.5">
          <h3 className="text-lg font-semibold text-white">
            Belum Ada Komentar yang Disinkronkan
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            Setelah OAuth YouTube terhubung (Fase 2) dan fitur agregasi komentar diaktifkan
            (Fase 4), sistem akan menarik komentar dari seluruh video Anda dan menampilkan
            ringkasannya di sini.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 transition cursor-pointer"
        >
          Siapkan Koneksi YouTube <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
