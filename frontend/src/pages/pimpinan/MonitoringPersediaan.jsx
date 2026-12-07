import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export";

const PAGE_SIZE = 6;

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

export default function MonitoringPersediaan() {
  const [batches, setBatches] = useState([]);
  const [thresholds, setThresholds] = useState({ warning: 8, critical: 6 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State Filter
  const [search, setSearch] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterJenisExpiry, setFilterJenisExpiry] = useState("");
  const [expiryMulai, setExpiryMulai] = useState("");
  const [expiryAkhir, setExpiryAkhir] = useState("");

  // State Pagination & Cetak
  const [page, setPage] = useState(1);
  const [isPrinting, setIsPrinting] = useState(false);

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

  // Buka seluruh baris secara otomatis saat dialog cetak/PDF aktif
  useEffect(() => {
    const onBeforePrint = () => setIsPrinting(true);
    const onAfterPrint = () => setIsPrinting(false);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
    };
  }, []);

  // Reset halaman ke 1 saat kriteria filter berubah
  useEffect(() => {
    setPage(1);
  }, [
    search,
    filterJenis,
    filterStatus,
    filterJenisExpiry,
    expiryMulai,
    expiryAkhir,
  ]);

  const getExpiryInfo = (expiryDate) => {
    if (!expiryDate) {
      return {
        status: "normal",
        level: "safe",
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
        level: "expired",
        days: d,
        label: "Kedaluwarsa",
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= thresholds.critical * 30) {
      return {
        status: "normal",
        level: "critical",
        days: d,
        label: `${d} Hari`,
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= thresholds.warning * 30) {
      return {
        status: "normal",
        level: "warning",
        days: d,
        label: `${d} Hari`,
        color: "warning",
        badgeClass: "badge-warning",
      };
    }
    return {
      status: "normal",
      level: "safe",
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
          expiryStr: String(b.expiry || "").slice(0, 10),
          namaObat: b.obat?.nama || "-",
          satuan: b.obat?.satuan || "-",
          jenis: b.obat?.jenis || "Buffer",
          program: b.obat?.program || "Umum",
          exp: getExpiryInfo(b.expiry),
        })),
    [batches, thresholds],
  );

  // Hitungan kartu statistik berdasarkan seluruh batch aktif di gudang
  const totalBatchProgram = useMemo(
    () => rows.filter((r) => r.jenis === "Program").length,
    [rows],
  );
  const totalBatchBuffer = useMemo(
    () => rows.filter((r) => r.jenis === "Buffer").length,
    [rows],
  );
  const berisikoCount = useMemo(
    () =>
      rows.filter((r) => r.exp.status === "expired" || r.exp.color !== "safe")
        .length,
    [rows],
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
    ).sort();
    return [
      { value: "Program", label: "Program (Semua)" },
      ...programs.map((p) => ({
        value: `Program:${p}`,
        label: `Program: ${p}`,
      })),
      { value: "Buffer", label: "Buffer" },
    ];
  }, [rows]);

  // Sinkronisasi tab status & dropdown kondisi expiry
  const handleStatusChange = (nextStatus) => {
    setFilterStatus(nextStatus);
    if (nextStatus === "expired") {
      setFilterJenisExpiry("expired");
    } else if (nextStatus === "normal" && filterJenisExpiry === "expired") {
      setFilterJenisExpiry("");
    } else if (nextStatus === "" && filterJenisExpiry === "expired") {
      setFilterJenisExpiry("");
    }
  };

  const handleJenisExpiryChange = (val) => {
    setFilterJenisExpiry(val);
    if (val === "expired") {
      setFilterStatus("expired");
    } else if (val === "critical" || val === "warning" || val === "safe") {
      setFilterStatus("normal");
    } else if (val === "" || val === "berisiko") {
      setFilterStatus("");
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchSearch =
        !q ||
        r.namaObat.toLowerCase().includes(q) ||
        (r.noBatch || "").toLowerCase().includes(q) ||
        (r.pabrik || "").toLowerCase().includes(q) ||
        (r.program || "").toLowerCase().includes(q) ||
        (r.sumberAnggaran || "").toLowerCase().includes(q);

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

      let matchJenisExpiry = true;
      if (filterJenisExpiry === "berisiko") {
        matchJenisExpiry = r.exp.level !== "safe";
      } else if (filterJenisExpiry) {
        matchJenisExpiry = r.exp.level === filterJenisExpiry;
      }

      const matchExpiryStart = !expiryMulai || r.expiryStr >= expiryMulai;
      const matchExpiryEnd = !expiryAkhir || r.expiryStr <= expiryAkhir;

      return (
        matchSearch &&
        matchJenis &&
        matchStatus &&
        matchJenisExpiry &&
        matchExpiryStart &&
        matchExpiryEnd
      );
    });
  }, [
    rows,
    search,
    filterJenis,
    filterStatus,
    filterJenisExpiry,
    expiryMulai,
    expiryAkhir,
  ]);

  // Kalkulasi pagination (6 data per halaman di layar, penuh saat print)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = isPrinting
    ? filtered
    : filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const isProgramActive =
    filterJenis === "Program" || filterJenis.startsWith("Program:");
  const isBufferActive = filterJenis === "Buffer";
  const isBerisikoActive = filterJenisExpiry === "berisiko";

  const hasActiveFilter = Boolean(
    search ||
    filterJenis ||
    filterStatus ||
    filterJenisExpiry ||
    expiryMulai ||
    expiryAkhir,
  );

  const resetFilters = () => {
    setSearch("");
    setFilterJenis("");
    setFilterStatus("");
    setFilterJenisExpiry("");
    setExpiryMulai("");
    setExpiryAkhir("");
    setPage(1);
  };

  const handleCetakPDF = () => {
    setIsPrinting(true);
    setTimeout(() => {
      exportPDFViaPrint();
    }, 60);
  };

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
        "Status Batch",
      ],
      filtered.map((r) => [
        r.namaObat,
        r.noBatch,
        r.expiryStr,
        r.exp.days,
        r.exp.label,
        r.stok,
        r.satuan,
        r.jenis,
        r.jenis === "Program" ? r.program : "-",
        r.pabrik || "-",
        r.sumberAnggaran || "-",
        r.hargaSatuan || 0,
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
          <button className="btn" onClick={handleCetakPDF}>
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
        <div
          className="stat-card accent-teal clickable"
          onClick={resetFilters}
          title="Klik untuk menampilkan semua batch aktif"
          style={
            !hasActiveFilter
              ? { outline: "2px solid var(--primary)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Total Batch Aktif</div>
          <div className="value">{fmt(rows.length)}</div>
          <div className="desc">Seluruh batch aktif di gudang</div>
        </div>

        <div
          className="stat-card accent-blue clickable"
          onClick={() =>
            setFilterJenis((prev) => (prev === "Program" ? "" : "Program"))
          }
          title="Klik untuk memfilter batch obat Program"
          style={
            isProgramActive
              ? { outline: "2px solid var(--info)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Batch Obat Program</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {fmt(totalBatchProgram)}
          </div>
          <div className="desc">Klik untuk filter kategori Program</div>
        </div>

        <div
          className="stat-card accent-amber clickable"
          onClick={() =>
            setFilterJenis((prev) => (prev === "Buffer" ? "" : "Buffer"))
          }
          title="Klik untuk memfilter batch obat Buffer"
          style={
            isBufferActive
              ? { outline: "2px solid var(--warning)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Batch Obat Buffer</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {fmt(totalBatchBuffer)}
          </div>
          <div className="desc">Klik untuk filter kategori Buffer</div>
        </div>

        <div
          className="stat-card accent-rose clickable"
          onClick={() =>
            handleJenisExpiryChange(isBerisikoActive ? "" : "berisiko")
          }
          title="Klik untuk memfilter batch mendekati atau melewati expiry"
          style={
            isBerisikoActive
              ? { outline: "2px solid var(--danger)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Mendekati / Kedaluwarsa</div>
          <div
            className="value"
            style={{
              color: berisikoCount > 0 ? "var(--danger)" : "var(--success)",
            }}
          >
            {fmt(berisikoCount)}
          </div>
          <div className="desc">Klik untuk filter batch berisiko</div>
        </div>
      </div>

      <div className="card">
        <div
          className="filter-bar no-print"
          style={{ flexWrap: "wrap", gap: 8 }}
        >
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
                onClick={() => handleStatusChange(st.key)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari nama obat, batch, pabrik, atau program..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 230, flex: "1 1 230px" }}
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

          <select
            value={filterJenisExpiry}
            onChange={(e) => handleJenisExpiryChange(e.target.value)}
          >
            <option value="">Semua Kondisi Expiry</option>
            <option value="critical">
              Kritis (≤ {thresholds.critical} Bulan)
            </option>
            <option value="warning">
              Peringatan ({thresholds.critical + 1}–{thresholds.warning} Bulan)
            </option>
            <option value="safe">Aman (&gt; {thresholds.warning} Bulan)</option>
            <option value="expired">Sudah Kedaluwarsa</option>
          </select>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12.5,
              color: "var(--gray-600)",
            }}
          >
            <span>Expiry:</span>
            <input
              type="date"
              value={expiryMulai}
              onChange={(e) => setExpiryMulai(e.target.value)}
              title="Tanggal Expiry Awal"
            />
            <span>s/d</span>
            <input
              type="date"
              value={expiryAkhir}
              onChange={(e) => setExpiryAkhir(e.target.value)}
              title="Tanggal Expiry Akhir"
            />
          </div>

          {hasActiveFilter && (
            <button type="button" className="btn btn-sm" onClick={resetFilters}>
              Reset
            </button>
          )}

          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} batch</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Obat</th>
                <th>No. Batch</th>
                <th>Expiry</th>
                <th>Sisa Waktu</th>
                <th style={{ textAlign: "right" }}>Stok</th>
                <th>Kategori</th>
                <th>Program Spesifik</th>
                <th>Pabrik &amp; Anggaran</th>
                <th style={{ textAlign: "right" }}>Harga Satuan</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    <div className="empty-state">
                      Tidak ada data batch yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((r) => (
                  <tr key={r.id}>
                    <td className="cell-title">{r.namaObat}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <code>{r.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{r.expiryStr}</td>
                    <td>
                      <span className={`badge ${r.exp.badgeClass}`}>
                        {r.exp.label}
                      </span>
                    </td>
                    <td className="num-col">
                      <strong>{fmt(r.stok)}</strong>{" "}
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
                    <td
                      className="num-col"
                      style={{ fontSize: 12.5, whiteSpace: "nowrap" }}
                    >
                      {rupiah(r.hargaSatuan)}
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

        {/* Kontrol Pagination (6 data per halaman) */}
        {filtered.length > 0 && (
          <div
            className="no-print"
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid var(--gray-200)",
              fontSize: 12.5,
              color: "var(--gray-600)",
            }}
          >
            <span>
              Menampilkan <strong>{startIndex + 1}</strong>–
              <strong>
                {Math.min(startIndex + PAGE_SIZE, filtered.length)}
              </strong>{" "}
              dari <strong>{filtered.length}</strong> batch
            </span>

            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              >
                ← Sebelumnya
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (num) => (
                  <button
                    key={num}
                    type="button"
                    className={`btn btn-sm ${num === safePage ? "btn-primary" : ""}`}
                    onClick={() => setPage(num)}
                    style={{ minWidth: 32 }}
                  >
                    {num}
                  </button>
                ),
              )}

              <button
                type="button"
                className="btn btn-sm"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setPage((prev) => Math.min(totalPages, prev + 1))
                }
              >
                Berikutnya →
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
