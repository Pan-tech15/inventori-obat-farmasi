import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const formatWaktuSingkat = (iso) => {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    aktif: 0,
    nonaktif: 0,
    jumlahKabKota: 0,
    totalAudit: 0,
    backupTerakhir: null,
  });
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchSummary = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [users, refIfk, logs] = await Promise.all([
          api.get("/users"),
          api.get("/referensi/ifk"),
          api.get("/audit-trail"),
        ]);

        const userList = Array.isArray(users) ? users : [];
        const ifkList = Array.isArray(refIfk) ? refIfk : [];
        const logList = Array.isArray(logs) ? logs : [];

        const aktif = userList.filter((u) => u.status === "Aktif").length;
        const nonaktif = userList.filter((u) => u.status === "Nonaktif").length;
        const backupLog = logList.find(
          (l) => l.modul === "Backup & Restore" && l.aksi === "BACKUP",
        );

        setStats({
          aktif,
          nonaktif,
          jumlahKabKota: ifkList.length,
          totalAudit: logList.length,
          backupTerakhir: backupLog
            ? {
                waktu: new Date(backupLog.createdAt).toLocaleDateString(
                  "id-ID",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  },
                ),
                nama: backupLog.entitas,
                ukuran: backupLog.alasan || "-",
              }
            : null,
        });
        setRecentLogs(logList.slice(0, 5));
      } catch (err) {
        console.error("[AdminDashboard] Gagal memuat ringkasan sistem:", err);
        setErrorMsg(err.message || "Gagal memuat ringkasan dashboard sistem.");
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, []);

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">
          Memuat ringkasan administrasi sistem...
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Dashboard Administrasi Sistem</h2>
          <p>
            Ringkasan pengelolaan pengguna, referensi wilayah IFK, pencadangan
            data, dan jejak audit.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/admin/backup")}
        >
          + Backup Database
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card accent-green clickable"
          onClick={() => navigate("/admin/pengguna")}
        >
          <div className="label">Pengguna Aktif</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {stats.aktif}
          </div>
          <div className="desc">{stats.nonaktif} akun berstatus nonaktif</div>
        </div>

        <div
          className="stat-card accent-teal clickable"
          onClick={() => navigate("/admin/master-referensi")}
        >
          <div className="label">Wilayah IFK Kab/Kota</div>
          <div className="value">{stats.jumlahKabKota}</div>
          <div className="desc">Instalasi Farmasi Kab/Kota terdaftar</div>
        </div>

        <div
          className="stat-card accent-amber clickable"
          onClick={() => navigate("/admin/backup")}
        >
          <div className="label">Backup Terakhir</div>
          <div className="value" style={{ fontSize: 18 }}>
            {stats.backupTerakhir ? stats.backupTerakhir.waktu : "Belum Ada"}
          </div>
          <div className="desc">
            {stats.backupTerakhir
              ? `${stats.backupTerakhir.nama} (${stats.backupTerakhir.ukuran})`
              : "Klik untuk membuat cadangan data"}
          </div>
        </div>

        <div
          className="stat-card accent-slate clickable"
          onClick={() => navigate("/admin/audit-trail")}
        >
          <div className="label">Log Audit Trail</div>
          <div className="value">
            {stats.totalAudit.toLocaleString("id-ID")}
          </div>
          <div className="desc">Total rekaman aktivitas tercatat</div>
        </div>
      </div>

      <div className="dashboard-split">
        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3>Aktivitas Audit Terbaru</h3>
              <p>5 catatan tindakan terakhir di seluruh modul</p>
            </div>
            <button
              className="btn btn-sm"
              onClick={() => navigate("/admin/audit-trail")}
            >
              Semua Log →
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="empty-state">
              Belum ada aktivitas tercatat di Audit Trail.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Pengguna</th>
                    <th>Modul &amp; Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                        {formatWaktuSingkat(log.createdAt)}
                      </td>
                      <td>
                        <code>{log.user?.username || "sistem"}</code>
                      </td>
                      <td>
                        <div className="cell-title">{log.modul}</div>
                        <div className="cell-sub">{log.aksi}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card" style={{ marginBottom: 0 }}>
          <div className="card-header">
            <div>
              <h3>Kebijakan &amp; Pengingat Admin</h3>
              <p>Standar operasional pemeliharaan dan keamanan sistem</p>
            </div>
          </div>

          <div className="notif-panel">
            <div className="notif-item warning">
              <div className="notif-body">
                <strong>Kewajiban Backup Harian</strong>
                <span>
                  Lakukan pencadangan basis data minimal 1× sehari melalui menu
                  Backup &amp; Restore.
                </span>
              </div>
            </div>
            <div className="notif-item danger">
              <div className="notif-body">
                <strong>Pemantauan Keamanan Login</strong>
                <span>
                  Periksa Riwayat Login secara berkala untuk mendeteksi
                  percobaan akses gagal berulang.
                </span>
              </div>
            </div>
            <div className="notif-item info">
              <div className="notif-body">
                <strong>Integritas Data Pengguna &amp; Audit</strong>
                <span>
                  Nonaktifkan akun staf yang tidak lagi bertugas tanpa menghapus
                  riwayat transaksinya.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
