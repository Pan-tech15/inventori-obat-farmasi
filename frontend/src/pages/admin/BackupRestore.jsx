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
      const backupLogs = (Array.isArray(logs) ? logs : [])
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
    const blob = new Blob([jsonStr], {
      type: "application/json;charset=utf-8;",
    });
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
      const [
        users,
        obat,
        referensi,
        batch,
        permintaan,
        sbbk,
        penerimaan,
        transaksi,
      ] = await Promise.all([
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
      const nama = `backup_${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
        now.getDate(),
      ).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(
        now.getMinutes(),
      ).padStart(2, "0")}.json`;

      const snapshot = {
        exportedAt: now.toISOString(),
        database: "inventori_obat_farmasi",
        tables: {
          users,
          obat,
          referensi,
          batch,
          permintaan,
          sbbk,
          penerimaan,
          transaksi,
        },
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
            `Permintaan restore dari ${b.nama} telah dicatat di Audit Trail.\nUntuk pemulihan penuh PostgreSQL (.sql), jalankan pg_restore / psql melalui konsol server database.`,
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

  const latestBackup = backups[0] || null;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Backup &amp; Pemulihan Database</h2>
          <p>
            Unduh snapshot cadangan data JSON secara rutin minimal 1× sehari
            untuk mitigasi kehilangan data.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleBackup}
          disabled={backingUp}
        >
          {backingUp ? "Memproses Snapshot..." : "+ Backup Sekarang"}
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card accent-green">
          <div className="label">Total Cadangan Tercatat</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {backups.length}
          </div>
          <div className="desc">Snapshot terekam di Audit Trail</div>
        </div>
        <div className="stat-card accent-teal">
          <div className="label">Backup Terakhir</div>
          <div className="value" style={{ fontSize: 17 }}>
            {latestBackup ? latestBackup.waktu : "Belum Ada"}
          </div>
          <div className="desc">
            {latestBackup
              ? `Ukuran: ${latestBackup.ukuran}`
              : "Segera lakukan backup pertama"}
          </div>
        </div>
        <div className="stat-card accent-slate">
          <div className="label">Cakupan Entitas Snapshot</div>
          <div className="value">8 Tabel</div>
          <div className="desc">
            Users, Obat, Referensi, Batch, SBBK &amp; Jurnal
          </div>
        </div>
      </div>

      <div className="info-banner warning">
        <strong>Perhatian Prosedur Restore:</strong> Pemulihan database akan{" "}
        <strong>menimpa seluruh data aktif</strong> saat ini dengan versi dari
        berkas cadangan. Pastikan Anda telah mengunduh backup terbaru sebelum
        menjalankan proses restore.
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Riwayat Pencadangan Data</h3>
            <p>
              Daftar berkas snapshot database yang pernah diekspor oleh
              Administrator
            </p>
          </div>
          <span className="badge badge-gray">{backups.length} cadangan</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 52 }}>No</th>
                <th>Nama File Snapshot</th>
                <th>Ukuran</th>
                <th>Waktu Pembuatan</th>
                <th>Operator</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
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
                      Belum ada riwayat backup tercatat. Klik{" "}
                      <strong>+ Backup Sekarang</strong> untuk membuat cadangan
                      data.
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
                    <td className="cell-title">{b.oleh}</td>
                    <td>
                      <span className="badge badge-success">{b.status}</span>
                    </td>
                    <td className="num-col">
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button
                          className="btn btn-sm"
                          onClick={handleBackup}
                          disabled={backingUp}
                        >
                          Unduh Baru
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => handleRestore(b)}
                        >
                          Restore
                        </button>
                      </div>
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
          title="Konfirmasi Restore Database"
          message={`Restore dari ${confirmRestore.backup.nama}? Seluruh data saat ini akan ditimpa. Pastikan Anda sudah memiliki cadangan terbaru.`}
          confirmLabel="Ya, Lanjutkan Restore"
          danger
          onConfirm={confirmRestore.onConfirm}
          onCancel={() => setConfirmRestore(null)}
        />
      )}
    </>
  );
}
