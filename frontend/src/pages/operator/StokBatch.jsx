import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const getExpiryInfo = (expiryDate) => {
  const dateOnly = String(expiryDate || "").slice(0, 10);
  const expDate = new Date(`${dateOnly}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const d = Math.ceil((expDate - today) / 86400000);
  if (d < 0)
    return {
      status: "expired",
      label: "Kedaluwarsa",
      cls: "badge-expiry-danger",
    };
  if (d <= 180)
    return { status: "normal", label: `${d} hari`, cls: "badge-expiry-danger" };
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
        setData(Array.isArray(res) ? res : []);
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
      b.noBatch.toLowerCase().includes(q) ||
      (b.pabrik || "").toLowerCase().includes(q);
    const matchStatus = !filterStatus || b.status === filterStatus;
    const matchJenis = !filterJenis || b.obat?.jenis === filterJenis;
    return matchSearch && matchStatus && matchJenis;
  });

  const totalStok = filtered.reduce((s, b) => s + Number(b.stok || 0), 0);
  const totalNilai = filtered.reduce(
    (s, b) => s + Number(b.stok || 0) * Number(b.hargaSatuan || 0),
    0,
  );

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data stok &amp; batch...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Stok &amp; Batch</h2>
          <p>
            Daftar persediaan obat per batch yang diurutkan berdasarkan
            kedaluwarsa terdekat (FEFO).
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div className="stat-card accent-teal">
          <div className="label">Jumlah Batch</div>
          <div className="value">{fmt(filtered.length)}</div>
          <div className="desc">Batch sesuai filter aktif</div>
        </div>
        <div className="stat-card accent-blue">
          <div className="label">Total Unit Stok</div>
          <div className="value">{fmt(totalStok)}</div>
          <div className="desc">Akumulasi fisik tersedia</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Total Valuasi Stok</div>
          <div className="value" style={{ fontSize: 22 }}>
            {rupiah(totalNilai)}
          </div>
          <div className="desc">Nilai aset persediaan</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nama obat, nomor batch, atau pabrik..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 260 }}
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
          <span className="badge badge-gray">
            {filtered.length} batch ditemukan
          </span>
        </div>

        <div className="info-banner info" style={{ fontSize: 12 }}>
          <strong>Indikator Ambang FEFO:</strong>{" "}
          <span className="badge badge-danger" style={{ margin: "0 4px" }}>
            Kritis ≤ 6 Bulan
          </span>
          <span className="badge badge-warning" style={{ margin: "0 4px" }}>
            Peringatan ≤ 8 Bulan
          </span>
          <span className="badge badge-success" style={{ margin: "0 4px" }}>
            Aman &gt; 8 Bulan
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Kategori</th>
                <th>No. Batch</th>
                <th>Tanggal Expiry</th>
                <th style={{ textAlign: "right" }}>Stok Tersedia</th>
                <th style={{ textAlign: "right" }}>Harga Satuan</th>
                <th>Pabrik</th>
                <th>Status</th>
                <th style={{ textAlign: "center" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="empty-state">
                      Tidak ada batch yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const exp = getExpiryInfo(b.expiry);
                  return (
                    <tr key={b.id}>
                      <td>
                        <div className="cell-title">{b.obat?.nama || "-"}</div>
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
                        {String(b.expiry).slice(0, 10)}{" "}
                        <span
                          className={`badge ${exp.cls}`}
                          style={{ marginLeft: 6 }}
                        >
                          {exp.label}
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
                      <td className="num-col" style={{ fontSize: 12.5 }}>
                        {rupiah(b.hargaSatuan)}
                      </td>
                      <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                        {b.pabrik || "-"}
                      </td>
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
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
