import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

export default function DetailSBBK() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [cetakLoading, setCetakLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const result = await api.get(`/sbbk/${id}`);
        setData(result);
      } catch (err) {
        console.error("[DetailSBBK] Gagal fetch:", err);
        setErrorMsg(err.message || "Gagal memuat detail SBBK.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat dokumen SBBK...</div>
      </div>
    );
  }
  if (errorMsg) {
    return (
      <div className="card">
        <div className="info-banner danger">{errorMsg}</div>
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>
      </div>
    );
  }
  if (!data) return <div className="card">SBBK tidak ditemukan.</div>;

  const isDraft = data.status === "draft";

  const totalNilai =
    data.items?.reduce((sum, it) => {
      const harga = it.batch?.hargaSatuan || 0;
      return sum + harga * it.jumlah;
    }, 0) || 0;

  const handleCetakUlang = async () => {
    setCetakLoading(true);
    try {
      const res = await api.post(`/sbbk/${data.id}/cetak-ulang`);
      setData({ ...data, cetakUlangKe: res.cetakUlangKe });
      alert(
        `PDF SALINAN berhasil dicatat. Total cetak ulang: ${res.cetakUlangKe}×`,
      );
    } catch (err) {
      console.error("[DetailSBBK] Gagal cetak ulang:", err);
      alert(`Gagal mencatat cetak ulang:\n${err.message}`);
    } finally {
      setCetakLoading(false);
    }
  };

  const handleUnduhAsli = () => {
    alert(
      "Mengunduh PDF Asli (Tanpa Watermark SALINAN) — Generator PDF akan diimplementasikan di backend pada fase pengembangan.",
    );
  };

  return (
    <>
      <div className="page-header no-print">
        <div>
          <h2>Detail Surat Bukti Barang Keluar</h2>
          <p>
            Nomor Dokumen: <code>{data.nomor}</code> · Tujuan{" "}
            <strong>{data.ifk}</strong>
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {!isDraft && (
            <button className="btn" onClick={() => window.print()}>
              Cetak Lembar Dokumen
            </button>
          )}
          <button className="btn" onClick={() => navigate("/operator/sbbk")}>
            ← Kembali ke Daftar
          </button>
        </div>
      </div>

      {isDraft && (
        <div className="info-banner warning no-print">
          <strong>Status Draft:</strong> Dokumen SBBK ini belum diterbitkan
          sehingga stok gudang belum berkurang. Klik{" "}
          <strong>Lanjutkan Pengisian</strong> untuk menyunting atau menerbitkan
          dokumen.
        </div>
      )}

      {/* LEMBAR DOKUMEN RESMI SBBK */}
      <div className="sbbk-sheet">
        {isDraft && <div className="sbbk-watermark">DRAFT</div>}

        <div className="sbbk-letterhead">
          <div className="sbbk-emblem" aria-hidden="true">
            {!logoError ? (
              <img
                src="/logo-sulut.png"
                alt="Logo Provinsi Sulawesi Utara"
                onError={() => setLogoError(true)}
              />
            ) : (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z" />
              </svg>
            )}
          </div>
          <div className="sbbk-letterhead-text">
            <h4>Pemerintah Provinsi Sulawesi Utara</h4>
            <h3>DINAS KESEHATAN — INSTALASI FARMASI PROVINSI</h3>
            <p>
              Jl. 17 Agustus, Manado · Sistem Informasi Manajemen Inventori Obat
              Farmasi (SIMOBA)
            </p>
          </div>
        </div>

        <div className="sbbk-doc-title">
          <h2>SURAT BUKTI BARANG KELUAR (SBBK)</h2>
          <div className="doc-num">Nomor: {data.nomor}</div>
        </div>

        <div className="meta-grid" style={{ marginBottom: 22 }}>
          <div className="meta-item">
            <div className="meta-label">Tanggal Penerbitan</div>
            <div className="meta-value">
              {String(data.tanggal).slice(0, 10)}
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Instansi / IFK Tujuan</div>
            <div className="meta-value">{data.ifk}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Ref. Surat Permintaan</div>
            <div className="meta-value">
              <code>{data.permintaan?.nomorSurat || "-"}</code>
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Status Dokumen</div>
            <div className="meta-value">
              <span
                className={`badge ${isDraft ? "badge-warning" : "badge-success"}`}
              >
                {isDraft ? "Draft" : "Terbit Resmi"}
              </span>
              {!isDraft && (
                <span className="badge badge-gray" style={{ marginLeft: 6 }}>
                  Cetak Ulang: {data.cetakUlangKe || 0}×
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 44 }}>No</th>
                <th>Nama Obat</th>
                <th>No. Batch</th>
                <th>Tanggal Kedaluwarsa</th>
                <th style={{ textAlign: "right" }}>Jumlah</th>
                <th>Satuan</th>
                <th style={{ textAlign: "right" }}>Estimasi Nilai</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((it, i) => {
                const subtotal = (it.batch?.hargaSatuan || 0) * it.jumlah;
                return (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td className="cell-title">{it.obat?.nama || "-"}</td>
                    <td>
                      <code>{it.batch?.noBatch || "-"}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(it.batch?.expiry || "-").slice(0, 10)}
                    </td>
                    <td className="num-col" style={{ fontWeight: 700 }}>
                      {fmt(it.jumlah)}
                    </td>
                    <td>{it.obat?.satuan || "-"}</td>
                    <td className="num-col">{rupiah(subtotal)}</td>
                  </tr>
                );
              })}
              <tr style={{ background: "var(--gray-50)", fontWeight: 700 }}>
                <td colSpan={6} style={{ textAlign: "right" }}>
                  Total Estimasi Nilai Distribusi
                </td>
                <td className="num-col" style={{ color: "var(--primary)" }}>
                  {rupiah(totalNilai)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="sbbk-signatures">
          <div className="sbbk-sig-box">
            <div className="sig-role">Yang Menyerahkan,</div>
            <div className="sig-role">
              Kepala / Petugas Instalasi Farmasi Provinsi
            </div>
            <div className="sig-space" />
            <div className="sig-line">Instalasi Farmasi Prov. Sulut</div>
          </div>
          <div className="sbbk-sig-box">
            <div className="sig-role">Yang Menerima,</div>
            <div className="sig-role">Petugas {data.ifk}</div>
            <div className="sig-space" />
            <div className="sig-line">({data.ifk})</div>
          </div>
        </div>
      </div>

      {!isDraft && (
        <div className="info-banner info no-print">
          <strong>Ketentuan Dokumen Terbit:</strong> SBBK yang sudah diterbitkan
          tidak dapat diubah atau dihapus. Apabila terjadi ketidaksesuaian
          fisik, lakukan koreksi melalui modul <strong>Penyesuaian Stok</strong>
          .
        </div>
      )}

      <div className="form-actions no-print">
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>

        {isDraft ? (
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/operator/sbbk/draft/${data.id}`)}
          >
            Lanjutkan Pengisian →
          </button>
        ) : (
          <>
            <button
              className="btn"
              onClick={handleCetakUlang}
              disabled={cetakLoading}
            >
              {cetakLoading ? "Memproses..." : "Cetak Ulang (SALINAN)"}
            </button>
            <button className="btn btn-primary" onClick={handleUnduhAsli}>
              Unduh PDF Asli
            </button>
          </>
        )}
      </div>
    </>
  );
}