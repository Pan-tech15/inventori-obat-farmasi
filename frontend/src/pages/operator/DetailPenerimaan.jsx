import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const STATUS_LABEL = {
  selesai: "Selesai",
  discrepancy: "Ada Ketidaksesuaian (Lebih)",
  parsial: "Diterima Sebagian (Kurang)",
  pending: "Menunggu Verifikasi",
};
const STATUS_CLASS = {
  selesai: "badge-success",
  discrepancy: "badge-warning",
  parsial: "badge-info",
  pending: "badge-gray",
};

export default function DetailPenerimaan() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [resolving, setResolving] = useState(false);

  // State untuk Modal Resolusi
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolusiForm, setResolusiForm] = useState({
    tindakan: "",
    catatan: "",
    items: [], // Array of { id, jumlahFinalMasuk }
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const result = await api.get(`/penerimaan/${id}`);
      setData(result);
    } catch (err) {
      console.error("[DetailPenerimaan] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat detail penerimaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data...</div>
      </div>
    );
  if (errorMsg)
    return (
      <div className="card">
        <div className="info-banner danger">{errorMsg}</div>
      </div>
    );
  if (!data) return <div className="card">Data tidak ditemukan.</div>;

  // Deteksi apakah ada yang lebih atau kurang
  const adaLebih = data.items?.some((i) => i.jumlahDiterima > i.jumlahDokumen);
  const adaKurang = data.items?.some((i) => i.jumlahDiterima < i.jumlahDokumen);

  // Fungsi membuka modal
  const handleOpenResolve = () => {
    // Siapkan form default berdasarkan kondisi
    const initialTindakan = adaLebih ? "legalkan" : "sisa_menyusul";
    const initialItems = data.items.map((i) => ({
      id: i.id,
      jumlahDokumen: i.jumlahDokumen,
      jumlahDiterima: i.jumlahDiterima,
      jumlahFinalMasuk: i.jumlahDiterima, // Default masuk semua yang diterima
    }));

    setResolusiForm({
      tindakan: initialTindakan,
      catatan: "",
      items: initialItems,
    });
    setShowResolveModal(true);
  };

  // Fungsi saat opsi radio berubah
  const handleTindakanChange = (e) => {
    const val = e.target.value;
    let newItems = [...resolusiForm.items];

    // Logika penyesuaian stok otomatis berdasarkan tindakan
    if (val === "retur") {
      // Jika retur, stok yang masuk hanya sebatas dokumen (kelebihan dikembalikan)
      newItems = newItems.map((i) => ({
        ...i,
        jumlahFinalMasuk: i.jumlahDokumen,
      }));
    } else if (
      val === "legalkan" ||
      val === "sisa_menyusul" ||
      val === "tutup"
    ) {
      // Jika legalkan/sisa/tutup, stok masuk sebanyak yang diterima fisik
      newItems = newItems.map((i) => ({
        ...i,
        jumlahFinalMasuk: i.jumlahDiterima,
      }));
    }

    setResolusiForm({ ...resolusiForm, tindakan: val, items: newItems });
  };

  // Submit resolusi ke backend
  const handleSubmitResolve = async () => {
    if (!resolusiForm.tindakan) {
      alert("Pilih tindakan resolusi terlebih dahulu.");
      return;
    }

    // Validasi catatan wajib jika legalkan/retur
    if (
      (resolusiForm.tindakan === "legalkan" ||
        resolusiForm.tindakan === "retur") &&
      !resolusiForm.catatan.trim()
    ) {
      alert("Nomor SBBK Baru / Nomor Berita Acara Retur wajib diisi.");
      return;
    }

    setResolving(true);
    try {
      const payload = {
        tindakanResolusi: resolusiForm.tindakan,
        catatanResolusi: resolusiForm.catatan,
        items: resolusiForm.items,
      };

      const res = await api.post(`/penerimaan/${id}/resolve`, payload);
      alert(res.message);
      setShowResolveModal(false);
      fetchData(); // Refresh data
    } catch (err) {
      console.error("[DetailPenerimaan] Gagal resolve:", err);
      alert(`Gagal menyelesaikan: ${err.message}`);
    } finally {
      setResolving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Detail Penerimaan</h2>
          <p>{data.noSPB}</p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
        >
          Kembali
        </button>
      </div>

      <div className="card">
        <div className="section-title">Informasi Dokumen</div>
        <dl className="detail-list">
          <dt>No SPB</dt>
          <dd>
            <code>{data.noSPB}</code>
          </dd>
          <dt>No SBBK</dt>
          <dd>
            <code>{data.noSBBK}</code>
          </dd>
          <dt>Tanggal</dt>
          <dd>{data.tanggal}</dd>
          <dt>Asal</dt>
          <dd>{data.asal}</dd>
          <dt>Status</dt>
          <dd>
            <span
              className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
            >
              {STATUS_LABEL[data.status] || data.status}
            </span>
          </dd>
          <dt>Petugas Penerima</dt>
          <dd>{data.petugas?.nama || "-"}</dd>
          {data.tindakanResolusi && (
            <>
              <dt>Tindakan Resolusi</dt>
              <dd>
                <strong>{data.tindakanResolusi}</strong>
              </dd>
              <dt>Catatan Resolusi</dt>
              <dd>{data.catatanResolusi || "-"}</dd>
            </>
          )}
        </dl>
      </div>

      {data.status !== "selesai" && (
        <div className="info-banner warning">
          <strong>Perhatian:</strong> Penerimaan ini memiliki ketidaksesuaian.
          Stok belum dimasukkan ke sistem. Klik tombol{" "}
          <strong>Proses Resolusi</strong> di bawah untuk memilih tindakan
          (Legalkan, Retur, atau Sisa Menyusul).
        </div>
      )}

      <div className="card">
        <div className="section-title">Item Penerimaan</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Obat</th>
                <th>No Batch</th>
                <th>Expiry</th>
                <th style={{ textAlign: "right" }}>Jml Dokumen</th>
                <th style={{ textAlign: "right" }}>Jml Diterima</th>
                <th style={{ textAlign: "right" }}>Selisih</th>
              </tr>
            </thead>
            <tbody>
              {data.items?.map((it, i) => {
                const selisih = it.jumlahDiterima - it.jumlahDokumen;
                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{it.obat?.nama || "-"}</td>
                    <td>
                      <code>{it.noBatch}</code>
                    </td>
                    <td>{it.expiry}</td>
                    <td style={{ textAlign: "right" }}>
                      {fmt(it.jumlahDokumen)}
                    </td>
                    <td style={{ textAlign: "right", fontWeight: "bold" }}>
                      {fmt(it.jumlahDiterima)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <span
                        className={`badge ${selisih === 0 ? "badge-success" : selisih > 0 ? "badge-info" : "badge-warning"}`}
                      >
                        {selisih > 0 ? `+${selisih}` : selisih}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
        >
          Kembali
        </button>
        {data.status !== "selesai" && (
          <button className="btn btn-primary" onClick={handleOpenResolve}>
            Proses Resolusi
          </button>
        )}
      </div>

      {/* ================= MODAL RESOLUSI ================= */}
      {showResolveModal && (
        <div
          className="modal-overlay"
          onClick={() => !resolving && setShowResolveModal(false)}
        >
          <div
            className="modal-box"
            style={{ maxWidth: 600 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>Proses Resolusi Penerimaan</h3>
              <button
                onClick={() => setShowResolveModal(false)}
                disabled={resolving}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              {adaLebih && (
                <div style={{ marginBottom: 16 }}>
                  <div className="section-title" style={{ fontSize: 14 }}>
                    Tindakan untuk Obat yang LEBIH
                  </div>
                  <div className="form-group">
                    <label
                      style={{ display: "flex", gap: 8, alignItems: "center" }}
                    >
                      <input
                        type="radio"
                        name="tindakan"
                        value="legalkan"
                        checked={resolusiForm.tindakan === "legalkan"}
                        onChange={handleTindakanChange}
                      />
                      Legalkan dengan SBBK Baru (Stok masuk sebanyak fisik
                      diterima)
                    </label>
                    <label
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        marginTop: 8,
                      }}
                    >
                      <input
                        type="radio"
                        name="tindakan"
                        value="retur"
                        checked={resolusiForm.tindakan === "retur"}
                        onChange={handleTindakanChange}
                      />
                      Retur ke Kemenkes (Stok masuk hanya sebatas dokumen)
                    </label>
                  </div>
                </div>
              )}

              {adaKurang && !adaLebih && (
                <div style={{ marginBottom: 16 }}>
                  <div className="section-title" style={{ fontSize: 14 }}>
                    Tindakan untuk Obat yang KURANG
                  </div>
                  <div className="form-group">
                    <label
                      style={{ display: "flex", gap: 8, alignItems: "center" }}
                    >
                      <input
                        type="radio"
                        name="tindakan"
                        value="sisa_menyusul"
                        checked={resolusiForm.tindakan === "sisa_menyusul"}
                        onChange={handleTindakanChange}
                      />
                      Sisa akan dikirim menyusul (Stok masuk sebanyak fisik
                      diterima)
                    </label>
                    <label
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "center",
                        marginTop: 8,
                      }}
                    >
                      <input
                        type="radio"
                        name="tindakan"
                        value="tutup"
                        checked={resolusiForm.tindakan === "tutup"}
                        onChange={handleTindakanChange}
                      />
                      Tutup Penerimaan / Selesai (Kekurangan tidak dikirim lagi)
                    </label>
                  </div>
                </div>
              )}

              <div className="form-group">
                <label>Catatan / Nomor Dokumen *</label>
                <input
                  value={resolusiForm.catatan}
                  onChange={(e) =>
                    setResolusiForm({
                      ...resolusiForm,
                      catatan: e.target.value,
                    })
                  }
                  placeholder={
                    adaLebih
                      ? "Masukkan No. SBBK Baru atau No. Berita Acara Retur"
                      : "Catatan tambahan (opsional)"
                  }
                  disabled={resolving}
                />
              </div>

              <div className="info-banner info" style={{ fontSize: 12 }}>
                <strong>Preview Stok yang akan masuk:</strong>
                <ul style={{ paddingLeft: 16, marginTop: 4 }}>
                  {resolusiForm.items.map((it, idx) => {
                    const original = data.items.find((d) => d.id === it.id);
                    return (
                      <li key={idx}>
                        {original?.obat?.nama}:{" "}
                        <strong>{it.jumlahFinalMasuk} unit</strong> (Diterima
                        fisik: {original?.jumlahDiterima})
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn"
                onClick={() => setShowResolveModal(false)}
                disabled={resolving}
              >
                Batal
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmitResolve}
                disabled={resolving}
              >
                {resolving ? "Memproses..." : "Konfirmasi & Tambah Stok"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
