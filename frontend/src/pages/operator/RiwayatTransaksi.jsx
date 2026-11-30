import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

const jenisBadge = {
  Penerimaan: "badge-success",
  SBBK: "badge-info",
  Adjustment: "badge-warning",
};

export default function RiwayatTransaksi() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const result = await api.get("/transaksi");
        setData(result);
      } catch (err) {
        console.error("[RiwayatTransaksi] Gagal fetch:", err);
        setErrorMsg("Gagal memuat riwayat transaksi.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    return data
      .filter((r) => {
        const q = search.toLowerCase();
        const matchSearch =
          !q ||
          r.referensi.toLowerCase().includes(q) ||
          r.obat?.nama.toLowerCase().includes(q) ||
          r.batch?.noBatch.toLowerCase().includes(q);
        const matchJenis = !filterJenis || r.jenis === filterJenis;
        return matchSearch && matchJenis;
      })
      .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)); // Terbaru di atas untuk display
  }, [data, search, filterJenis]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Riwayat Transaksi</h2>
          <p>
            Jurnal kronologis semua transaksi lintas obat dan batch. Read-only.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari referensi, obat, atau batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Jenis Transaksi</option>
            <option value="Penerimaan">Penerimaan</option>
            <option value="SBBK">SBBK</option>
            <option value="Adjustment">Adjustment</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {filtered.length} transaksi
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis</th>
                <th>Referensi</th>
                <th>Obat</th>
                <th>Batch</th>
                <th style={{ textAlign: "right" }}>Masuk</th>
                <th style={{ textAlign: "right" }}>Keluar</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">Memuat data...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      Tidak ada transaksi yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                      {r.tanggal}
                    </td>
                    <td>
                      <span
                        className={`badge ${jenisBadge[r.jenis] || "badge-gray"}`}
                      >
                        {r.jenis}
                      </span>
                    </td>
                    <td>
                      <code>{r.referensi}</code>
                    </td>
                    <td>
                      <div style={{ display: "flex", flexDirection: "column" }}>
                        <strong style={{ fontSize: 12 }}>
                          {r.obat?.nama || "-"}
                        </strong>
                        <span
                          style={{ fontSize: 10, color: "var(--gray-600)" }}
                        >
                          {r.obat?.jenis === "Program" ? `Program` : "Buffer"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <code>{r.batch?.noBatch || "-"}</code>
                    </td>
                    <td style={{ textAlign: "right", color: "var(--success)" }}>
                      {r.masuk > 0 ? `+${fmt(r.masuk)}` : "-"}
                    </td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>
                      {r.keluar > 0 ? `-${fmt(r.keluar)}` : "-"}
                    </td>
                    <td style={{ fontSize: 12 }}>{r.keterangan || "-"}</td>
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
