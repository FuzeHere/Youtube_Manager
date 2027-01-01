import { useState, type FormEvent } from "react";
import { Lock, PlaySquare, ShieldCheck, Sparkles } from "lucide-react";
import { api, ApiError, type AuthUser } from "../lib/api";

interface LoginPageProps {
  onSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const { user } = await api.login(email, password);
      onSuccess(user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Gagal terhubung ke server. Coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#0B0D12] text-slate-100 flex items-center justify-center px-4 py-10">
      {/* Ambient crimson & slate studio glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[420px] w-[720px] rounded-full bg-red-600/15 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/4 h-[280px] w-[480px] rounded-full bg-indigo-500/10 blur-[120px]"
      />

      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#12161F]/90 backdrop-blur-xl shadow-2xl shadow-black/50 p-7 sm:p-8">
        <div className="flex items-center gap-3.5 mb-7">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-red-500 to-red-700 text-white flex items-center justify-center shadow-lg shadow-red-600/25">
            <PlaySquare className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Personal YouTube Manager
            </h1>
            <p className="text-sm text-slate-400">
              Studio analitik &amp; asisten AI pribadi untuk channel Anda
            </p>
          </div>
        </div>

        <div className="mb-6 flex items-center gap-2 rounded-xl border border-white/10 bg-[#171C28]/80 px-3.5 py-2.5 text-xs text-slate-300">
          <Sparkles className="h-4 w-4 text-red-400 shrink-0" />
          <span>
            Satu ruang kerja privat untuk metrik video real, evaluasi skrip, dan komentar audiens.
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-200"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-200 mb-1.5">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@contoh.local"
              className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-200 mb-1.5">
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-white/10 bg-[#171C28] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/40 disabled:opacity-60 transition cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            {submitting ? "Memeriksa sesi..." : "Masuk ke Studio"}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/10 flex items-start gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <p>
            Akun pemilik dibuat otomatis dari{" "}
            <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
              ADMIN_EMAIL
            </code>{" "}
            &amp;{" "}
            <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
              ADMIN_PASSWORD
            </code>{" "}
            di berkas{" "}
            <code className="rounded bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
              .env
            </code>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
