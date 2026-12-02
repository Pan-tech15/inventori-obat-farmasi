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

      setObat(dataObat);

      const refSatuan = dataRef
        .filter((r) => r.tipe === "satuan")
        .map((r) => r.nama);
      const refProgram = dataRef
        .filter((r) => r.tipe === "jenisProgram")
        .map((r) => r.nama);

      if (refSatuan.length > 0) setOpsiSatuan(refSatuan);
      if (refProgram.length > 0) setOpsiProgram(refProgram);
    } catch (err) {
      console.error("[MasterObat] Gagal memuat data obat:", err);
      setErrorMsg(
        err.message || "Gagal memuat data obat. Periksa Console untuk detail.",
      );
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
      o.nama.toLowerCase().includes(q) ||
      o.kode.toLowerCase().includes(q) ||
      (o.zatAktif || "").toLowerCase().includes(q);
    const matchJenis = !filterJenis || o.jenis === filterJenis;
    return matchSearch && matchJenis;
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

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Master Data Obat</h2>
          <p>Kelola daftar obat program dan buffer.</p>
        </div>
        <button className="btn btn-primary" onClick={openTambah}>
          + Tambah Obat
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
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

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari kode, nama, zat aktif..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Jenis</option>
            <option value="Program">Program</option>
            <option value="Buffer">Buffer</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {filtered.length} obat
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama Obat</th>
                <th>Zat Aktif</th>
                <th>Satuan</th>
                <th>Jenis</th>
                <th>Program Spesifik</th>
                <th>Stok Min</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">Memuat data obat...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">
                      Tidak ada obat yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <code>{o.kode}</code>
                    </td>
                    <td>{o.nama}</td>
                    <td>{o.zatAktif || "-"}</td>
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
                        <span style={{ color: "var(--gray-400)" }}>-</span>
                      )}
                    </td>
                    <td>{(o.stokMin || 0).toLocaleString("id-ID")}</td>
                    <td>
                      <span
                        className={`badge ${o.status === "Aktif" ? "badge-success" : "badge-gray"}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td>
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
          title={editId ? "Edit Obat" : "Tambah Obat"}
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
                {saving ? "Menyimpan..." : "Simpan"}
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
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Nama Obat *</label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Zat Aktif</label>
              <input
                value={form.zatAktif}
                onChange={(e) => setForm({ ...form, zatAktif: e.target.value })}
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
              <label>Jenis</label>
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
