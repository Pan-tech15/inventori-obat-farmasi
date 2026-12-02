import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

const STATUS_LABEL = {
  pending: "Menunggu",
  diproses: "Diproses",
  selesai: "Selesai",
};

const STATUS_CLASS = {
  pending: "badge-warning",
  diproses: "badge-info",
  selesai: "badge-success",
};

export default function DetailPermintaanKabKota() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const result = await api.get(`/permintaan/${id}`);
        setData(result);
      } catch (err) {
        console.error("[DetailPermintaanKabKota] Gagal fetch:", err);
        setErrorMsg(err.message || "Gagal memuat detail permintaan.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat rincian surat permintaan...</div>
      </div>
    );
  }
  if (errorMsg) {
    return (
      <div className="card">
        <div className="info-banner danger">{errorMsg}</div>
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          ← Kembali
        </button>
      </div>
    );
  }
  if (!data) return <div className="card">Permintaan tidak ditemukan.</div>;

  const totalUnit = (data.items || []).reduce(
    (s, it) => s + Number(it.jumlahDiminta || 0),
    0,
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Detail Surat Permintaan</h2>
          <p>
            Nomor Surat: <code>{data.nomorSurat}</code> · Pengirim{" "}
            <strong>{data.kabKota}</strong>
          </p>
        </div>
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          ← Kembali ke Daftar
        </button>
      </div>

      {data.status === "pending" && (
        <div className="info-banner info">
          <strong>Status Menunggu:</strong> Permintaan ini telah diterima sistem
          dan sedang menunggu ditinjau oleh Operator Dinas Kesehatan Provinsi.
        </div>
      )}
      {data.status === "diproses" && (
        <div className="info-banner warning">
          <strong>Sedang Diproses:</strong> Operator Provinsi sedang menyiapkan
          dokumen SBBK dan alokasi batch FEFO untuk permintaan ini.
        </div>
      )}
      {data.status === "selesai" && (
        <div className="info-banner success">
          <strong>Permintaan Selesai:</strong> SBBK telah diterbitkan oleh Dinas
          Kesehatan Provinsi. Silakan koordinasikan penerimaan fisik obat dari
          Provinsi.
        </div>
      )}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Informasi Dokumen Permintaan</h3>
            <p>Metadata pengajuan surat kebutuhan obat</p>
          </div>
          <span
            className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
          >
            {STATUS_LABEL[data.status] || data.status}
          </span>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <div className="meta-label">Nomor Surat Permintaan</div>
            <div className="meta-value">
              <code>{data.nomorSurat}</code>
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Tanggal Pengajuan</div>
            <div className="meta-value">
              {String(data.tanggal).slice(0, 10)}
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Instansi Pengirim (IFK)</div>
            <div className="meta-value">{data.kabKota}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Catatan Pengajuan</div>
            <div className="meta-value">{data.catatan || "-"}</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Rincian Item Obat Diminta</h3>
            <p>Daftar jenis obat dan kuantitas yang diajukan</p>
          </div>
          <span className="badge badge-gray">
            {data.items?.length || 0} item
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 44 }}>No</th>
                <th>Nama Obat</th>
                <th>Kategori</th>
                <th style={{ textAlign: "right" }}>Jumlah Diminta</th>
                <th>Satuan</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((it, i) => (
                <tr key={it.id || i}>
                  <td>{i + 1}</td>
                  <td className="cell-title">{it.obat?.nama || "-"}</td>
                  <td>
                    {it.obat ? (
                      <span
                        className={`badge ${
                          it.obat.jenis === "Program"
                            ? "badge-info"
                            : "badge-warning"
                        }`}
                      >
                        {it.obat.jenis === "Program"
                          ? `Program: ${it.obat.program}`
                          : "Buffer"}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td className="num-col" style={{ fontWeight: 700 }}>
                    {fmt(it.jumlahDiminta)}
                  </td>
                  <td>{it.obat?.satuan || "-"}</td>
                </tr>
              ))}
              <tr style={{ background: "var(--gray-50)", fontWeight: 700 }}>
                <td colSpan={3} style={{ textAlign: "right" }}>
                  Total Keseluruhan Kuantitas Diminta
                </td>
                <td className="num-col" style={{ color: "var(--primary)" }}>
                  {fmt(totalUnit)}
                </td>
                <td>unit</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
