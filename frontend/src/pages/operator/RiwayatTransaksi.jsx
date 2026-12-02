import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

const jenisBadge = {
  Penerimaan: "badge-success",
  SBBK: "badge-info",
  Adjustment: "badge-warning",
};

export default function RiwayatTransaksi() {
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
        setData(Array.isArray(result) ? result : []);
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
          (r.referensi || "").toLowerCase().includes(q) ||
          (r.obat?.nama || "").toLowerCase().includes(q) ||
          (r.batch?.noBatch || "").toLowerCase().includes(q);
        const matchJenis = !filterJenis || r.jenis === filterJenis;
        return matchSearch && matchJenis;
      })
      .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
  }, [data, search, filterJenis]);

  const totalMasuk = filtered.reduce((s, r) => s + Number(r.masuk || 0), 0);
  const totalKeluar = filtered.reduce((s, r) => s + Number(r.keluar || 0), 0);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Jurnal Riwayat Transaksi</h2>
          <p>
            Log kronologis seluruh pergerakan masuk dan keluar persediaan lintas
            obat dan batch.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div className="stat-card accent-slate">
          <div className="label">Total Entri Jurnal</div>
          <div className="value">{fmt(filtered.length)}</div>
          <div className="desc">Transaksi sesuai filter</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Akumulasi Unit Masuk</div>
          <div className="value" style={{ color: "var(--success)" }}>
            +{fmt(totalMasuk)}
          </div>
          <div className="desc">Penerimaan &amp; koreksi tambah</div>
        </div>
        <div className="stat-card accent-rose">
          <div className="label">Akumulasi Unit Keluar</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            -{fmt(totalKeluar)}
          </div>
          <div className="desc">Distribusi SBBK &amp; koreksi kurang</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nomor referensi, nama obat, atau batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 270 }}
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
          <span className="badge badge-gray">{filtered.length} transaksi</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Jenis</th>
                <th>No. Referensi</th>
                <th>Obat &amp; Kategori</th>
                <th>No. Batch</th>
                <th style={{ textAlign: "right" }}>Masuk</th>
                <th style={{ textAlign: "right" }}>Keluar</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      Memuat jurnal transaksi...
                    </div>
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
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(r.tanggal).slice(0, 10)}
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
                      <div className="cell-title">{r.obat?.nama || "-"}</div>
                      <div className="cell-sub">
                        {r.obat?.jenis === "Program"
                          ? "Obat Program"
                          : "Obat Buffer"}
                      </div>
                    </td>
                    <td>
                      <code>{r.batch?.noBatch || "-"}</code>
                    </td>
                    <td
                      className="num-col"
                      style={{ color: "var(--success)", fontWeight: 600 }}
                    >
                      {r.masuk > 0 ? `+${fmt(r.masuk)}` : "-"}
                    </td>
                    <td
                      className="num-col"
                      style={{ color: "var(--danger)", fontWeight: 600 }}
                    >
                      {r.keluar > 0 ? `-${fmt(r.keluar)}` : "-"}
                    </td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {r.keterangan || "-"}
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
