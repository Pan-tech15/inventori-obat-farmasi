import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function FormPermintaanKabKota() {
  const navigate = useNavigate();
  const session = JSON.parse(localStorage.getItem("session") || "{}");
  const kabKota = session.kabKota || "";

  const today = new Date().toLocaleDateString("en-CA");
  const [daftarObat, setDaftarObat] = useState([]);
  const [loadingObat, setLoadingObat] = useState(true);
  const [errorObat, setErrorObat] = useState("");

  const [nomorSurat, setNomorSurat] = useState("");
  const [tanggal, setTanggal] = useState(today);
  const [catatan, setCatatan] = useState("");
  const [items, setItems] = useState([{ obatId: "", jumlahDiminta: 0 }]);
  const [submitting, setSubmitting] = useState(false);
  const [errorSubmit, setErrorSubmit] = useState("");

  // Fetch daftar obat untuk dropdown
  useEffect(() => {
    const fetchObat = async () => {
      setLoadingObat(true);
      setErrorObat("");
      try {
        const result = await api.get("/obat");
        setDaftarObat(result.filter((o) => o.status === "Aktif"));
      } catch (err) {
        console.error("[FormPermintaanKabKota] Gagal fetch obat:", err);
        setErrorObat(err.message || "Gagal memuat daftar obat.");
      } finally {
        setLoadingObat(false);
      }
    };
    fetchObat();
  }, []);

  const updateItem = (idx, field, value) => {
    const next = [...items];
    next[idx] = { ...next[idx], [field]: value };
    setItems(next);
  };

  const addItem = () => setItems([...items, { obatId: "", jumlahDiminta: 0 }]);
  const removeItem = (idx) => setItems(items.filter((_, i) => i !== idx));

  const validItems = items.filter(
    (i) => i.obatId && Number(i.jumlahDiminta) > 0,
  );
  const canSubmit =
    nomorSurat.trim() !== "" && validItems.length > 0 && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorSubmit("");
    setSubmitting(true);

    try {
      const payload = {
        nomorSurat,
        tanggal,
        catatan,
        items: validItems.map((i) => ({
          obatId: Number(i.obatId),
          jumlahDiminta: Number(i.jumlahDiminta),
        })),
      };

      await api.post("/permintaan", payload);
      alert(`Permintaan ${nomorSurat} berhasil diajukan.`);
      navigate("/kabkota/permintaan");
    } catch (err) {
      console.error("[FormPermintaanKabKota] Gagal submit:", err);
      setErrorSubmit(err.message || "Gagal mengajukan permintaan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Buat Permintaan Baru</h2>
          <p>Ajukan permintaan obat ke Dinas Kesehatan Provinsi</p>
        </div>
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          Kembali
        </button>
      </div>

      <div className="info-banner info">
        <strong>Catatan:</strong> Permintaan ini akan ditinjau oleh Operator
        Dinas Kesehatan Provinsi. Jumlah yang disetujui dapat berbeda dari
        jumlah yang diminta, bergantung pada ketersediaan stok.
      </div>

      {errorSubmit && (
        <div className="info-banner danger">
          <strong>Gagal submit:</strong> {errorSubmit}
        </div>
      )}

      {errorObat && (
        <div className="info-banner danger">
          <strong>Gagal memuat daftar obat:</strong> {errorObat}
        </div>
      )}

      <div className="card">
        <div className="section-title">Informasi Permintaan</div>
        <div className="form-grid">
          <div className="form-group">
            <label>Pengirim</label>
            <input value={kabKota} disabled />
          </div>
          <div className="form-group">
            <label>Nomor Surat Permintaan *</label>
            <input
              value={nomorSurat}
              onChange={(e) => setNomorSurat(e.target.value)}
              placeholder="Contoh: PRM/MND/2026/002"
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Tanggal</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              disabled={submitting}
            />
          </div>
          <div className="form-group full">
            <label>Catatan</label>
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Kebutuhan triwulan berikutnya"
              disabled={submitting}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <div className="section-title" style={{ marginBottom: 0 }}>
            Item Obat yang Diminta
          </div>
          <button
            className="btn btn-sm"
            onClick={addItem}
            disabled={submitting}
          >
            + Tambah Item
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Jenis</th>
                <th style={{ textAlign: "right" }}>Jumlah Diminta *</th>
                <th style={{ textAlign: "center" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loadingObat ? (
                <tr>
                  <td colSpan={4}>
                    <div className="empty-state">Memuat daftar obat...</div>
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const obat = daftarObat.find(
                    (o) => String(o.id) === String(it.obatId),
                  );
                  return (
                    <tr key={idx}>
                      <td>
                        <select
                          value={it.obatId}
                          onChange={(e) =>
                            updateItem(idx, "obatId", e.target.value)
                          }
                          style={{ width: "100%", padding: "4px 8px" }}
                          disabled={submitting}
                        >
                          <option value="">— Pilih Obat —</option>
                          {daftarObat.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.nama}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {obat ? (
                          <span
                            className={`badge ${obat.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                          >
                            {obat.jenis === "Program"
                              ? `Program: ${obat.program}`
                              : "Buffer"}
                          </span>
                        ) : (
                          <span
                            style={{ fontSize: 11, color: "var(--gray-400)" }}
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <input
                          type="number"
                          min={1}
                          value={it.jumlahDiminta}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDiminta", e.target.value)
                          }
                          style={{
                            width: 120,
                            padding: "4px 8px",
                            textAlign: "right",
                          }}
                          disabled={submitting}
                        />
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => removeItem(idx)}
                          disabled={items.length === 1 || submitting}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <button
          className="btn"
          onClick={() => navigate("/kabkota/permintaan")}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {submitting ? "Mengirim..." : "Ajukan Permintaan"}
        </button>
      </div>
      {!canSubmit && !submitting && (
        <div
          style={{
            textAlign: "right",
            fontSize: 11,
            color: "var(--gray-600)",
            marginTop: 6,
          }}
        >
          {loadingObat && "Menunggu daftar obat dimuat. "}
          {!nomorSurat.trim() && "Nomor surat wajib diisi. "}
          {validItems.length === 0 &&
            "Minimal 1 item dengan obat dan jumlah > 0."}
        </div>
      )}
    </>
  );
}
