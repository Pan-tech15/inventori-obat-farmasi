import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

// Helper Expiry (sesuai aturan 180/240 hari)
const getExpiryInfo = (expiryDate) => {
  const d = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
  if (d < 0)
    return {
      status: "expired",
      label: "Kedaluwarsa",
      cls: "badge-expiry-danger",
    };
  if (d <= 180)
    return {
      status: "normal",
      label: `${d} hari`,
      cls: "badge-expiry-warning",
    };
  if (d <= 240)
    return {
      status: "normal",
      label: `${d} hari`,
      cls: "badge-expiry-warning",
    };
  return { status: "normal", label: `${d} hari`, cls: "badge-expiry-safe" };
};

export default function StokBatch() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterJenis, setFilterJenis] = useState("");

  useEffect(() => {
    const fetchBatches = async () => {
      setLoading(true);
      try {
        const res = await api.get("/batch");
        setData(res);
      } catch (err) {
        console.error("[StokBatch] Gagal fetch:", err);
        setErrorMsg("Gagal memuat data stok.");
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, []);

  const filtered = data.filter((b) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      b.obat?.nama.toLowerCase().includes(q) ||
      b.noBatch.toLowerCase().includes(q);
    const matchStatus = !filterStatus || b.status === filterStatus;
    const matchJenis = !filterJenis || b.obat?.jenis === filterJenis;
    return matchSearch && matchStatus && matchJenis;
  });

  const totalStok = filtered.reduce((s, b) => s + b.stok, 0);
  const totalNilai = filtered.reduce((s, b) => s + b.stok * b.hargaSatuan, 0);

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
          <h2>Stok &amp; Batch</h2>
          <p>Daftar stok per batch, diurutkan dari expiry terdekat (FEFO).</p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Jumlah Batch</div>
          <div className="value">{fmt(filtered.length)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Unit Stok</div>
          <div className="value">{fmt(totalStok)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Nilai Stok</div>
          <div className="value" style={{ fontSize: 20 }}>
            {rupiah(totalNilai)}
          </div>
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
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="normal">Normal</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {filtered.length} batch
          </span>
        </div>

        <div
          className="info-banner info"
          style={{ fontSize: 12, marginBottom: 12 }}
        >
          <strong>Panduan warna:</strong>{" "}
          <span className="badge badge-danger">Merah</span> ≤ 6 bulan ·{" "}
          <span className="badge badge-warning">Kuning</span> ≤ 8 bulan ·{" "}
          <span className="badge badge-success">Hijau</span> &gt; 8 bulan.
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Jenis</th>
                <th>Batch</th>
                <th>Expiry</th>
                <th style={{ textAlign: "right" }}>Stok</th>
                <th style={{ textAlign: "right" }}>Harga Satuan</th>
                <th>Pabrik</th>
                <th>Status</th>
                <th style={{ textAlign: "center" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => {
                const exp = getExpiryInfo(b.expiry);
                return (
                  <tr key={b.id}>
                    <td>
                      <strong style={{ fontSize: 13 }}>
                        {b.obat?.nama || "-"}
                      </strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${b.obat?.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                      >
                        {b.obat?.jenis === "Program"
                          ? `Program: ${b.obat.program}`
                          : "Buffer"}
                      </span>
                    </td>
                    <td>
                      <code>{b.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {b.expiry}{" "}
                      <span
                        className={`badge ${exp.cls}`}
                        style={{ marginLeft: 6 }}
                      >
                        {exp.label}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <strong>{fmt(b.stok)}</strong>{" "}
                      <span style={{ fontSize: 11, color: "var(--gray-600)" }}>
                        {b.obat?.satuan}
                      </span>
                    </td>
                    <td
                      style={{
                        textAlign: "right",
                        whiteSpace: "nowrap",
                        fontSize: 12,
                      }}
                    >
                      {rupiah(b.hargaSatuan)}
                    </td>
                    <td style={{ fontSize: 12 }}>{b.pabrik}</td>
                    <td>
                      <span
                        className={`badge ${b.status === "normal" ? "badge-success" : "badge-danger"}`}
                      >
                        {b.status === "normal" ? "Normal" : "Kedaluwarsa"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <button
                        className="btn btn-sm"
                        onClick={() =>
                          navigate(`/operator/kartu-stok?batch=${b.id}`)
                        }
                      >
                        Kartu Stok
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
