import { useState, useEffect } from "react";
import { api } from "../../api/client";
import { exportCSV } from "../../utils/export";

const formatWaktu = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterModul, setFilterModul] = useState("");

  const fetchLogs = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await api.get("/audit-trail");
      setLogs(data);
    } catch (err) {
      console.error("[AuditTrail] Gagal memuat log:", err);
      setErrorMsg(err.message || "Gagal memuat data audit trail.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const modulList = [...new Set(logs.map((a) => a.modul).filter(Boolean))];

  const filtered = logs.filter((a) => {
    const q = search.toLowerCase();
    const username = a.user?.username || "sistem";
    const nama = a.user?.nama || "";
    const matchSearch =
      !q ||
      username.toLowerCase().includes(q) ||
      nama.toLowerCase().includes(q) ||
      (a.entitas || "").toLowerCase().includes(q) ||
      (a.aksi || "").toLowerCase().includes(q) ||
      (a.alasan || "").toLowerCase().includes(q);
    const matchModul = !filterModul || a.modul === filterModul;
    return matchSearch && matchModul;
  });

  const handleExport = () => {
    if (filtered.length === 0) {
      alert("Tidak ada data untuk diekspor.");
      return;
    }
    const headers = ["Waktu", "Username", "Nama", "Modul", "Aksi", "Entitas", "Keterangan"];
    const rows = filtered.map((a) => [
      formatWaktu(a.createdAt),
      a.user?.username || "sistem",
      a.user?.nama || "-",
      a.modul,
      a.aksi,
      a.entitas || "-",
      a.alasan || "-",
    ]);
    exportCSV(`audit-trail-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Audit Trail</h2>
          <p>Log semua aksi sistem dari PostgreSQL. Read-only dan tidak dapat dihapus.</p>
        </div>
        <button className="btn" onClick={handleExport} disabled={loading}>
          Ekspor CSV
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
          <strong>Error:</strong> {errorMsg}
          <button className="btn btn-sm" style={{ marginLeft: 12 }} onClick={fetchLogs}>
            Coba Lagi
          </button>
        </div>
      )}

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari user, entitas, aksi, keterangan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterModul} onChange={(e) => setFilterModul(e.target.value)}>
            <option value="">Semua Modul</option>
            {modulList.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>{filtered.length} log</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>User</th>
                <th>Modul</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>Keterangan / Alasan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Memuat log audit trail...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Tidak ada log yang sesuai.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{formatWaktu(a.createdAt)}</td>
                    <td>
                      <code>{a.user?.username || "sistem"}</code>
                      {a.user?.nama && (
                        <div style={{ fontSize: 11, color: "var(--gray-500)" }}>{a.user.nama}</div>
                      )}
                    </td>
                    <td>{a.modul}</td>
                    <td>
                      <span className="badge badge-gray">{a.aksi}</span>
                    </td>
                    <td>{a.entitas || "-"}</td>
                    <td>{a.alasan || "-"}</td>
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