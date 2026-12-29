import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";
import { api, ApiError, type Creator, type CreatorStatus } from "../lib/api";

const STATUS_LABELS: Record<CreatorStatus, { label: string; className: string }> = {
  active: { label: "Aktif", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  paused: { label: "Jeda", className: "bg-amber-50 text-amber-700 border-amber-200" },
  archived: { label: "Arsip", className: "bg-slate-100 text-slate-600 border-slate-200" },
};

interface CreatorFormState {
  name: string;
  niche: string;
  status: CreatorStatus;
  notes: string;
}

const emptyForm: CreatorFormState = {
  name: "",
  niche: "",
  status: "active",
  notes: "",
};

export function CreatorsView() {
  const [creators, setCreators] = useState<Creator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | CreatorStatus>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCreator, setEditingCreator] = useState<Creator | null>(null);
  const [form, setForm] = useState<CreatorFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadCreators() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listCreators();
      setCreators(res.creators);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat daftar kreator.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCreators();
  }, []);

  function openCreate() {
    setEditingCreator(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(creator: Creator) {
    setEditingCreator(creator);
    setForm({
      name: creator.name,
      niche: creator.niche,
      status: creator.status,
      notes: creator.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      if (editingCreator) {
        const { creator } = await api.updateCreator(editingCreator.id, form);
        setCreators((prev) => prev.map((c) => (c.id === creator.id ? creator : c)));
      } else {
        const { creator } = await api.createCreator(form);
        setCreators((prev) => [creator, ...prev]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Gagal menyimpan kreator.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(creator: Creator) {
    const confirmed = window.confirm(
      `Hapus kreator "${creator.name}"? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    try {
      await api.deleteCreator(creator.id);
      setCreators((prev) => prev.filter((c) => c.id !== creator.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menghapus kreator.");
    }
  }

  const filtered = creators.filter((c) => {
    const matchesStatus = statusFilter === "all" || c.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.niche.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Kreator</h2>
          <p className="text-sm text-slate-500 mt-1">
            Daftar kreator YouTube yang sedang Anda kelola.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Tambah Kreator
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, niche, atau catatan..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "all" | CreatorStatus)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
        >
          <option value="all">Semua status</option>
          <option value="active">Aktif</option>
          <option value="paused">Jeda</option>
          <option value="archived">Arsip</option>
        </select>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Memuat daftar kreator...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <Users className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="font-medium text-slate-800">
            {creators.length === 0 ? "Belum ada kreator" : "Tidak ada kreator yang cocok"}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {creators.length === 0
              ? "Tambahkan kreator pertama untuk mulai mengelola channel mereka."
              : "Ubah kata kunci pencarian atau filter status."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((creator) => {
            const badge = STATUS_LABELS[creator.status] ?? STATUS_LABELS.active;
            return (
              <div
                key={creator.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900 text-base">{creator.name}</h3>
                      <p className="text-sm text-slate-500 mt-0.5">
                        {creator.niche || "Niche belum diisi"}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {creator.notes && (
                    <p className="mt-3 text-sm text-slate-600 whitespace-pre-line line-clamp-3">
                      {creator.notes}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-400">
                    Diperbarui {new Date(creator.updatedAt).toLocaleDateString("id-ID")}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(creator)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(creator)}
                      className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900">
                {editingCreator ? "Ubah Kreator" : "Tambah Kreator Baru"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="creator-name" className="block text-sm font-medium text-slate-700 mb-1">
                  Nama Kreator / Channel
                </label>
                <input
                  id="creator-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: Raka Tech"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="creator-niche" className="block text-sm font-medium text-slate-700 mb-1">
                    Niche / Kategori
                  </label>
                  <input
                    id="creator-niche"
                    type="text"
                    value={form.niche}
                    onChange={(e) => setForm({ ...form, niche: e.target.value })}
                    placeholder="Contoh: Teknologi, Edukasi"
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="creator-status" className="block text-sm font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    id="creator-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CreatorStatus })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                  >
                    <option value="active">Aktif</option>
                    <option value="paused">Jeda</option>
                    <option value="archived">Arsip</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="creator-notes" className="block text-sm font-medium text-slate-700 mb-1">
                  Catatan
                </label>
                <textarea
                  id="creator-notes"
                  rows={4}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Jadwal upload, target audiens, kontak penting, atau catatan kontrak..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
