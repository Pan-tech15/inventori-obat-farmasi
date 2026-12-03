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
    if (d <= thresholds.critical * 30) {
      return {
        status: "normal",
        days: d,
        label: `${d} Hari`,
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= thresholds.warning * 30) {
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
  const berisikoCount = filtered.filter(
    (r) => r.exp.status === "expired" || r.exp.color !== "safe",
  ).length;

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
        <div className="empty-state">Memuat data persediaan per batch...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Monitoring Persediaan</h2>
          <p>
            Pengawasan stok per batch (read-only). Untuk koreksi atau karantina
            stok, koordinasikan dengan Operator.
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
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card accent-slate">
          <div className="label">Total Batch Terfilter</div>
          <div className="value">{fmt(filtered.length)}</div>
          <div className="desc">Batch aktif di gudang</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Total Unit Stok</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {fmt(totalUnit)}
          </div>
          <div className="desc">Akumulasi seluruh satuan</div>
        </div>
        <div className="stat-card accent-teal">
          <div className="label">Total Nilai Persediaan</div>
          <div className="value" style={{ fontSize: 20 }}>
            Rp {fmt(totalNilai)}
          </div>
          <div className="desc">Valuasi berdasarkan harga satuan</div>
        </div>
        <div className="stat-card accent-amber">
          <div className="label">Batch Berisiko / Expired</div>
          <div
            className="value"
            style={{
              color: berisikoCount > 0 ? "var(--danger)" : "var(--success)",
            }}
          >
            {fmt(berisikoCount)}
          </div>
          <div className="desc">Mendekati atau melewati expiry</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar no-print">
          <div className="segmented-group">
            {[
              { key: "", label: "Semua Status" },
              { key: "normal", label: "Normal" },
              { key: "expired", label: "Kedaluwarsa" },
            ].map((st) => (
              <button
                key={st.key}
                type="button"
                className={`segmented-btn ${filterStatus === st.key ? "active" : ""}`}
                onClick={() => setFilterStatus(st.key)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari nama obat, batch, pabrik, atau program..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 250 }}
          />
          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
          >
            <option value="">Semua Kategori &amp; Program</option>
            {jenisOptions.map((j) => (
              <option key={j.value} value={j.value}>
                {j.label}
              </option>
            ))}
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} baris</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Obat</th>
                <th>No Batch</th>
                <th>Expiry</th>
                <th>Sisa Waktu</th>
                <th style={{ textAlign: "right" }}>Stok</th>
                <th>Kategori</th>
                <th>Program Spesifik</th>
                <th>Pabrik &amp; Anggaran</th>
                <th style={{ textAlign: "right" }}>Nilai Stok</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <div className="empty-state">
                      Tidak ada data batch yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="cell-title">{r.namaObat}</td>
                    <td>
                      <code>{r.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(r.expiry).slice(0, 10)}
                    </td>
                    <td>
                      <span className={`badge ${r.exp.badgeClass}`}>
                        {r.exp.label}
                      </span>
                    </td>
                    <td className="num-col">
                      {fmt(r.stok)}{" "}
                      <span
                        style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                      >
                        {r.satuan}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          r.jenis === "Program" ? "badge-info" : "badge-warning"
                        }`}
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
                            border: "1px solid var(--primary-border)",
                          }}
                        >
                          {r.program}
                        </span>
                      ) : (
                        <span style={{ color: "var(--gray-400)" }}>—</span>
                      )}
                    </td>
                    <td>
                      <div className="cell-title" style={{ fontSize: 12.5 }}>
                        {r.pabrik || "-"}
                      </div>
                      <div className="cell-sub">{r.sumberAnggaran || "-"}</div>
                    </td>
                    <td className="num-col">
                      Rp {fmt(Number(r.stok || 0) * Number(r.hargaSatuan || 0))}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          r.exp.status === "normal"
                            ? "badge-success"
                            : "badge-danger"
                        }`}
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
