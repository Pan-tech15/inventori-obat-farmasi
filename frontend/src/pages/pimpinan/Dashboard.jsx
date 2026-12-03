import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const buildExpiryHelper = (warningMonths = 8, criticalMonths = 6) => {
  const warningDays = warningMonths * 30;
  const criticalDays = criticalMonths * 30;

  return (expiryDate) => {
    if (!expiryDate) {
      return {
        status: "normal",
        days: 9999,
        label: "-",
        color: "safe",
        badgeClass: "badge-success",
      };
    }
    const dateOnly = String(expiryDate).slice(0, 10);
    const expDate = new Date(`${dateOnly}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const d = Math.ceil((expDate - today) / 86400000);
    if (d < 0) {
      return {
        status: "expired",
        days: d,
        label: "Kedaluwarsa",
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= criticalDays) {
      return {
        status: "normal",
        days: d,
        label: `${d} Hari`,
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= warningDays) {
      return {
        status: "normal",
        days: d,
        label: `${d} Hari`,
        color: "warning",
        badgeClass: "badge-warning",
      };
    }
    return {
      status: "normal",
      days: d,
      label: `${d} Hari`,
      color: "safe",
      badgeClass: "badge-success",
    };
  };
};

export default function Dashboard() {
  const navigate = useNavigate();
  const session = JSON.parse(localStorage.getItem("session") || "{}");

  const [batches, setBatches] = useState([]);
  const [sbbkList, setSbbkList] = useState([]);
  const [penyesuaianList, setPenyesuaianList] = useState([]);
  const [thresholds, setThresholds] = useState({ warning: 8, critical: 6 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [resBatch, resSbbk, resPenyesuaian, resKonfig] =
          await Promise.all([
            api.get("/batch"),
            api.get("/sbbk"),
            api.get("/penyesuaian"),
            api.get("/referensi/konfigurasi").catch((err) => {
              console.warn(
                "[MonitoringDashboard] Gagal memuat konfigurasi, gunakan default:",
                err,
              );
              return [];
            }),
          ]);

        setBatches(Array.isArray(resBatch) ? resBatch : []);
        setSbbkList(Array.isArray(resSbbk) ? resSbbk : []);
        setPenyesuaianList(Array.isArray(resPenyesuaian) ? resPenyesuaian : []);

        let warning = 8;
        let critical = 6;
        (resKonfig || []).forEach((k) => {
          if (
            k.nama === "expiryWarning" &&
            !Number.isNaN(Number(k.keterangan))
          ) {
            warning = Number(k.keterangan);
          }
          if (
            k.nama === "expiryCritical" &&
            !Number.isNaN(Number(k.keterangan))
          ) {
            critical = Number(k.keterangan);
          }
        });
        setThresholds({ warning, critical });
      } catch (err) {
        console.error("[MonitoringDashboard] Gagal memuat data:", err);
        setErrorMsg(err.message || "Gagal memuat data monitoring.");
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  const getExpiryInfo = useMemo(
    () => buildExpiryHelper(thresholds.warning, thresholds.critical),
    [thresholds],
  );

  const activeBatches = useMemo(
    () =>
      batches
        .filter((b) => b.status !== "dimusnahkan")
        .map((b) => ({
          ...b,
          exp: getExpiryInfo(b.expiry),
        })),
    [batches, getExpiryInfo],
  );

  const totalBatchAktif = activeBatches.filter(
    (b) => b.exp.status === "normal",
  ).length;
  const kritisExpiry = activeBatches.filter(
    (b) => b.exp.status === "normal" && b.exp.color !== "safe",
  ).length;
  const expired = activeBatches.filter(
    (b) => b.exp.status === "expired",
  ).length;
  const totalUnitStok = activeBatches.reduce(
    (s, b) => s + Number(b.stok || 0),
    0,
  );
  const totalNilaiStok = activeBatches.reduce(
    (s, b) => s + Number(b.stok || 0) * Number(b.hargaSatuan || 0),
    0,
  );

  const sbbkTerbit = sbbkList.filter((s) => s.status === "terbit").length;

  const opnameTerakhir = useMemo(() => {
    const opnames = penyesuaianList
      .filter((p) => p.tipe === "opname")
      .sort(
        (a, b) =>
          new Date(b.tanggal) - new Date(a.tanggal) ||
          (b.id || 0) - (a.id || 0),
      );
    return opnames[0] || null;
  }, [penyesuaianList]);

  const totalVarianceTerakhir = useMemo(() => {
    if (!opnameTerakhir?.items) return 0;
    return opnameTerakhir.items.reduce(
      (sum, it) => sum + Number(it.selisih || 0),
      0,
    );
  }, [opnameTerakhir]);

  const koreksiTerbaru = useMemo(() => {
    return penyesuaianList
      .filter((p) => p.tipe === "manual")
      .sort(
        (a, b) =>
          new Date(b.tanggal) - new Date(a.tanggal) ||
          (b.id || 0) - (a.id || 0),
      )
      .flatMap((doc) =>
        (doc.items || []).map((it) => ({
          id: `${doc.id}-${it.id}`,
          tanggal: String(doc.tanggal || "").slice(0, 10),
          referensi: doc.nomor,
          namaObat: it.batch?.obat?.nama || "-",
          noBatch: it.batch?.noBatch || "-",
          selisih: Number(it.selisih || 0),
          kategoriAlasan: it.kategoriAlasan || "-",
          alasan: it.alasan || doc.catatan || "-",
        })),
      )
      .slice(0, 5);
  }, [penyesuaianList]);

  const batchKritis = useMemo(() => {
    return activeBatches
      .filter((b) => b.exp.status === "expired" || b.exp.color !== "safe")
      .sort((a, b) => a.exp.days - b.exp.days)
      .slice(0, 5);
  }, [activeBatches]);

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">
          Memuat ringkasan monitoring persediaan &amp; transaksi...
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Dashboard Monitoring</h2>
          <p>
            Selamat datang, {session.nama || session.role || "Pimpinan"} —
            pengawasan stok gudang, risiko kedaluwarsa FEFO, dan mutasi
            transaksi.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }} className="no-print">
          <button
            className="btn"
            onClick={() => navigate("/admin/monitoring-persediaan")}
          >
            Stok per Batch
          </button>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/admin/monitoring-laporan")}
          >
            Buka Laporan &amp; Ekspor
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      {(expired > 0 || kritisExpiry > 0) && (
        <div className="alert-card no-print">
          <div className="alert-card-title">
            <span>Perhatian Pengawasan Kedaluwarsa</span>
          </div>
          <ul>
            {expired > 0 && (
              <li>
                Terdapat <strong>{fmt(expired)} batch kedaluwarsa</strong> yang
                masih tercatat aktif dan perlu segera ditindaklanjuti Operator
                untuk karantina/pemusnahan.
              </li>
            )}
            {kritisExpiry > 0 && (
              <li>
                Terdapat{" "}
                <strong>{fmt(kritisExpiry)} batch mendekati kedaluwarsa</strong>{" "}
                (≤ {thresholds.warning} bulan) yang harus diprioritaskan pada
                distribusi FEFO.
              </li>
            )}
          </ul>
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card accent-green clickable"
          onClick={() => navigate("/admin/monitoring-persediaan")}
        >
          <div className="label">Batch Aktif</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {fmt(totalBatchAktif)}
          </div>
          <div className="desc">
            {fmt(totalUnitStok)} unit · {rupiah(totalNilaiStok)}
          </div>
        </div>

        <div
          className="stat-card accent-amber clickable"
          onClick={() => navigate("/admin/monitoring-persediaan")}
        >
          <div className="label">Mendekati Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {fmt(kritisExpiry)}
          </div>
          <div className="desc">
            ≤ {thresholds.warning} bln (kuning) · ≤ {thresholds.critical} bln
            (merah)
          </div>
        </div>

        <div
          className="stat-card accent-rose clickable"
          onClick={() => navigate("/admin/monitoring-persediaan")}
        >
          <div className="label">Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {fmt(expired)}
          </div>
          <div className="desc">Perlu karantina &amp; pemusnahan</div>
        </div>

        <div
          className="stat-card accent-teal clickable"
          onClick={() => navigate("/admin/monitoring-transaksi")}
        >
          <div className="label">SBBK Terbit</div>
          <div className="value">{fmt(sbbkTerbit)}</div>
          <div className="desc">Dokumen distribusi ke Kab/Kota</div>
        </div>

        <div
          className="stat-card accent-slate clickable"
          onClick={() => navigate("/admin/monitoring-transaksi")}
        >
          <div className="label">Variance Opname Terakhir</div>
          <div
            className="value"
            style={{
              color:
                totalVarianceTerakhir === 0
                  ? "var(--success)"
                  : "var(--warning)",
            }}
          >
            {totalVarianceTerakhir > 0
              ? `+${fmt(totalVarianceTerakhir)}`
              : fmt(totalVarianceTerakhir)}
          </div>
          <div className="desc">
            {opnameTerakhir
              ? `${opnameTerakhir.nomor} (${String(opnameTerakhir.tanggal).slice(0, 10)})`
              : "Belum ada pencatatan opname"}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Perhatian Pengawasan — Penyesuaian Stok Terbaru</h3>
            <p>
              5 koreksi stok manual terakhir yang dilakukan oleh Operator gudang
            </p>
          </div>
          <button
            className="btn btn-sm no-print"
            onClick={() => navigate("/admin/monitoring-transaksi")}
          >
            Lihat Semua Transaksi →
          </button>
        </div>

        {koreksiTerbaru.length === 0 ? (
          <div className="empty-state">
            Tidak ada penyesuaian stok manual tercatat.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Referensi</th>
                  <th>Nama Obat</th>
                  <th>No Batch</th>
                  <th style={{ textAlign: "right" }}>Selisih</th>
                  <th>Kategori Alasan</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {koreksiTerbaru.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{r.tanggal}</td>
                    <td>
                      <code>{r.referensi}</code>
                    </td>
                    <td className="cell-title">{r.namaObat}</td>
                    <td>
                      <code>{r.noBatch}</code>
                    </td>
                    <td className="num-col">
                      <span
                        className={`badge ${r.selisih >= 0 ? "badge-success" : "badge-warning"}`}
                      >
                        {r.selisih > 0 ? `+${fmt(r.selisih)}` : fmt(r.selisih)}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5 }}>{r.kategoriAlasan}</td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {r.alasan}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Prioritas Pengawasan — Batch Kritis &amp; Kedaluwarsa</h3>
            <p>
              Urutan batch dengan sisa masa simpan terdekat berdasarkan prinsip
              FEFO
            </p>
          </div>
          <button
            className="btn btn-sm no-print"
            onClick={() => navigate("/admin/monitoring-persediaan")}
          >
            Lihat Semua Persediaan →
          </button>
        </div>

        {batchKritis.length === 0 ? (
          <div className="empty-state">
            Seluruh batch aktif berada dalam masa simpan aman.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nama Obat</th>
                  <th>No Batch</th>
                  <th>Tanggal Expiry</th>
                  <th>Sisa Waktu</th>
                  <th style={{ textAlign: "right" }}>Sisa Stok</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {batchKritis.map((b) => (
                  <tr key={b.id}>
                    <td className="cell-title">{b.obat?.nama || "-"}</td>
                    <td>
                      <code>{b.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(b.expiry).slice(0, 10)}
                    </td>
                    <td>
                      <span className={`badge ${b.exp.badgeClass}`}>
                        {b.exp.label}
                      </span>
                    </td>
                    <td className="num-col">
                      {fmt(b.stok)}{" "}
                      <span
                        style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                      >
                        {b.obat?.satuan || ""}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          b.exp.status === "normal"
                            ? "badge-success"
                            : "badge-danger"
                        }`}
                      >
                        {b.exp.status === "normal" ? "Normal" : "Kedaluwarsa"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
