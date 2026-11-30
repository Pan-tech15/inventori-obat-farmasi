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

  // Fetch daftar obat untuk dropdown
  useEffect(() => {
    const fetchObat = async () => {
      try {
        const result = await api.get("/obat");
        setDaftarObat(result.filter((o) => o.status === "Aktif"));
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

  // Hitung pratinjau status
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

    // Validasi item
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
          <h2>Penerimaan Baru</h2>
          <p>
            Catat penerimaan obat dari Kemenkes. Stok otomatis bertambah jika
            status Selesai.
          </p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
        >
          Kembali
        </button>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card">
        <div className="section-title">Informasi Dokumen</div>
        <div className="form-grid">
          <div className="form-group">
            <label>No SPB *</label>
            <input
              value={form.noSPB}
              onChange={(e) => setForm({ ...form, noSPB: e.target.value })}
              placeholder="SPB/2026/..."
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>No SBBK</label>
            <input
              value={form.noSBBK}
              onChange={(e) => setForm({ ...form, noSBBK: e.target.value })}
              placeholder="SBBK-KEMKES-..."
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Tanggal</label>
            <input
              type="date"
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              disabled={submitting}
            />
          </div>
          <div className="form-group">
            <label>Asal</label>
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
            <label>Catatan</label>
            <textarea
              rows={2}
              value={form.catatan}
              onChange={(e) => setForm({ ...form, catatan: e.target.value })}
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
            Item Obat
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
                <th>Obat *</th>
                <th>No Batch *</th>
                <th>Expiry *</th>
                <th style={{ textAlign: "right" }}>Jml Dokumen</th>
                <th style={{ textAlign: "right" }}>Jml Diterima *</th>
                <th style={{ textAlign: "right" }}>Harga Satuan</th>
                <th>Pabrik</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loadingObat ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">Memuat daftar obat...</div>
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
                          value={it.obatId}
                          onChange={(e) =>
                            updateItem(idx, "obatId", e.target.value)
                          }
                          disabled={submitting}
                          style={{ width: "100%", padding: "4px 8px" }}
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
                          value={it.noBatch}
                          onChange={(e) =>
                            updateItem(idx, "noBatch", e.target.value)
                          }
                          placeholder="B24..."
                          disabled={submitting}
                          style={{ width: 100, padding: "4px 8px" }}
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={it.expiry}
                          onChange={(e) =>
                            updateItem(idx, "expiry", e.target.value)
                          }
                          disabled={submitting}
                          style={{ padding: "4px 8px" }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={it.jumlahDokumen}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDokumen", e.target.value)
                          }
                          disabled={submitting}
                          style={{
                            width: 80,
                            padding: "4px 8px",
                            textAlign: "right",
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={it.jumlahDiterima}
                          onChange={(e) =>
                            updateItem(idx, "jumlahDiterima", e.target.value)
                          }
                          disabled={submitting}
                          style={{
                            width: 80,
                            padding: "4px 8px",
                            textAlign: "right",
                            borderColor:
                              selisih !== 0
                                ? "var(--warning)"
                                : "var(--gray-300)",
                          }}
                        />
                        {selisih !== 0 && (
                          <div
                            style={{
                              fontSize: 10,
                              color: "var(--warning)",
                              textAlign: "right",
                            }}
                          >
                            {selisih > 0 ? `+${selisih}` : selisih}
                          </div>
                        )}
                      </td>
                      <td>
                        <input
                          type="number"
                          value={it.hargaSatuan}
                          onChange={(e) =>
                            updateItem(idx, "hargaSatuan", e.target.value)
                          }
                          disabled={submitting}
                          style={{
                            width: 100,
                            padding: "4px 8px",
                            textAlign: "right",
                          }}
                        />
                      </td>
                      <td>
                        <input
                          value={it.pabrik}
                          onChange={(e) =>
                            updateItem(idx, "pabrik", e.target.value)
                          }
                          placeholder="Pabrik"
                          disabled={submitting}
                          style={{ width: 120, padding: "4px 8px" }}
                        />
                      </td>
                      <td>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => removeItem(idx)}
                          disabled={form.items.length === 1 || submitting}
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

        <div
          style={{
            marginTop: 16,
            padding: 12,
            background: "var(--gray-50)",
            borderRadius: 8,
            display: "flex",
            justifyContent: "space-between",
            fontSize: 13,
          }}
        >
          <div>
            <strong>Total Dokumen:</strong>{" "}
            {totalDokumen.toLocaleString("id-ID")}
          </div>
          <div>
            <strong>Total Diterima:</strong>{" "}
            {totalDiterima.toLocaleString("id-ID")}
          </div>
          <div>
            <strong>Prediksi Status:</strong>{" "}
            <span
              className={`badge ${prediksiStatus === "Selesai" ? "badge-success" : "badge-warning"}`}
            >
              {prediksiStatus}
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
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
          {submitting ? "Menyimpan..." : "Simpan Penerimaan"}
        </button>
      </div>
    </>
  );
}
