import { useState, useEffect } from "react";
import { api } from "../../api/client";
import ConfirmDialog from "../../components/ConfirmDialog";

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

export default function BackupRestore() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmRestore, setConfirmRestore] = useState(null);
  const [backingUp, setBackingUp] = useState(false);

  const fetchBackups = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const logs = await api.get("/audit-trail");
      const backupLogs = logs
        .filter((l) => l.modul === "Backup & Restore" && l.aksi === "BACKUP")
        .map((l) => ({
          id: l.id,
          nama: l.entitas,
          ukuran: l.alasan || "-",
          waktu: formatWaktu(l.createdAt),
          status: "Sukses",
          oleh: l.user?.username || "admin",
        }));
      setBackups(backupLogs);
    } catch (err) {
      console.error("[BackupRestore] Gagal memuat riwayat backup:", err);
      setErrorMsg(err.message || "Gagal memuat riwayat backup.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBackups();
  }, []);

  const downloadJsonSnapshot = (filename, payload) => {
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const sizeKb = `${Math.max(1, Math.round(blob.size / 1024))} KB`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return sizeKb;
  };

  const handleBackup = async () => {
    setBackingUp(true);
    setErrorMsg("");
    try {
      // Kumpulkan snapshot data dari endpoint backend yang aktif
      const [users, obat, referensi, batch, permintaan, sbbk, penerimaan, transaksi] =
        await Promise.all([
          api.get("/users").catch(() => []),
          api.get("/obat").catch(() => []),
          api.get("/referensi").catch(() => []),
          api.get("/batch").catch(() => []),
          api.get("/permintaan").catch(() => []),
          api.get("/sbbk").catch(() => []),
          api.get("/penerimaan").catch(() => []),
          api.get("/transaksi").catch(() => []),
        ]);

      const now = new Date();
      const nama = `backup_${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}.json`;

      const snapshot = {
        exportedAt: now.toISOString(),
        database: "inventori_obat_farmasi",
        tables: { users, obat, referensi, batch, permintaan, sbbk, penerimaan, transaksi },
      };

      const ukuran = downloadJsonSnapshot(nama, snapshot);

      await api.post("/audit-trail", {
        modul: "Backup & Restore",
        aksi: "BACKUP",
        entitas: nama,
        alasan: ukuran,
      });

      await fetchBackups();
    } catch (err) {
      console.error("[BackupRestore] Gagal melakukan backup:", err);
      setErrorMsg(err.message || "Gagal membuat file backup.");
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestore = (b) => {
    setConfirmRestore({
      backup: b,
      onConfirm: async () => {
        try {
          await api.post("/audit-trail", {
            modul: "Backup & Restore",
            aksi: "SIMULASI_RESTORE",
            entitas: b.nama,
            alasan: "Permintaan restore database dicatat oleh Admin",
          });
          alert(
            `Permintaan restore dari ${b.nama} telah dicatat di Audit Trail.\nUntuk pemulihan penuh PostgreSQL (.sql), jalankan pg_restore / psql melalui konsol server database.`
          );
        } catch (err) {
          console.error("[BackupRestore] Gagal mencatat restore:", err);
          alert(`Gagal mencatat log restore: ${err.message}`);
        } finally {
          setConfirmRestore(null);
        }
      },
    });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Backup & Restore</h2>
          <p>Backup adalah kewajiban Admin. Lakukan minimal 1× sehari.</p>
        </div>
        <button className="btn btn-primary" onClick={handleBackup} disabled={backingUp}>
          {backingUp ? "Memproses..." : "+ Backup Sekarang"}
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="card" style={{ background: "#fffaeb", borderColor: "#fedf89" }}>
        <p style={{ fontSize: 13, color: "#b54708" }}>
          <strong>Peringatan:</strong> Restore akan <strong>menimpa seluruh data</strong> saat ini dengan data dari file backup. Pastikan Anda sudah melakukan backup terbaru sebelum restore.
        </p>
      </div>

      <div className="card">
        <h3 style={{ fontSize: 15, marginBottom: 12 }}>Riwayat Backup</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Nama File</th>
                <th>Ukuran</th>
                <th>Waktu</th>
                <th>Oleh</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat riwayat backup...</div>
                  </td>
                </tr>
              ) : backups.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Belum ada riwayat backup tercatat. Klik "+ Backup Sekarang" untuk membuat cadangan data.
                    </div>
                  </td>
                </tr>
              ) : (
                backups.map((b, i) => (
                  <tr key={b.id}>
                    <td>{i + 1}</td>
                    <td>
                      <code>{b.nama}</code>
                    </td>
                    <td>{b.ukuran}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{b.waktu}</td>
                    <td>{b.oleh}</td>
                    <td>
                      <span className="badge badge-success">{b.status}</span>
                    </td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={handleBackup}
                        style={{ marginRight: 6 }}
                        disabled={backingUp}
                      >
                        Unduh Baru
                      </button>
                      <button className="btn btn-sm btn-danger" onClick={() => handleRestore(b)}>
                        Restore
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {confirmRestore && (
        <ConfirmDialog
          title="Restore Database"
          message={`Restore dari ${confirmRestore.backup.nama}? Seluruh data saat ini akan ditimpa. Pastikan Anda sudah backup terbaru.`}
          confirmLabel="Ya, Lanjutkan"
          danger
          onConfirm={confirmRestore.onConfirm}
          onCancel={() => setConfirmRestore(null)}
        />
      )}
    </>
  );
}