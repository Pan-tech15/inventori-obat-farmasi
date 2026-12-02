import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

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

export default function DaftarPermintaanOperator() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const result = await api.get("/permintaan");
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error("[DaftarPermintaanOperator] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat daftar permintaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = data
    .filter((p) => !filterStatus || p.status === filterStatus)
    .filter((p) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        p.nomorSurat.toLowerCase().includes(q) ||
        p.kabKota.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.tanggal) - new Date(a.tanggal);
    });

  const pendingCount = data.filter((p) => p.status === "pending").length;
  const diprosesCount = data.filter((p) => p.status === "diproses").length;
  const selesaiCount = data.filter((p) => p.status === "selesai").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Permintaan Kab/Kota</h2>
          <p>
            Tinjau pengajuan kebutuhan obat dari Instalasi Farmasi
            Kabupaten/Kota dan terbitkan SBBK.
          </p>
        </div>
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
        <div className="stat-card accent-amber">
          <div className="label">Menunggu Verifikasi</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {pendingCount}
          </div>
          <div className="desc">Prioritas tinjauan operator</div>
        </div>
        <div className="stat-card accent-blue">
          <div className="label">Sedang Diproses</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {diprosesCount}
          </div>
          <div className="desc">Dalam penyusunan draft SBBK</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Selesai Terlayani</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {selesaiCount}
          </div>
          <div className="desc">SBBK telah diterbitkan</div>
        </div>
        <div className="stat-card accent-slate">
          <div className="label">Total Permintaan</div>
          <div className="value">{data.length}</div>
          <div className="desc">Seluruh dokumen masuk</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nomor surat atau nama Kab/Kota..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 260 }}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} permintaan</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor Surat</th>
                <th>Tanggal Pengajuan</th>
                <th>Instansi Kab/Kota</th>
                <th style={{ textAlign: "right" }}>Jumlah Item</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Memuat daftar permintaan...
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Tidak ada permintaan yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id}
                    style={
                      p.status === "pending"
                        ? { background: "var(--warning-bg)" }
                        : {}
                    }
                  >
                    <td>
                      <code>{p.nomorSurat}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(p.tanggal).slice(0, 10)}
                    </td>
                    <td className="cell-title">{p.kabKota}</td>
                    <td className="num-col">{p.items?.length || 0} item</td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[p.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[p.status] || p.status}
                      </span>
                    </td>
                    <td className="num-col">
                      <button
                        className={`btn btn-sm ${p.status === "pending" ? "btn-primary" : ""}`}
                        onClick={() => navigate(`/operator/permintaan/${p.id}`)}
                      >
                        {p.status === "pending"
                          ? "Tinjau & Proses"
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
