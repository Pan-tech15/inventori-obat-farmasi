import { useState, useEffect } from "react";
import { api } from "../../api/client";
import Modal from "../../components/Modal";

const DEFAULT_SATUAN = [
  "Tablet",
  "Kapsul",
  "Sachet",
  "Botol",
  "Ampul",
  "Vial",
  "Tube",
];
const DEFAULT_PROGRAM = ["TBC", "Malaria", "HIV/AIDS", "Kusta", "Hepatitis"];

const emptyForm = {
  kode: "",
  nama: "",
  zatAktif: "",
  satuan: "Tablet",
  jenis: "Buffer",
  program: "Umum",
  stokMin: 0,
  status: "Aktif",
};

export default function MasterObat() {
  const [obat, setObat] = useState([]);
  const [opsiSatuan, setOpsiSatuan] = useState(DEFAULT_SATUAN);
  const [opsiProgram, setOpsiProgram] = useState(DEFAULT_PROGRAM);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [dataObat, dataRef] = await Promise.all([
        api.get("/obat"),
        api.get("/referensi").catch((err) => {
          console.warn(
            "[MasterObat] Gagal memuat referensi tambahan, gunakan default:",
            err,
          );
          return [];
        }),
      ]);

      setObat(Array.isArray(dataObat) ? dataObat : []);

      const refList = Array.isArray(dataRef) ? dataRef : [];
      const refSatuan = refList
        .filter((r) => r.tipe === "satuan")
        .map((r) => r.nama);
      const refProgram = refList
        .filter((r) => r.tipe === "jenisProgram")
        .map((r) => r.nama);

      if (refSatuan.length > 0) setOpsiSatuan(refSatuan);
      if (refProgram.length > 0) setOpsiProgram(refProgram);
    } catch (err) {
      console.error("[MasterObat] Gagal memuat data obat:", err);
      setErrorMsg(err.message || "Gagal memuat data obat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = obat.filter((o) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      (o.nama || "").toLowerCase().includes(q) ||
      (o.kode || "").toLowerCase().includes(q) ||
      (o.zatAktif || "").toLowerCase().includes(q);
    const matchJenis = !filterJenis || o.jenis === filterJenis;
    const matchStatus = !filterStatus || o.status === filterStatus;
    return matchSearch && matchJenis && matchStatus;
  });

  const openTambah = () => {
    setEditId(null);
    setForm({
      ...emptyForm,
      satuan: opsiSatuan[0] || "Tablet",
    });
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditId(item.id);
    setForm({
      kode: item.kode || "",
      nama: item.nama || "",
      zatAktif: item.zatAktif || "",
      satuan: item.satuan || opsiSatuan[0] || "Tablet",
      jenis: item.jenis || "Buffer",
      program:
        item.jenis === "Program" ? item.program || opsiProgram[0] : "Umum",
      stokMin: item.stokMin ?? 0,
      status: item.status || "Aktif",
    });
    setShowForm(true);
  };

  const handleJenisChange = (newJenis) => {
    setForm({
      ...form,
      jenis: newJenis,
      program: newJenis === "Program" ? opsiProgram[0] || "TBC" : "Umum",
    });
  };

  const handleSave = async () => {
    if (!form.kode.trim() || !form.nama.trim()) {
      alert("Kode dan nama obat wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/obat/${editId}`, form);
      } else {
        await api.post("/obat", form);
      }
      setShowForm(false);
      await fetchData();
    } catch (err) {
      console.error("[MasterObat] Gagal menyimpan obat:", err);
      alert(`Gagal menyimpan obat:\n${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const aktifCount = obat.filter((o) => o.status === "Aktif").length;
  const programCount = obat.filter((o) => o.jenis === "Program").length;
  const bufferCount = obat.filter((o) => o.jenis === "Buffer").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Master Data Obat</h2>
          <p>
            Kelola katalog standar obat Program dan obat Buffer untuk seluruh
            transaksi inventori.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openTambah}>
          + Tambah Obat Baru
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchData}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card accent-slate">
          <div className="label">Total Katalog Obat</div>
          <div className="value">{obat.length}</div>
          <div className="desc">Item terdaftar di master</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Obat Aktif</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {aktifCount}
          </div>
          <div className="desc">
            {obat.length - aktifCount} item dinonaktifkan
          </div>
        </div>
        <div className="stat-card accent-teal">
          <div className="label">Obat Program</div>
          <div className="value">{programCount}</div>
          <div className="desc">Alokasi program kesehatan</div>
        </div>
        <div className="stat-card accent-amber">
          <div className="label">Obat Buffer</div>
          <div className="value">{bufferCount}</div>
          <div className="desc">Persediaan penyangga daerah</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="segmented-group">
            {[
              { key: "", label: "Semua Kategori" },
              { key: "Program", label: "Program" },
              { key: "Buffer", label: "Buffer" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                className={`segmented-btn ${filterJenis === t.key ? "active" : ""}`}
                onClick={() => setFilterJenis(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari kode, nama obat, atau zat aktif..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 240 }}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} obat</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Obat</th>
                <th>Zat Aktif</th>
                <th>Satuan</th>
                <th>Kategori</th>
                <th>Program Spesifik</th>
                <th style={{ textAlign: "right" }}>Stok Minimum</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">
                      Memuat katalog master obat...
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">
                      Tidak ada item obat yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <code>{o.kode}</code>
                    </td>
                    <td className="cell-title">{o.nama}</td>
                    <td style={{ color: "var(--gray-600)" }}>
                      {o.zatAktif || "-"}
                    </td>
                    <td>{o.satuan}</td>
                    <td>
                      <span
                        className={`badge ${o.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                      >
                        {o.jenis}
                      </span>
                    </td>
                    <td>
                      {o.jenis === "Program" ? (
                        <strong>{o.program}</strong>
                      ) : (
                        <span style={{ color: "var(--gray-400)" }}>—</span>
                      )}
                    </td>
                    <td className="num-col">
                      {(o.stokMin || 0).toLocaleString("id-ID")}
                    </td>
                    <td>
                      <span
                        className={`badge ${o.status === "Aktif" ? "badge-success" : "badge-gray"}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="num-col">
                      <button
                        className="btn btn-sm"
                        onClick={() => openEdit(o)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <Modal
          title={editId ? "Edit Master Obat" : "Tambah Master Obat Baru"}
          onClose={() => !saving && setShowForm(false)}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Batal
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Menyimpan..." : "Simpan Data Obat"}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <div className="form-group">
              <label>Kode Obat *</label>
              <input
                value={form.kode}
                onChange={(e) => setForm({ ...form, kode: e.target.value })}
                placeholder="Contoh: OBT-001"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Nama Obat *</label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: Paracetamol 500 mg"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Zat Aktif</label>
              <input
                value={form.zatAktif}
                onChange={(e) => setForm({ ...form, zatAktif: e.target.value })}
                placeholder="Contoh: Paracetamol"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Satuan</label>
              <select
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
                disabled={saving}
              >
                {!opsiSatuan.includes(form.satuan) && form.satuan && (
                  <option value={form.satuan}>{form.satuan}</option>
                )}
                {opsiSatuan.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Kategori Obat</label>
              <select
                value={form.jenis}
                onChange={(e) => handleJenisChange(e.target.value)}
                disabled={saving}
              >
                <option value="Buffer">Buffer</option>
                <option value="Program">Program</option>
              </select>
            </div>
            {form.jenis === "Program" && (
              <div className="form-group">
                <label>Program Spesifik</label>
                <select
                  value={form.program}
                  onChange={(e) =>
                    setForm({ ...form, program: e.target.value })
                  }
                  disabled={saving}
                >
                  {!opsiProgram.includes(form.program) &&
                    form.program &&
                    form.program !== "Umum" && (
                      <option value={form.program}>{form.program}</option>
                    )}
                  {opsiProgram.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label>Stok Minimum</label>
              <input
                type="number"
                min={0}
                value={form.stokMin}
                onChange={(e) =>
                  setForm({ ...form, stokMin: Number(e.target.value) })
                }
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                disabled={saving}
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
