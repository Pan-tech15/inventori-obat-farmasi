import { useState, useEffect } from "react";
import { api } from "../../api/client";
import { exportCSV } from "../../utils/export";

const formatWaktu = (iso) => {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

export default function RiwayatLogin() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterUser, setFilterUser] = useState("");

  const fetchHistory = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const logs = await api.get("/audit-trail/login-history");
      const mapped = logs.map((l) => ({
        id: l.id,
        waktu: formatWaktu(l.createdAt),
        username: l.user?.username || l.entitas || "-",
        nama: l.user?.nama || "-",
        status: l.aksi === "LOGIN_BERHASIL" ? "Berhasil" : "Gagal",
        keterangan: l.alasan || "-",
      }));
      setHistory(mapped);
    } catch (err) {
      console.error("[RiwayatLogin] Gagal memuat riwayat login:", err);
      setErrorMsg(err.message || "Gagal memuat riwayat login.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const userList = [...new Set(history.map((h) => h.username).filter((u) => u && u !== "-"))];

  const filtered = history.filter((h) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      h.username.toLowerCase().includes(q) ||
      (h.nama || "").toLowerCase().includes(q) ||
      (h.keterangan || "").toLowerCase().includes(q);
    const matchStatus = !filterStatus || h.status === filterStatus;
    const matchUser = !filterUser || h.username === filterUser;
    return matchSearch && matchStatus && matchUser;
  });

  const totalBerhasil = history.filter((h) => h.status === "Berhasil").length;
  const totalGagal = history.filter((h) => h.status === "Gagal").length;

  const handleExport = () => {
    if (filtered.length === 0) {
      alert("Tidak ada data untuk diekspor.");
      return;
    }
    const headers = ["No", "Waktu", "Username", "Nama", "Status", "Keterangan & IP"];
    const rows = filtered.map((h, i) => [
      i + 1,
      h.waktu,
      h.username,
      h.nama,
      h.status,
      h.keterangan,
    ]);
    exportCSV(`riwayat-login-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Riwayat Login</h2>
          <p>
            Log percobaan login ke sistem dari PostgreSQL. Membantu mendeteksi akses mencurigakan. Read-only.
          </p>
        </div>
        <button className="btn" onClick={handleExport} disabled={loading}>
          Ekspor CSV
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
          <strong>Error:</strong> {errorMsg}
          <button className="btn btn-sm" style={{ marginLeft: 12 }} onClick={fetchHistory}>
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Total Percobaan Login</div>
          <div className="value">{history.length}</div>
        </div>
        <div className="stat-card">
          <div className="label">Berhasil</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {totalBerhasil}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">Gagal / Ditolak</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {totalGagal}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari username, nama, IP, keterangan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={filterUser} onChange={(e) => setFilterUser(e.target.value)}>
            <option value="">Semua Pengguna</option>
            {userList.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Semua Status</option>
            <option value="Berhasil">Berhasil</option>
            <option value="Gagal">Gagal</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>{filtered.length} baris</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Waktu</th>
                <th>Username</th>
                <th>Nama</th>
                <th>Status</th>
                <th>Keterangan & IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Memuat riwayat login...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Tidak ada riwayat login yang sesuai filter.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((h, i) => (
                  <tr key={h.id}>
                    <td>{i + 1}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{h.waktu}</td>
                    <td>
                      <code>{h.username}</code>
                    </td>
                    <td>{h.nama}</td>
                    <td>
                      <span
                        className={`badge ${h.status === "Berhasil" ? "badge-success" : "badge-danger"}`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td>{h.keterangan}</td>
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