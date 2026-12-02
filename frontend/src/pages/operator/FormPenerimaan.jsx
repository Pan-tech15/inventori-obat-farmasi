import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const emptyItem = {
  obatId: "",
  noBatch: "",
  expiry: "",
  jumlahDokumen: 0,
  jumlahDiterima: 0,
  hargaSatuan: 0,
  pabrik: "",
};

export default function FormPenerimaan() {
  const navigate = useNavigate();
  const [daftarObat, setDaftarObat] = useState([]);
  const [loadingObat, setLoadingObat] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    noSPB: "",
    noSBBK: "",
    tanggal: new Date().toLocaleDateString("en-CA"),
    asal: "Kemenkes RI",
    sumberAnggaran: "APBN Kemenkes",
    catatan: "",
    items: [{ ...emptyItem }],
  });

  useEffect(() => {
    const fetchObat = async () => {
      try {
        const result = await api.get("/obat");
        setDaftarObat(
          (Array.isArray(result) ? result : []).filter(
            (o) => o.status === "Aktif",
          ),
        );
      } catch (err) {
        console.error("[FormPenerimaan] Gagal fetch obat:", err);
        setErrorMsg("Gagal memuat daftar obat.");
      } finally {
        setLoadingObat(false);
      }
    };
    fetchObat();
  }, []);

  const updateItem = (idx, field, value) => {
    const items = [...form.items];
    items[idx] = { ...items[idx], [field]: value };
    setForm({ ...form, items });
  };

  const addItem = () =>
    setForm({ ...form, items: [...form.items, { ...emptyItem }] });
  const removeItem = (idx) =>
    setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });

  const totalDokumen = form.items.reduce(
    (s, i) => s + Number(i.jumlahDokumen || 0),
    0,
  );
  const totalDiterima = form.items.reduce(
    (s, i) => s + Number(i.jumlahDiterima || 0),
    0,
  );
  const adaLebih = form.items.some(
    (i) => Number(i.jumlahDiterima) > Number(i.jumlahDokumen),
  );
  const adaKurang = form.items.some(
    (i) => Number(i.jumlahDiterima) < Number(i.jumlahDokumen),
  );

  let prediksiStatus = "Selesai";
  if (adaLebih) prediksiStatus = "Ada Ketidaksesuaian (Discrepancy)";
  else if (adaKurang) prediksiStatus = "Diterima Sebagian (Parsial)";

  const handleSave = async () => {
    setErrorMsg("");
    if (!form.noSPB) {
      setErrorMsg("No SPB wajib diisi.");
      return;
    }

    const hasEmptyItem = form.items.some(
      (i) =>
        !i.obatId || !i.noBatch || !i.expiry || Number(i.jumlahDiterima) <= 0,
    );
    if (hasEmptyItem) {
      setErrorMsg(
        "Semua item wajib memiliki Obat, No Batch, Expiry, dan Jumlah Diterima > 0.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        items: form.items.map((i) => ({
          ...i,
          obatId: Number(i.obatId),
          jumlahDokumen: Number(i.jumlahDokumen),
          jumlahDiterima: Number(i.jumlahDiterima),
          hargaSatuan: Number(i.hargaSatuan),
        })),
      };

      const response = await api.post("/penerimaan", payload);
      alert(`Berhasil! ${response.message}`);
      navigate("/operator/penerimaan");
    } catch (err) {
      console.error("[FormPenerimaan] Gagal simpan:", err);
      setErrorMsg(err.message || "Gagal menyimpan penerimaan.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Catat Penerimaan Baru</h2>
          <p>
            Input dokumen penerimaan obat dari pusat. Stok batch bertambah
            otomatis apabila jumlah diterima sesuai dokumen.
          </p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
        >
          ← Kembali
        </button>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>1. Informasi Dokumen Pengiriman</h3>
            <p>
              Nomor surat pengantar barang, tanggal terima, dan sumber anggaran
            </p>
          </div>
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>No. SPB *</label>
            <input
              value={form.noSPB}
              onChange={(e) => setForm({ ...form, noSPB: e.target.value })}
              placeholder="Contoh: SPB/2026/001"
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>No. SBBK Pengirim</label>
            <input
              value={form.noSBBK}
              onChange={(e) => setForm({ ...form, noSBBK: e.target.value })}
              placeholder="Contoh: SBBK-KEMKES-2026-..."
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Tanggal Penerimaan</label>
            <input
              type="date"
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Instansi Asal</label>
            <input
              value={form.asal}
              onChange={(e) => setForm({ ...form, asal: e.target.value })}
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Sumber Anggaran</label>
            <input
              value={form.sumberAnggaran}
              onChange={(e) =>
                setForm({ ...form, sumberAnggaran: e.target.value })
              }
              disabled={submitting}
            />
          </div>
          <div className="form-group full">
            <label>Catatan Penerimaan</label>
            <textarea
              rows={2}
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
              placeholder="Catatan kondisi kemasan atau keterangan ekspedisi (opsional)"
              disabled={submitting}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>2. Daftar Rincian Obat &amp; Batch</h3>
            <p>
              Pastikan nomor batch dan tanggal kedaluwarsa sesuai dengan fisik
              kemasan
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
                <th style={{ minWidth: 210 }}>Nama Obat *</th>
                <th style={{ minWidth: 120 }}>No. Batch *</th>
                <th style={{ minWidth: 140 }}>Tanggal Expiry *</th>
                <th style={{ textAlign: "right", minWidth: 105 }}>
                  Jml Dokumen
                </th>
                <th style={{ textAlign: "right", minWidth: 110 }}>
                  Jml Diterima *
                </th>
                <th style={{ textAlign: "right", minWidth: 120 }}>
                  Harga Satuan
                </th>
                <th style={{ minWidth: 130 }}>Pabrik</th>
                <th style={{ textAlign: "center", width: 52 }}>Hapus</th>
              </tr>
            </thead>
            <tbody>
              {loadingObat ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      Memuat daftar master obat...
                    </div>
                  </td>
                </tr>
              ) : (
                form.items.map((it, idx) => {
                  const selisih =
                    Number(it.jumlahDiterima) - Number(it.jumlahDokumen);
                  return (
                    <tr key={idx}>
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
                              {o.nama}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <input
                          className="table-input"
                          value={it.noBatch}
                          onChange={(e) =>
                            updateItem(idx, "noBatch", e.target.value)
                          }
                          placeholder="B24..."
                          disabled={submitting}
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          className="table-input"
                          value={it.expiry}
                          onChange={(e) =>
                            updateItem(idx, "expiry", e.target.value)
                          }
                          disabled={submitting}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className="table-input"
                          value={it.jumlahDokumen}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDokumen", e.target.value)
                          }
                          disabled={submitting}
                          style={{ textAlign: "right" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          className={`table-input ${selisih !== 0 ? "warn" : ""}`}
                          value={it.jumlahDiterima}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDiterima", e.target.value)
                          }
                          disabled={submitting}
                          style={{ textAlign: "right" }}
                        />
                        {selisih !== 0 && (
                          <div
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              color: "var(--warning)",
                              textAlign: "right",
                              marginTop: 2,
                            }}
                          >
                            Selisih: {selisih > 0 ? `+${selisih}` : selisih}
                          </div>
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          className="table-input"
                          value={it.hargaSatuan}
                          onChange={(e) =>
                            updateItem(idx, "hargaSatuan", e.target.value)
                          }
                          disabled={submitting}
                          style={{ textAlign: "right" }}
                        />
                      </td>
                      <td>
                        <input
                          className="table-input"
                          value={it.pabrik}
                          onChange={(e) =>
                            updateItem(idx, "pabrik", e.target.value)
                          }
                          placeholder="Nama pabrik"
                          disabled={submitting}
                        />
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => removeItem(idx)}
                          disabled={form.items.length === 1 || submitting}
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

        <div className="summary-strip">
          <div>
            <span style={{ color: "var(--gray-500)" }}>
              Total Kuantitas Dokumen:
            </span>{" "}
            <strong>{totalDokumen.toLocaleString("id-ID")} unit</strong>
          </div>
          <div>
            <span style={{ color: "var(--gray-500)" }}>
              Total Kuantitas Diterima:
            </span>{" "}
            <strong>{totalDiterima.toLocaleString("id-ID")} unit</strong>
          </div>
          <div>
            <span style={{ color: "var(--gray-500)" }}>Status Otomatis:</span>{" "}
            <span
              className={`badge ${prediksiStatus === "Selesai" ? "badge-success" : "badge-warning"}`}
            >
              {prediksiStatus}
            </span>
          </div>
        </div>
      </div>

      <div className="form-actions">
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
          disabled={submitting}
        >
          Batal
        </button>
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={submitting}
        >
          {submitting ? "Menyimpan Dokumen..." : "Simpan Penerimaan"}
        </button>
      </div>
    </>
  );
}
