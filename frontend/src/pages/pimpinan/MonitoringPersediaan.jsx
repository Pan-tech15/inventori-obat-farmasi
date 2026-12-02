import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function MonitoringPersediaan() {
  const [batches, setBatches] = useState([]);
  const [thresholds, setThresholds] = useState({ warning: 8, critical: 6 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [resBatch, resKonfig] = await Promise.all([
          api.get("/batch"),
          api.get("/referensi/konfigurasi").catch(() => []),
        ]);

        setBatches(Array.isArray(resBatch) ? resBatch : []);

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
        console.error("[MonitoringPersediaan] Gagal memuat persediaan:", err);
        setErrorMsg(err.message || "Gagal memuat data persediaan.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getExpiryInfo = (expiryDate) => {
    if (!expiryDate) {
      return {
        status: "normal",
        days: 9999,
        label: "-",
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
        badgeClass: "badge-danger",
      };
    }
    if (d <= thresholds.critical * 30) {
      return {
        status: "normal",
        days: d,
        label: `${d} Hari`,
        badgeClass: "badge-danger",
      };
    }
    if (d <= thresholds.warning * 30) {
      return {
        status: "normal",
        days: d,
        label: `${d} Hari`,
        badgeClass: "badge-warning",
      };
    }
    return {
      status: "normal",
      days: d,
      label: `${d} Hari`,
      badgeClass: "badge-success",
    };
  };

  const rows = useMemo(
    () =>
      batches
        .filter((b) => b.status !== "dimusnahkan")
        .map((b) => ({
          ...b,
          namaObat: b.obat?.nama || "-",
          satuan: b.obat?.satuan || "-",
          jenis: b.obat?.jenis || "Buffer",
          program: b.obat?.program || "Umum",
          exp: getExpiryInfo(b.expiry),
        })),
    [batches, thresholds],
  );

  // Opsi filter jenis + program spesifik dinamis dari data
  const jenisOptions = useMemo(() => {
    const programs = Array.from(
      new Set(
        rows
          .filter(
            (r) => r.jenis === "Program" && r.program && r.program !== "Umum",
          )
          .map((r) => r.program),
      ),
    );
    return [
      { value: "Buffer", label: "Buffer" },
      { value: "Program", label: "Semua Program" },
      ...programs.map((p) => ({
        value: `Program:${p}`,
        label: `Program: ${p}`,
      })),
    ];
  }, [rows]);

  const filtered = rows.filter((r) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      r.namaObat.toLowerCase().includes(q) ||
      (r.noBatch || "").toLowerCase().includes(q) ||
      (r.pabrik || "").toLowerCase().includes(q) ||
      (r.program || "").toLowerCase().includes(q);

    let matchJenis = true;
    if (filterJenis === "Buffer") {
      matchJenis = r.jenis === "Buffer";
    } else if (filterJenis === "Program") {
      matchJenis = r.jenis === "Program";
    } else if (filterJenis.startsWith("Program:")) {
      const targetProg = filterJenis.slice("Program:".length);
      matchJenis = r.jenis === "Program" && r.program === targetProg;
    }

    const matchStatus = !filterStatus || r.exp.status === filterStatus;
    return matchSearch && matchJenis && matchStatus;
  });

  const totalUnit = filtered.reduce((s, r) => s + Number(r.stok || 0), 0);
  const totalNilai = filtered.reduce(
    (s, r) => s + Number(r.stok || 0) * Number(r.hargaSatuan || 0),
    0,
  );

  const handleExportCSV = () => {
    exportCSV(
      `Monitoring_Persediaan_${new Date().toLocaleDateString("en-CA")}.csv`,
      [
        "Nama Obat",
        "Batch",
        "Expiry",
        "Sisa Hari",
        "Status Kedaluwarsa",
        "Stok",
        "Satuan",
        "Jenis",
        "Program Spesifik",
        "Pabrik",
        "Sumber Anggaran",
        "Harga Satuan",
        "Nilai Stok",
        "Status Batch",
      ],
      filtered.map((r) => [
        r.namaObat,
        r.noBatch,
        String(r.expiry).slice(0, 10),
        r.exp.days,
        r.exp.label,
        r.stok,
        r.satuan,
        r.jenis,
        r.jenis === "Program" ? r.program : "-",
        r.pabrik || "-",
        r.sumberAnggaran || "-",
        r.hargaSatuan || 0,
        Number(r.stok || 0) * Number(r.hargaSatuan || 0),
        r.exp.status === "normal" ? "Normal" : "Kedaluwarsa",
      ]),
    );
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data persediaan...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Monitoring Persediaan</h2>
          <p>
            Pantau stok per batch dari PostgreSQL. Read-only — untuk tindakan
            koreksi, hubungi Operator.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }} className="no-print">
          <button className="btn" onClick={exportPDFViaPrint}>
            Cetak PDF
          </button>
          <button
            className="btn btn-primary"
            onClick={handleExportCSV}
            disabled={filtered.length === 0}
          >
            Ekspor Excel
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Total Batch</div>
          <div className="value">{fmt(filtered.length)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Unit Stok</div>
          <div className="value">{fmt(totalUnit)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Nilai Stok</div>
          <div className="value" style={{ fontSize: 20 }}>
            Rp {fmt(totalNilai)}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nama, batch, pabrik, atau program..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Jenis</option>
            {jenisOptions.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="normal">Normal</option>
            <option value="expired">Kedaluwarsa</option>
          </select>
          <span className="spacer" />
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {filtered.length} baris
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Batch</th>
                <th>Expiry</th>
                <th>Sisa Waktu</th>
                <th style={{ textAlign: "right" }}>Stok</th>
                <th>Satuan</th>
                <th>Jenis</th>
                <th>Program Spesifik</th>
                <th>Pabrik</th>
                <th style={{ textAlign: "right" }}>Nilai Stok</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11}>
                    <div className="empty-state">Tidak ada data.</div>
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td>{r.namaObat}</td>
                    <td>
                      <code>{r.noBatch}</code>
                    </td>
                    <td>{String(r.expiry).slice(0, 10)}</td>
                    <td>
                      <span className={`badge ${r.exp.badgeClass}`}>
                        {r.exp.label}
                      </span>
                    </td>
                    <td style={{ textAlign: "right" }}>{fmt(r.stok)}</td>
                    <td>{r.satuan}</td>
                    <td>
                      <span
                        className={`badge ${r.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                      >
                        {r.jenis}
                      </span>
                    </td>
                    <td>
                      {r.jenis === "Program" ? (
                        <span
                          className="badge"
                          style={{
                            background: "var(--primary-light)",
                            color: "var(--primary-dark)",
                          }}
                        >
                          {r.program}
                        </span>
                      ) : (
                        <span style={{ color: "var(--gray-400)" }}>-</span>
                      )}
                    </td>
                    <td>{r.pabrik || "-"}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      Rp {fmt(Number(r.stok || 0) * Number(r.hargaSatuan || 0))}
                    </td>
                    <td>
                      <span
                        className={`badge ${r.exp.status === "normal" ? "badge-success" : "badge-danger"}`}
                      >
                        {r.exp.status === "normal" ? "Normal" : "Kedaluwarsa"}
                      </span>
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
