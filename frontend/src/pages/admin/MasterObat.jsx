import { useState, useEffect } from "react";
import { api } from "../../api/client";
import Modal from "../../components/Modal";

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
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  // ===== Ambil data dari backend =====
  const fetchObat = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await api.get("/obat");
      setObat(data);
    } catch (err) {
      setErrorMsg(
        err.message || "Gagal memuat data obat. Periksa Console untuk detail.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchObat();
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
    setForm(emptyForm);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.kode || !form.nama) {
      alert("Kode dan nama obat wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      await api.post("/obat", form);
      setShowForm(false);
      await fetchObat(); // refresh data
    } catch (err) {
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

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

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
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">Memuat data obat...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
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
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <Modal
          title="Tambah Obat"
          onClose={() => setShowForm(false)}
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
              />
            </div>
            <div className="form-group">
              <label>Nama Obat *</label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Zat Aktif</label>
              <input
                value={form.zatAktif}
                onChange={(e) => setForm({ ...form, zatAktif: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Satuan</label>
              <select
                value={form.satuan}
                onChange={(e) => setForm({ ...form, satuan: e.target.value })}
              >
                <option>Tablet</option>
                <option>Kapsul</option>
                <option>Sachet</option>
                <option>Botol</option>
                <option>Ampul</option>
              </select>
            </div>
            <div className="form-group">
              <label>Jenis</label>
              <select
                value={form.jenis}
                onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              >
                <option>Program</option>
                <option>Buffer</option>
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
                >
                  <option>TBC</option>
                  <option>Malaria</option>
                  <option>HIV/AIDS</option>
                  <option>Kusta</option>
                  <option>Hepatitis</option>
                </select>
              </div>
            )}
            <div className="form-group">
              <label>Stok Minimum</label>
              <input
                type="number"
                value={form.stokMin}
                onChange={(e) =>
                  setForm({ ...form, stokMin: Number(e.target.value) })
                }
              />
            </div>
            <div className="form-group">
              <label>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option>Aktif</option>
                <option>Nonaktif</option>
              </select>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
