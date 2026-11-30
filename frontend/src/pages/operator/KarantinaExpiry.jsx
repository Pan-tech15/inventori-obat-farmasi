import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const getExpiryInfo = (expiryDate) => {
  const d = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
  if (d < 0)
    return {
      status: "expired",
      days: d,
      label: `Kedaluwarsa ${Math.abs(d)} hari lalu`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  if (d <= 180)
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  if (d <= 240)
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "warning",
      badgeClass: "badge-warning",
    };
  return {
    status: "normal",
    days: d,
    label: `${d} hari lagi`,
    color: "safe",
    badgeClass: "badge-success",
  };
};

export default function KarantinaExpiry() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterTab, setFilterTab] = useState("warning");
  const [filterJenis, setFilterJenis] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get("/batch");
        setData(res);
      } catch (err) {
        console.error("[KarantinaExpiry] Gagal fetch:", err);
        setErrorMsg("Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Klasifikasi berdasarkan expiry
  const semuaBatch = data.filter((b) => {
    if (!filterJenis) return true;
    return b.obat?.jenis === filterJenis;
  });

  const peringatan = semuaBatch
    .map((b) => ({ ...b, exp: getExpiryInfo(b.expiry) }))
    .filter((b) => b.exp.status === "normal" && b.exp.color !== "safe")
    .sort((a, b) => a.exp.days - b.exp.days);

  const expired = semuaBatch
    .map((b) => ({ ...b, exp: getExpiryInfo(b.expiry) }))
    .filter((b) => b.exp.status === "expired")
    .sort((a, b) => a.exp.days - b.exp.days);

  let activeData = filterTab === "warning" ? peringatan : expired;

  // Filter Pencarian
  activeData = activeData.filter((b) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      b.obat?.nama.toLowerCase().includes(q) ||
      b.noBatch.toLowerCase().includes(q)
    );
  });

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data...</div>
      </div>
    );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Peringatan Kedaluwarsa</h2>
          <p>
            Batch yang mendekati kedaluwarsa (merah/kuning) dan batch yang sudah
            kedaluwarsa.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Mendekati Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {peringatan.length}
          </div>
          <div className="desc">prioritaskan distribusi</div>
        </div>
        <div className="stat-card">
          <div className="label">Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {expired.length}
          </div>
          <div className="desc">perlu pemusnahan</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nama obat atau batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Jenis</option>
            <option value="Program">Program</option>
            <option value="Buffer">Buffer</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {activeData.length} batch
          </span>
        </div>

        <div className="tabs" style={{ marginTop: 8 }}>
          <button
            className={filterTab === "warning" ? "active" : ""}
            onClick={() => setFilterTab("warning")}
          >
            Mendekati Kedaluwarsa ({peringatan.length})
          </button>
          <button
            className={filterTab === "expired" ? "active" : ""}
            onClick={() => setFilterTab("expired")}
          >
            Kedaluwarsa ({expired.length})
          </button>
        </div>

        <div className="table-wrap" style={{ marginTop: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Batch</th>
                <th>Expiry</th>
                <th>Sisa Hari</th>
                <th style={{ textAlign: "right" }}>Stok</th>
                <th style={{ textAlign: "right" }}>Nilai</th>
                <th style={{ textAlign: "center" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {activeData.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada data pada kategori ini.
                    </div>
                  </td>
                </tr>
              ) : (
                activeData.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <strong style={{ fontSize: 12 }}>{b.obat?.nama}</strong>
                        <span
                          className={`badge ${b.obat?.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                          style={{
                            fontSize: 9,
                            alignSelf: "flex-start",
                            marginTop: 2,
                          }}
                        >
                          {b.obat?.jenis === "Program"
                            ? `Program: ${b.obat.program}`
                            : "Buffer"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <code>{b.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{b.expiry}</td>
                    <td>
                      <span className={`badge ${b.exp.badgeClass}`}>
                        {b.exp.label}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {fmt(b.stok)} {b.obat?.satuan}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {rupiah(b.stok * b.hargaSatuan)}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 4,
                          justifyContent: "center",
                        }}
                      >
                        {b.exp.status === "expired" ? (
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              navigate(
                                `/operator/penyesuaian?tab=manual&batchId=${b.id}&kategori=Kedaluwarsa`,
                              )
                            }
                          >
                            Catat Pemusnahan
                          </button>
                        ) : (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => navigate(`/operator/sbbk/baru`)}
                          >
                            Distribusikan
                          </button>
                        )}
                        <button
                          className="btn btn-sm"
                          onClick={() =>
                            navigate(`/operator/kartu-stok?batch=${b.id}`)
                          }
                        >
                          Kartu Stok
                        </button>
                      </div>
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
