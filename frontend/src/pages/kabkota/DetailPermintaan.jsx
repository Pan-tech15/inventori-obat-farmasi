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
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          Kembali
        </button>
      </div>
    );
  if (!data) return <div className="card">Permintaan tidak ditemukan.</div>;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Detail Permintaan</h2>
          <p>{data.nomorSurat}</p>
        </div>
        <button className="btn" onClick={() => navigate("/kabkota/permintaan")}>
          Kembali
        </button>
      </div>

      <div className="card">
        <div className="section-title">Informasi Permintaan</div>
        <dl className="detail-list">
          <dt>Nomor Surat</dt>
          <dd>
            <code>{data.nomorSurat}</code>
          </dd>
          <dt>Tanggal</dt>
          <dd>{data.tanggal}</dd>
          <dt>Pengirim</dt>
          <dd>{data.kabKota}</dd>
          <dt>Status</dt>
          <dd>
            <span
              className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
            >
              {STATUS_LABEL[data.status] || data.status}
            </span>
          </dd>
          <dt>Catatan</dt>
          <dd>{data.catatan || "-"}</dd>
        </dl>
      </div>

      <div className="card">
        <div className="section-title">Item yang Diminta</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Obat</th>
                <th>Jenis</th>
                <th style={{ textAlign: "right" }}>Jumlah Diminta</th>
                <th>Satuan</th>
              </tr>
            </thead>
            <tbody>
              {(data.items || []).map((it, i) => (
                <tr key={it.id || i}>
                  <td>{i + 1}</td>
                  <td>{it.obat?.nama || "-"}</td>
                  <td>
                    {it.obat ? (
                      <span
                        className={`badge ${it.obat.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                      >
                        {it.obat.jenis === "Program"
                          ? `Program: ${it.obat.program}`
                          : "Buffer"}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {fmt(it.jumlahDiminta)}
                  </td>
                  <td>{it.obat?.satuan || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data.status === "pending" && (
        <div className="info-banner info">
          Permintaan ini sedang menunggu diproses oleh Operator Dinas Kesehatan
          Provinsi.
        </div>
      )}
      {data.status === "diproses" && (
        <div className="info-banner warning">
          Permintaan ini sedang diproses. Operator telah membuat draft SBBK,
          tetapi belum diterbitkan.
        </div>
      )}
      {data.status === "selesai" && (
        <div className="info-banner success">
          Permintaan ini telah dipenuhi. Silakan cek pengiriman obat dari
          Provinsi.
        </div>
      )}
    </>
  );
}
