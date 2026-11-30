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
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>
      </div>
    );
  if (!data) return <div className="card">SBBK tidak ditemukan.</div>;

  const isDraft = data.status === "draft";

  // Hitung total nilai (estimasi) berdasarkan harga satuan di batch
  const totalNilai =
    data.items?.reduce((sum, it) => {
      const harga = it.batch?.hargaSatuan || 0;
      return sum + harga * it.jumlah;
    }, 0) || 0;

  // Handler Cetak Ulang
  const handleCetakUlang = async () => {
    setCetakLoading(true);
    try {
      const res = await api.post(`/sbbk/${data.id}/cetak-ulang`);
      // Update state lokal agar UI langsung berubah tanpa fetch ulang
      setData({ ...data, cetakUlangKe: res.cetakUlangKe });
      alert(
        `PDF SALINAN berhasil diunduh. Total cetak ulang: ${res.cetakUlangKe}×`,
      );
    } catch (err) {
      console.error("[DetailSBBK] Gagal cetak ulang:", err);
      alert(`Gagal mencatat cetak ulang:\n${err.message}`);
    } finally {
      setCetakLoading(false);
    }
  };

  // Handler Unduh PDF Asli
  const handleUnduhAsli = () => {
    alert(
      "Mengunduh PDF Asli (Tanpa Watermark SALINAN) — Generator PDF akan diimplementasikan di backend pada fase pengembangan.",
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Detail SBBK</h2>
          <p>{data.nomor}</p>
        </div>
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>
      </div>

      {isDraft && (
        <div className="info-banner warning">
          <strong>Status: Draft.</strong> SBBK ini belum diterbitkan. Stok belum
          berkurang. Klik <strong>Lanjutkan Pengisian</strong> untuk melanjutkan
          atau menerbitkan.
        </div>
      )}

      <div className="card">
        <div className="section-title">Informasi SBBK</div>
        <dl className="detail-list">
          <dt>Nomor</dt>
          <dd>
            <code>{data.nomor}</code>
          </dd>
          <dt>Tanggal</dt>
          <dd>{data.tanggal}</dd>
          <dt>IFK Tujuan</dt>
          <dd>
            <strong>{data.ifk}</strong>
          </dd>
          {data.permintaan && (
            <>
              <dt>Untuk Permintaan</dt>
              <dd>
                <code>{data.permintaan.nomorSurat}</code>
              </dd>
            </>
          )}
          <dt>Status</dt>
          <dd>
            <span
              className={`badge ${isDraft ? "badge-warning" : "badge-success"}`}
            >
              {isDraft ? "Draft" : "Terbit"}
            </span>
          </dd>
          {!isDraft && (
            <>
              <dt>Total Cetak Ulang</dt>
              <dd>
                <strong>{data.cetakUlangKe || 0}×</strong>
              </dd>
            </>
          )}
          <dt>Total Estimasi Nilai</dt>
          <dd>
            <strong>{rupiah(totalNilai)}</strong>
          </dd>
        </dl>
      </div>

      <div className="card">
        <div className="section-title">Item yang Didistribusikan</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Obat</th>
                <th>Batch</th>
                <th>Expiry</th>
                <th style={{ textAlign: "right" }}>Jumlah</th>
                <th>Satuan</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((it, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>{it.obat?.nama || "-"}</td>
                  <td>
                    <code>{it.batch?.noBatch || "-"}</code>
                  </td>
                  <td>{it.batch?.expiry || "-"}</td>
                  <td style={{ textAlign: "right" }}>{fmt(it.jumlah)}</td>
                  <td>{it.obat?.satuan || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {!isDraft && (
        <div className="info-banner info">
          <strong>Catatan:</strong> SBBK yang sudah terbit tidak dapat diubah
          atau dihapus. Jika terjadi kesalahan pengiriman atau stok, koreksi
          harus dilakukan melalui modul <strong>Penyesuaian Stok</strong>.
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 12,
          justifyContent: "flex-end",
          flexWrap: "wrap",
        }}
      >
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>

        {isDraft ? (
          <button
            className="btn btn-primary"
            onClick={() => navigate(`/operator/sbbk/draft/${data.id}`)}
          >
            Lanjutkan Pengisian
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
