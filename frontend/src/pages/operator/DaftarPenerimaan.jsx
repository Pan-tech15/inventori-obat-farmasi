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
      setData(Array.isArray(result) ? result : []);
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
        (d.noSPB || "").toLowerCase().includes(q) ||
        (d.noSBBK || "").toLowerCase().includes(q) ||
        (d.asal || "").toLowerCase().includes(q)
      );
    });

  const countSelesai = data.filter((d) => d.status === "selesai").length;
  const countPerluResolusi = data.filter(
    (d) =>
      d.status === "discrepancy" ||
      d.status === "parsial" ||
      d.status === "pending",
  ).length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Penerimaan Obat</h2>
          <p>
            Pencatatan barang masuk dari Kemenkes RI / sumber pengadaan lain
            beserta resolusi ketidaksesuaian fisik.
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
        <div className="info-banner danger">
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

      <div className="stat-grid">
        <div className="stat-card accent-green">
          <div className="label">Penerimaan Selesai</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {countSelesai}
          </div>
          <div className="desc">Stok sudah masuk kartu stok</div>
        </div>
        <div className="stat-card accent-amber">
          <div className="label">Perlu Resolusi / Verifikasi</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {countPerluResolusi}
          </div>
          <div className="desc">Menunggu penyelesaian selisih</div>
        </div>
        <div className="stat-card accent-slate">
          <div className="label">Total Dokumen Penerimaan</div>
          <div className="value">{data.length}</div>
          <div className="desc">Seluruh riwayat SPB tercatat</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari No. SPB, No. SBBK, atau Instansi Asal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 270 }}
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
          <span className="badge badge-gray">{filtered.length} dokumen</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>No. SPB</th>
                <th>No. SBBK</th>
                <th>Asal Instansi</th>
                <th style={{ textAlign: "right" }}>Jml Item</th>
                <th>Status Penerimaan</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat data penerimaan...</div>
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
                  <tr
                    key={d.id}
                    style={
                      d.status !== "selesai"
                        ? { background: "var(--warning-bg)" }
                        : {}
                    }
                  >
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(d.tanggal).slice(0, 10)}
                    </td>
                    <td>
                      <code>{d.noSPB}</code>
                    </td>
                    <td>
                      <code>{d.noSBBK || "-"}</code>
                    </td>
                    <td className="cell-title">{d.asal}</td>
                    <td className="num-col">{d.items?.length || 0} item</td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[d.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[d.status] || d.status}
                      </span>
                    </td>
                    <td className="num-col">
                      <button
                        className={`btn btn-sm ${d.status !== "selesai" ? "btn-primary" : ""}`}
                        onClick={() => navigate(`/operator/penerimaan/${d.id}`)}
                      >
                        {d.status !== "selesai"
                          ? "Proses Resolusi"
                          : "Lihat Detail"}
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
