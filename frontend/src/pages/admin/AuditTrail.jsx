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

const getAksiBadge = (aksi = "") => {
  const upper = aksi.toUpperCase();
  if (
    upper.includes("HAPUS") ||
    upper.includes("NONAKTIF") ||
    upper.includes("GAGAL")
  ) {
    return "badge-danger";
  }
  if (
    upper.includes("TAMBAH") ||
    upper.includes("TERBIT") ||
    upper.includes("BACKUP") ||
    upper.includes("BERHASIL")
  ) {
    return "badge-success";
  }
  if (
    upper.includes("UBAH") ||
    upper.includes("EDIT") ||
    upper.includes("UPDATE") ||
    upper.includes("SESUAI")
  ) {
    return "badge-info";
  }
  return "badge-gray";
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
      setLogs(Array.isArray(data) ? data : []);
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
    const headers = [
      "Waktu",
      "Username",
      "Nama",
      "Modul",
      "Aksi",
      "Entitas",
      "Keterangan",
    ];
    const rows = filtered.map((a) => [
      formatWaktu(a.createdAt),
      a.user?.username || "sistem",
      a.user?.nama || "-",
      a.modul,
      a.aksi,
      a.entitas || "-",
      a.alasan || "-",
    ]);
    exportCSV(
      `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Jejak Audit Sistem (Audit Trail)</h2>
          <p>
            Rekaman permanen setiap aktivitas pengguna dan perubahan data.
            Bersifat read-only.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleExport}
          disabled={loading}
        >
          Ekspor CSV
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchLogs}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card accent-slate">
          <div className="label">Total Rekaman Audit</div>
          <div className="value">{logs.length.toLocaleString("id-ID")}</div>
          <div className="desc">Log permanen PostgreSQL</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Modul Terpantau</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {modulList.length}
          </div>
          <div className="desc">Kategori aktivitas tercatat</div>
        </div>
        <div className="stat-card accent-teal">
          <div className="label">Hasil Filter Aktif</div>
          <div className="value">{filtered.length.toLocaleString("id-ID")}</div>
          <div className="desc">Baris siap diekspor</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari user, entitas, aksi, keterangan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 260 }}
          />
          <select
            value={filterModul}
            onChange={(e) => setFilterModul(e.target.value)}
          >
            <option value="">Semua Modul</option>
            {modulList.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} log</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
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
                    <div className="empty-state">
                      Tidak ada log yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {formatWaktu(a.createdAt)}
                    </td>
                    <td>
                      <code>{a.user?.username || "sistem"}</code>
                      {a.user?.nama && (
                        <div className="cell-sub">{a.user.nama}</div>
                      )}
                    </td>
                    <td className="cell-title">{a.modul}</td>
                    <td>
                      <span className={`badge ${getAksiBadge(a.aksi)}`}>
                        {a.aksi}
                      </span>
                    </td>
                    <td>
                      <code>{a.entitas || "-"}</code>
                    </td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {a.alasan || "-"}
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
