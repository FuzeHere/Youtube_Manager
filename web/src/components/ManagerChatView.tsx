import { useEffect, useState, type FormEvent } from "react";
import { Bot, CheckCircle2, Send, Sparkles, User, XCircle, Youtube } from "lucide-react";
import type { NavTab } from "../App";
import { api, type AIHealth } from "../lib/api";

interface ManagerChatViewProps {
  onNavigate: (tab: NavTab) => void;
}

interface ChatMessageItem {
  id: string;
  role: "assistant" | "user";
  content: string;
  timestamp: string;
}

const QUICK_PROMPTS = [
  "Analisis performa video yang baru saya upload",
  "Nilai efektivitas skrip video ini berdasarkan data channel",
  "Rangkum semua komentar penonton minggu ini",
  "Video berikutnya sebaiknya membahas topik apa?",
];

export function ManagerChatView({ onNavigate }: ManagerChatViewProps) {
  const [aiHealth, setAiHealth] = useState<AIHealth | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Halo! Saya Personal YouTube Manager Anda. Begitu channel YouTube dihubungkan, saya akan membantu menganalisis metrik real video yang sudah Anda upload, menilai efektivitas skrip dari pola data channel, dan merangkum komentar dari seluruh video.",
      timestamp: new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    },
  ]);

  useEffect(() => {
    let active = true;
    api
      .getAiHealth()
      .then((res) => {
        if (active) setAiHealth(res.ai);
      })
      .catch(() => {
        if (active) setAiHealth(null);
      })
      .finally(() => {
        if (active) setLoadingHealth(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const now = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: ChatMessageItem = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: now,
    };

    const replyMsg: ChatMessageItem = {
      id: `a-${Date.now() + 1}`,
      role: "assistant",
      content:
        "Pertanyaan Anda sudah saya terima. Mode jawaban berbasis data real channel YouTube (metrik video, skrip, dan seluruh komentar) akan aktif penuh setelah sinkronisasi OAuth YouTube (Fase 2) dan endpoint Chat Manager AI (Fase 5) dihubungkan. Sementara itu, Anda bisa menyiapkan kredensial OAuth di menu Pengaturan.",
      timestamp: now,
    };

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    sendMessage(input);
  }

  return (
    <div className="space-y-5 flex flex-col min-h-[calc(100vh-8rem)]">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Chat Manager AI</h2>
          <p className="text-sm text-slate-400 mt-1">
            Ruang diskusi langsung dengan asisten pribadi berbasis data real channel Anda.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#12161F] px-3 py-1.5 text-xs">
            {loadingHealth ? (
              <span className="text-slate-400">Memeriksa 9router...</span>
            ) : aiHealth?.ok ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="text-emerald-300 font-medium">
                  9router aktif • {aiHealth.modelsCount ?? 0} combo
                </span>
              </>
            ) : (
              <>
                <XCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="text-amber-300 font-medium">9router belum terhubung</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#171C28] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition cursor-pointer"
          >
            <Youtube className="h-3.5 w-3.5 text-red-400" />
            Atur Channel
          </button>
        </div>
      </div>

      {/* Chat card */}
      <div className="flex-1 flex flex-col rounded-2xl border border-white/10 bg-[#12161F] overflow-hidden">
        <div className="flex-1 p-5 sm:p-6 space-y-4 overflow-y-auto max-h-[52vh]">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? "flex-row-reverse" : ""}`}
              >
                <div
                  className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
                    isUser
                      ? "bg-red-600/20 border border-red-500/30 text-red-300"
                      : "bg-[#171C28] border border-white/10 text-indigo-300"
                  }`}
                >
                  {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? "bg-red-600 text-white rounded-tr-md"
                      : "bg-[#171C28] border border-white/10 text-slate-200 rounded-tl-md"
                  }`}
                >
                  <p>{msg.content}</p>
                  <div
                    className={`mt-1.5 text-[11px] tabular-nums ${
                      isUser ? "text-red-100/80 text-right" : "text-slate-500"
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick prompts & input */}
        <div className="border-t border-white/10 bg-[#0F131B] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#171C28] px-3 py-1.5 text-xs text-slate-300 hover:border-red-500/40 hover:bg-[#1B2130] hover:text-white transition cursor-pointer"
              >
                <Sparkles className="h-3 w-3 text-red-400 shrink-0" />
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanyakan performa video, evaluasi skrip, atau ringkasan komentar..."
              className="flex-1 rounded-xl border border-white/10 bg-[#171C28] px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-red-500/70 focus:outline-none focus:ring-2 focus:ring-red-500/25 transition"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-red-600/20 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
