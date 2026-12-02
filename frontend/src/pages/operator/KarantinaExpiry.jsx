import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const getExpiryInfo = (expiryDate) => {
  const d = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
  if (d < 0) {
    return {
      status: "expired",
      days: d,
      label: `Kedaluwarsa ${Math.abs(d)} hari lalu`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 180) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 240) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "warning",
      badgeClass: "badge-warning",
    };
  }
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
        setData(Array.isArray(res) ? res : []);
      } catch (err) {
        console.error("[KarantinaExpiry] Gagal fetch:", err);
        setErrorMsg("Gagal memuat data peringatan kedaluwarsa.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const semuaBatch = data.filter((b) => {
    if (b.status === "dimusnahkan" || Number(b.stok || 0) <= 0) return false;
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

  activeData = activeData.filter((b) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (b.obat?.nama || "").toLowerCase().includes(q) ||
      (b.noBatch || "").toLowerCase().includes(q)
    );
  });

  const nilaiPeringatan = peringatan.reduce(
    (s, b) => s + Number(b.stok || 0) * Number(b.hargaSatuan || 0),
    0,
  );
  const nilaiExpired = expired.reduce(
    (s, b) => s + Number(b.stok || 0) * Number(b.hargaSatuan || 0),
    0,
  );

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat pemantauan kedaluwarsa...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Peringatan Kedaluwarsa &amp; Karantina</h2>
          <p>
            Pemantauan batch mendekati masa kedaluwarsa (≤ 8 bulan) untuk
            prioritas FEFO dan karantina obat kedaluwarsa.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div className="stat-card accent-amber">
          <div className="label">Mendekati Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {peringatan.length}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Batch
            </span>
          </div>
          <div className="desc">
            Valuasi berisiko: {rupiah(nilaiPeringatan)}
          </div>
        </div>
        <div className="stat-card accent-rose">
          <div className="label">Sudah Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {expired.length}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Batch
            </span>
          </div>
          <div className="desc">Valuasi karantina: {rupiah(nilaiExpired)}</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="segmented-group">
            <button
              type="button"
              className={`segmented-btn ${filterTab === "warning" ? "active" : ""}`}
              onClick={() => setFilterTab("warning")}
            >
              Mendekati Kedaluwarsa ({peringatan.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${filterTab === "expired" ? "active" : ""}`}
              onClick={() => setFilterTab("expired")}
            >
              Sudah Kedaluwarsa ({expired.length})
            </button>
          </div>

          <input
            placeholder="Cari nama obat atau nomor batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 230 }}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Kategori</option>
            <option value="Program">Program</option>
            <option value="Buffer">Buffer</option>
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{activeData.length} batch</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat &amp; Kategori</th>
                <th>No. Batch</th>
                <th>Tanggal Expiry</th>
                <th>Sisa Waktu</th>
                <th style={{ textAlign: "right" }}>Stok Fisik</th>
                <th style={{ textAlign: "right" }}>Nilai Aset</th>
                <th style={{ textAlign: "right" }}>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {activeData.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada batch pada kategori ini.
                    </div>
                  </td>
                </tr>
              ) : (
                activeData.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="cell-title">{b.obat?.nama}</div>
                      <div className="cell-sub">
                        <span
                          className={`badge ${b.obat?.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                          style={{ fontSize: 10 }}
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
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(b.expiry).slice(0, 10)}
                    </td>
                    <td>
                      <span className={`badge ${b.exp.badgeClass}`}>
                        {b.exp.label}
                      </span>
                    </td>
                    <td className="num-col">
                      <strong>{fmt(b.stok)}</strong>{" "}
                      <span
                        style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                      >
                        {b.obat?.satuan}
                      </span>
                    </td>
                    <td className="num-col">
                      {rupiah(b.stok * b.hargaSatuan)}
                    </td>
                    <td className="num-col">
                      <div style={{ display: "inline-flex", gap: 6 }}>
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
