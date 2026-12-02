import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    aktif: 0,
    nonaktif: 0,
    jumlahKabKota: 0,
    backupTerakhir: null,
  });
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

        const aktif = users.filter((u) => u.status === "Aktif").length;
        const nonaktif = users.filter((u) => u.status === "Nonaktif").length;
        const backupLog = logs.find(
          (l) => l.modul === "Backup & Restore" && l.aksi === "BACKUP"
        );

        setStats({
          aktif,
          nonaktif,
          jumlahKabKota: refIfk.length,
          backupTerakhir: backupLog
            ? {
                waktu: new Date(backupLog.createdAt).toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                }),
                nama: backupLog.entitas,
                ukuran: backupLog.alasan || "-",
              }
            : null,
        });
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
        <div className="empty-state">Memuat ringkasan sistem...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Dashboard Sistem</h2>
          <p>Ringkasan administrasi dan pengawasan sistem inventori obat</p>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/admin/pengguna")}
        >
          <div className="label">Pengguna Aktif</div>
          <div className="value">{stats.aktif}</div>
          <div className="desc">{stats.nonaktif} pengguna nonaktif</div>
        </div>

        <div
          className="stat-card"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/admin/master-referensi")}
        >
          <div className="label">Kabupaten / Kota</div>
          <div className="value">{stats.jumlahKabKota}</div>
          <div className="desc">Instalasi Farmasi Kab/Kota terdaftar</div>
        </div>

        <div
          className="stat-card"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/admin/backup")}
        >
          <div className="label">Backup Terakhir</div>
          <div className="value" style={{ fontSize: 16 }}>
            {stats.backupTerakhir ? stats.backupTerakhir.waktu : "Belum ada"}
          </div>
          <div className="desc">
            {stats.backupTerakhir
              ? `${stats.backupTerakhir.nama} (${stats.backupTerakhir.ukuran})`
              : "Klik untuk melakukan backup"}
          </div>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 12, fontSize: 15 }}>Pengingat Admin</h3>
        <ul style={{ paddingLeft: 20, lineHeight: 2, fontSize: 13, color: "var(--gray-600)" }}>
          <li>
            Backup adalah <strong>kewajiban</strong> Admin. Lakukan minimal 1× sehari.
          </li>
          <li>
            Periksa <strong>Riwayat Login</strong> untuk mendeteksi percobaan login mencurigakan.
          </li>
          <li>Nonaktifkan pengguna yang tidak lagi bertugas — jangan dihapus.</li>
          <li>Setiap perubahan konfigurasi tercatat di Audit Trail.</li>
        </ul>
      </div>
    </>
  );
}