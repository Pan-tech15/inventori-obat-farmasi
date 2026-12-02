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

  useEffect(() => {
    const fetchObat = async () => {
      setLoadingObat(true);
      setErrorObat("");
      try {
        const result = await api.get("/obat");
        setDaftarObat(
          (Array.isArray(result) ? result : []).filter(
            (o) => o.status === "Aktif",
          ),
        );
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
  const selectedObatIds = items.map((i) => String(i.obatId)).filter(Boolean);
  const hasDuplicateObat =
    new Set(selectedObatIds).size !== selectedObatIds.length;

  const canSubmit =
    nomorSurat.trim() !== "" &&
    validItems.length > 0 &&
    !hasDuplicateObat &&
    !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setErrorSubmit("");
    setSubmitting(true);

    try {
      const payload = {
        nomorSurat: nomorSurat.trim(),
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
          <h2>Buat Surat Permintaan Baru</h2>
          <p>
            Ajukan daftar kebutuhan obat Program maupun Buffer ke Instalasi
            Farmasi Provinsi.
          </p>
        </div>
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          ← Kembali ke Daftar
        </button>
      </div>

      <div className="info-banner info">
        <strong>Informasi Pengajuan:</strong> Permintaan yang dikirim akan
        ditinjau oleh Operator Dinas Kesehatan Provinsi dan dialokasikan sesuai
        ketersediaan stok batch FEFO.
      </div>

      {errorSubmit && (
        <div className="info-banner danger">
          <strong>Gagal mengajukan permintaan:</strong> {errorSubmit}
        </div>
      )}

      {errorObat && (
        <div className="info-banner danger">
          <strong>Gagal memuat katalog obat:</strong> {errorObat}
        </div>
      )}

      {hasDuplicateObat && (
        <div className="info-banner warning">
          <strong>Perhatian:</strong> Terdapat item obat yang dipilih lebih dari
          satu kali. Gabungkan jumlah pada satu baris obat.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>1. Identitas Surat Permintaan</h3>
            <p>Lengkapi nomor surat dinas pengajuan dan tanggal permintaan</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Instansi Pengirim (IFK)</label>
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
            <label>Tanggal Surat *</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              disabled={submitting}
            />
          </div>
          <div className="form-group full">
            <label>Catatan / Keterangan Kebutuhan</label>
            <textarea
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Permintaan rutin kebutuhan pelayanan triwulan II"
              disabled={submitting}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>2. Daftar Item Obat yang Diminta</h3>
            <p>
              Pilih nama obat aktif dan masukkan kuantitas kebutuhan sesuai
              satuan
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={addItem}
            disabled={submitting}
          >
            + Tambah Baris Obat
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 44 }}>No</th>
                <th>Nama Obat *</th>
                <th>Kategori</th>
                <th style={{ textAlign: "right", width: 160 }}>
                  Jumlah Diminta *
                </th>
                <th style={{ width: 110 }}>Satuan</th>
                <th style={{ textAlign: "center", width: 64 }}>Hapus</th>
              </tr>
            </thead>
            <tbody>
              {loadingObat ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Memuat katalog obat aktif...
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((it, idx) => {
                  const obat = daftarObat.find(
                    (o) => String(o.id) === String(it.obatId),
                  );
                  return (
                    <tr key={idx}>
                      <td>{idx + 1}</td>
                      <td>
                        <select
                          className="table-input"
                          value={it.obatId}
                          onChange={(e) =>
                            updateItem(idx, "obatId", e.target.value)
                          }
                          disabled={submitting}
                        >
                          <option value="">— Pilih Obat —</option>
                          {daftarObat.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.nama} ({o.satuan})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        {obat ? (
                          <span
                            className={`badge ${
                              obat.jenis === "Program"
                                ? "badge-info"
                                : "badge-warning"
                            }`}
                          >
                            {obat.jenis === "Program"
                              ? `Program: ${obat.program}`
                              : "Buffer"}
                          </span>
                        ) : (
                          <span style={{ color: "var(--gray-400)" }}>—</span>
                        )}
                      </td>
                      <td className="num-col">
                        <input
                          type="number"
                          min={1}
                          className="table-input"
                          value={it.jumlahDiminta}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDiminta", e.target.value)
                          }
                          style={{ textAlign: "right" }}
                          disabled={submitting}
                        />
                      </td>
                      <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                        {obat?.satuan || "-"}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => removeItem(idx)}
                          disabled={items.length === 1 || submitting}
                          title="Hapus baris"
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

      <div className="form-actions">
        <button
          type="button"
          className="btn"
          onClick={() => navigate("/kabkota/permintaan")}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!canSubmit}
        >
          {submitting
            ? "Mengirim Pengajuan..."
            : `Ajukan Permintaan (${fmt(validItems.length)} Item)`}
        </button>
      </div>

      {!canSubmit && !submitting && (
        <div
          style={{
            textAlign: "right",
            fontSize: 11.5,
            color: "var(--gray-500)",
            marginTop: -8,
          }}
        >
          {loadingObat && "Menunggu katalog obat dimuat. "}
          {!nomorSurat.trim() && "Nomor surat permintaan wajib diisi. "}
          {validItems.length === 0 &&
            "Minimal 1 item dengan obat dan jumlah > 0. "}
          {hasDuplicateObat && "Hapus atau gabungkan baris obat yang sama."}
        </div>
      )}
    </>
  );
}
