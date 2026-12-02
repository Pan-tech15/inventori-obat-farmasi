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

  const [showResolveModal, setShowResolveModal] = useState(false);
  const [resolusiForm, setResolusiForm] = useState({
    tindakan: "",
    catatan: "",
    items: [],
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

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat detail penerimaan...</div>
      </div>
    );
  }
  if (errorMsg) {
    return (
      <div className="card">
        <div className="info-banner danger">{errorMsg}</div>
      </div>
    );
  }
  if (!data) return <div className="card">Data tidak ditemukan.</div>;

  const adaLebih = data.items?.some((i) => i.jumlahDiterima > i.jumlahDokumen);
  const adaKurang = data.items?.some((i) => i.jumlahDiterima < i.jumlahDokumen);

  const handleOpenResolve = () => {
    const initialTindakan = adaLebih ? "legalkan" : "sisa_menyusul";
    const initialItems = data.items.map((i) => ({
      id: i.id,
      jumlahDokumen: i.jumlahDokumen,
      jumlahDiterima: i.jumlahDiterima,
      jumlahFinalMasuk: i.jumlahDiterima,
    }));

    setResolusiForm({
      tindakan: initialTindakan,
      catatan: "",
      items: initialItems,
    });
    setShowResolveModal(true);
  };

  const handleTindakanChange = (e) => {
    const val = e.target.value;
    let newItems = [...resolusiForm.items];

    if (val === "retur") {
      newItems = newItems.map((i) => ({
        ...i,
        jumlahFinalMasuk: i.jumlahDokumen,
      }));
    } else if (
      val === "legalkan" ||
      val === "sisa_menyusul" ||
      val === "tutup"
    ) {
      newItems = newItems.map((i) => ({
        ...i,
        jumlahFinalMasuk: i.jumlahDiterima,
      }));
    }

    setResolusiForm({ ...resolusiForm, tindakan: val, items: newItems });
  };

  const handleSubmitResolve = async () => {
    if (!resolusiForm.tindakan) {
      alert("Pilih tindakan resolusi terlebih dahulu.");
      return;
    }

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
      fetchData();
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
          <h2>Detail Penerimaan — {data.noSPB}</h2>
          <p>
            Pengirim: <strong>{data.asal}</strong> · Tanggal{" "}
            {String(data.tanggal).slice(0, 10)}
          </p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/penerimaan")}
        >
          ← Kembali ke Daftar
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Metadata Dokumen Penerimaan</h3>
            <p>
              Informasi surat pengantar, asal pengiriman, dan status verifikasi
              stok
            </p>
          </div>
          <span
            className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
          >
            {STATUS_LABEL[data.status] || data.status}
          </span>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <div className="meta-label">No. SPB</div>
            <div className="meta-value">
              <code>{data.noSPB}</code>
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">No. SBBK Pengirim</div>
            <div className="meta-value">
              <code>{data.noSBBK || "-"}</code>
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Tanggal Diterima</div>
            <div className="meta-value">
              {String(data.tanggal).slice(0, 10)}
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Instansi Asal</div>
            <div className="meta-value">{data.asal}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Petugas Penerima</div>
            <div className="meta-value">{data.petugas?.nama || "-"}</div>
          </div>
          {data.tindakanResolusi && (
            <>
              <div className="meta-item">
                <div className="meta-label">Tindakan Resolusi</div>
                <div
                  className="meta-value"
                  style={{ textTransform: "capitalize" }}
                >
                  {data.tindakanResolusi.replace("_", " ")}
                </div>
              </div>
              <div className="meta-item full">
                <div className="meta-label">
                  Catatan / Nomor Dokumen Resolusi
                </div>
                <div className="meta-value">{data.catatanResolusi || "-"}</div>
              </div>
            </>
          )}
        </div>
      </div>

      {data.status !== "selesai" && (
        <div className="info-banner warning">
          <strong>Menunggu Tindakan Resolusi:</strong> Dokumen penerimaan ini
          memiliki selisih antara kuantitas surat dengan fisik diterima sehingga
          stok belum ditambahkan ke batch gudang. Klik{" "}
          <strong>Proses Resolusi</strong> untuk menyelesaikan pencatatan.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Rincian Item Penerimaan</h3>
            <p>
              Perbandingan kuantitas dokumen terhadap jumlah fisik yang diterima
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>No</th>
                <th>Nama Obat</th>
                <th>No. Batch</th>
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
                    <td className="cell-title">{it.obat?.nama || "-"}</td>
                    <td>
                      <code>{it.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(it.expiry).slice(0, 10)}
                    </td>
                    <td className="num-col">{fmt(it.jumlahDokumen)}</td>
                    <td className="num-col" style={{ fontWeight: 700 }}>
                      {fmt(it.jumlahDiterima)}
                    </td>
                    <td className="num-col">
                      <span
                        className={`badge ${
                          selisih === 0
                            ? "badge-success"
                            : selisih > 0
                              ? "badge-info"
                              : "badge-warning"
                        }`}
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

      <div className="form-actions">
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
            style={{ maxWidth: 620 }}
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
                <div style={{ marginBottom: 18 }}>
                  <div className="section-title">
                    Tindakan untuk Penerimaan Berlebih
                  </div>
                  <label
                    className={`radio-option-card ${resolusiForm.tindakan === "legalkan" ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="tindakan"
                      value="legalkan"
                      checked={resolusiForm.tindakan === "legalkan"}
                      onChange={handleTindakanChange}
                    />
                    <div>
                      <div className="cell-title">
                        Legalkan dengan SBBK Baru
                      </div>
                      <div className="cell-sub">
                        Stok masuk ke gudang sesuai total fisik yang diterima.
                      </div>
                    </div>
                  </label>
                  <label
                    className={`radio-option-card ${resolusiForm.tindakan === "retur" ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="tindakan"
                      value="retur"
                      checked={resolusiForm.tindakan === "retur"}
                      onChange={handleTindakanChange}
                    />
                    <div>
                      <div className="cell-title">
                        Retur Kelebihan ke Kemenkes
                      </div>
                      <div className="cell-sub">
                        Stok masuk hanya sebatas kuantitas dokumen SPB/SBBK.
                      </div>
                    </div>
                  </label>
                </div>
              )}

              {adaKurang && !adaLebih && (
                <div style={{ marginBottom: 18 }}>
                  <div className="section-title">
                    Tindakan untuk Penerimaan Kurang (Parsial)
                  </div>
                  <label
                    className={`radio-option-card ${
                      resolusiForm.tindakan === "sisa_menyusul"
                        ? "selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name="tindakan"
                      value="sisa_menyusul"
                      checked={resolusiForm.tindakan === "sisa_menyusul"}
                      onChange={handleTindakanChange}
                    />
                    <div>
                      <div className="cell-title">
                        Sisa Akan Dikirim Menyusul
                      </div>
                      <div className="cell-sub">
                        Catat stok fisik yang diterima saat ini sambil menunggu
                        susulan.
                      </div>
                    </div>
                  </label>
                  <label
                    className={`radio-option-card ${resolusiForm.tindakan === "tutup" ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="tindakan"
                      value="tutup"
                      checked={resolusiForm.tindakan === "tutup"}
                      onChange={handleTindakanChange}
                    />
                    <div>
                      <div className="cell-title">
                        Tutup Penerimaan / Selesai
                      </div>
                      <div className="cell-sub">
                        Kekurangan tidak akan dikirim lagi dan dokumen
                        difinalisasi.
                      </div>
                    </div>
                  </label>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label>Catatan / Nomor Dokumen Pendukung *</label>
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
                      : "Catatan penyelesaian penerimaan"
                  }
                  disabled={resolving}
                />
              </div>

              <div
                className="info-banner info"
                style={{ fontSize: 12.5, marginBottom: 0 }}
              >
                <strong>Pratinjau Penambahan Stok Gudang:</strong>
                <ul style={{ paddingLeft: 18, marginTop: 6, lineHeight: 1.6 }}>
                  {resolusiForm.items.map((it, idx) => {
                    const original = data.items.find((d) => d.id === it.id);
                    return (
                      <li key={idx}>
                        {original?.obat?.nama}:{" "}
                        <strong>{fmt(it.jumlahFinalMasuk)} unit</strong>{" "}
                        (Diterima fisik: {fmt(original?.jumlahDiterima)})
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
