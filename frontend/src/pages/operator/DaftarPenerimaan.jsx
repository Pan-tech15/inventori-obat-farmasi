import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const STATUS_LABEL = {
  selesai: "Selesai",
  discrepancy: "Ada Ketidaksesuaian",
  parsial: "Diterima Sebagian",
  pending: "Menunggu Verifikasi",
};
const STATUS_CLASS = {
  selesai: "badge-success",
  discrepancy: "badge-warning",
  parsial: "badge-info",
  pending: "badge-gray",
};

export default function DaftarPenerimaan() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const result = await api.get("/penerimaan");
      setData(result);
    } catch (err) {
      console.error("[DaftarPenerimaan] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat data penerimaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = data
    .filter((d) => !filterStatus || d.status === filterStatus)
    .filter((d) => {
      const q = search.toLowerCase();
      return (
        d.noSPB.toLowerCase().includes(q) ||
        d.noSBBK.toLowerCase().includes(q) ||
        d.asal.toLowerCase().includes(q)
      );
    });

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Penerimaan Obat</h2>
          <p>
            Daftar penerimaan obat dari Kemenkes / sumber lain. Status
            "Ketidaksesuaian" dan "Diterima Sebagian" tidak menambah stok
            otomatis.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/operator/penerimaan/baru")}
        >
          + Penerimaan Baru
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchData}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari No. SPB, No. SBBK, atau Asal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="selesai">Selesai</option>
            <option value="pending">Menunggu Verifikasi</option>
            <option value="discrepancy">Ada Ketidaksesuaian</option>
            <option value="parsial">Diterima Sebagian</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            Menampilkan {filtered.length} data
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>No. SPB</th>
                <th>No. SBBK</th>
                <th>Asal Instansi</th>
                <th style={{ textAlign: "center" }}>Jml Item</th>
                <th>Status Penerimaan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat data...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada data penerimaan yang sesuai.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{d.tanggal}</td>
                    <td>
                      <code>{d.noSPB}</code>
                    </td>
                    <td>
                      <code>{d.noSBBK}</code>
                    </td>
                    <td>{d.asal}</td>
                    <td style={{ textAlign: "center" }}>
                      {d.items?.length || 0}
                    </td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[d.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[d.status] || d.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={() => navigate(`/operator/penerimaan/${d.id}`)}
                      >
                        Lihat Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
