import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export"; // Pastikan util ini sudah ada

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;
const currentYear = new Date().getFullYear();

// --- Helper Periode ---
const basePeriode = [
  {
    key: "tahunan",
    label: `Tahunan ${currentYear}`,
    start: `${currentYear}-01-01`,
    end: `${currentYear}-12-31`,
  },
  {
    key: "semester1",
    label: `Semester I ${currentYear}`,
    start: `${currentYear}-01-01`,
    end: `${currentYear}-06-30`,
  },
  {
    key: "semester2",
    label: `Semester II ${currentYear}`,
    start: `${currentYear}-07-01`,
    end: `${currentYear}-12-31`,
  },
  {
    key: "tw1",
    label: "Triwulan I",
    start: `${currentYear}-01-01`,
    end: `${currentYear}-03-31`,
  },
  {
    key: "tw2",
    label: "Triwulan II",
    start: `${currentYear}-04-01`,
    end: `${currentYear}-06-30`,
  },
  {
    key: "tw3",
    label: "Triwulan III",
    start: `${currentYear}-07-01`,
    end: `${currentYear}-09-30`,
  },
  {
    key: "tw4",
    label: "Triwulan IV",
    start: `${currentYear}-10-01`,
    end: `${currentYear}-12-31`,
  },
];
const bulanPeriode = Array.from({ length: 12 }, (_, i) => {
  const m = i + 1;
  const mm = String(m).padStart(2, "0");
  const lastDay = new Date(currentYear, m, 0).getDate();
  return {
    key: `bulan-${m}`,
    label: new Date(currentYear, i, 1).toLocaleDateString("id-ID", {
      month: "long",
    }),
    start: `${currentYear}-${mm}-01`,
    end: `${currentYear}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
});
const periodeTemplates = [
  ...basePeriode,
  ...bulanPeriode,
  { key: "custom", label: "Custom", start: "", end: "" },
];

const isInPeriod = (tanggal, start, end) => {
  const tgl = String(tanggal).slice(0, 10);
  if (start && tgl < start) return false;
  if (end && tgl > end) return false;
  return true;
};
const isBefore = (tanggal, dateStr) => {
  if (!dateStr) return false;
  return String(tanggal).slice(0, 10) < dateStr;
};

const getExpiryInfo = (expiryDate) => {
  const d = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
  if (d < 0)
    return { status: "expired", label: "Kedaluwarsa", cls: "badge-danger" };
  if (d <= 180)
    return { status: "normal", label: `${d} hari`, cls: "badge-expiry-danger" };
  if (d <= 240)
    return {
      status: "normal",
      label: `${d} hari`,
      cls: "badge-expiry-warning",
    };
  return { status: "normal", label: `${d} hari`, cls: "badge-expiry-safe" };
};

export default function KartuStok() {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const initialBatchId = params.get("batch") || "";
  const [batchId, setBatchId] = useState(initialBatchId);

  const [batches, setBatches] = useState([]);
  const [transaksi, setTransaksi] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State Filter
  const [filterJenis, setFilterJenis] = useState("");
  const [filterObat, setFilterObat] = useState("");
  const [periodeKey, setPeriodeKey] = useState("tahunan");
  const [customStart, setCustomStart] = useState(`${currentYear}-01-01`);
  const [customEnd, setCustomEnd] = useState(`${currentYear}-12-31`);
  const [filterJenisTransaksi, setFilterJenisTransaksi] = useState("");

  // Fetch Batches
  useEffect(() => {
    const fetchBatches = async () => {
      try {
        const res = await api.get("/batch");
        setBatches(res);
      } catch (err) {
        setErrorMsg("Gagal memuat daftar batch.");
      }
    };
    fetchBatches();
  }, []);

  // Opsi Obat unik dari batches
  const obatOptions = useMemo(() => {
    const unique = [];
    const map = new Map();
    batches.forEach((b) => {
      if (b.obat && !map.has(b.obat.id)) {
        map.set(b.obat.id, true);
        unique.push(b.obat);
      }
    });
    return unique.filter((o) => !filterJenis || o.jenis === filterJenis);
  }, [batches, filterJenis]);

  // Fetch Transaksi berdasarkan Obat terpilih (atau semua jika belum pilih)
  useEffect(() => {
    const fetchTransaksi = async () => {
      setLoading(true);
      try {
        // Fetch semua transaksi (bisa difilter batchId di backend jika ada)
        // Untuk efisiensi, kita filter di frontend karena datanya tidak terlalu besar
        const res = await api.get("/transaksi");
        setTransaksi(res);
      } catch (err) {
        console.error("[KartuStok] Gagal fetch transaksi:", err);
        setErrorMsg("Gagal memuat riwayat transaksi.");
      } finally {
        setLoading(false);
      }
    };
    fetchTransaksi();
  }, []);

  const periode = useMemo(() => {
    if (periodeKey === "custom")
      return {
        start: customStart,
        end: customEnd,
        label: `${customStart} s.d. ${customEnd}`,
      };
    const tpl = periodeTemplates.find((p) => p.key === periodeKey);
    return tpl
      ? { start: tpl.start, end: tpl.end, label: tpl.label }
      : { start: "", end: "", label: "-" };
  }, [periodeKey, customStart, customEnd]);

  // Filter Batches berdasarkan Obat terpilih
  const selectedBatches = useMemo(() => {
    return batches.filter(
      (b) => !filterObat || b.obatId === Number(filterObat),
    );
  }, [batches, filterObat]);

  // Jika batchId dari URL dipilih, pastikan masuk dalam scope
  const batchesInScope = useMemo(() => {
    if (!batchId) return selectedBatches;
    return selectedBatches.filter((b) => b.id === Number(batchId));
  }, [selectedBatches, batchId]);

  // =========================================================
  // LOGIKA PERHITUNGAN SALDO (Berdasarkan Data Backend)
  // =========================================================

  // 1. Summary per Batch
  const batchSummary = useMemo(() => {
    return batchesInScope.map((b) => {
      // Ambil semua transaksi untuk batch ini
      const allTrans = transaksi.filter((t) => t.batchId === b.id);

      // Hitung total masuk/keluar seluruh waktu
      const totalMasukAll = allTrans.reduce((s, t) => s + (t.masuk || 0), 0);
      const totalKeluarAll = allTrans.reduce((s, t) => s + (t.keluar || 0), 0);

      // Saldo Awal (Tahun 0) = Stok Saat Ini - Total Masuk + Total Keluar
      const stokAwalAbsolut = b.stok - totalMasukAll + totalKeluarAll;

      // Transaksi Sebelum Periode
      const sebelum = allTrans.filter((t) =>
        isBefore(t.tanggal, periode.start),
      );
      const masukSebelum = sebelum.reduce((s, t) => s + (t.masuk || 0), 0);
      const keluarSebelum = sebelum.reduce((s, t) => s + (t.keluar || 0), 0);

      const saldoAwal = stokAwalAbsolut + masukSebelum - keluarSebelum;

      // Transaksi Dalam Periode
      const dalam = allTrans.filter((t) =>
        isInPeriod(t.tanggal, periode.start, periode.end),
      );
      const totalMasuk = dalam.reduce((s, t) => s + (t.masuk || 0), 0);
      const totalKeluar = dalam.reduce((s, t) => s + (t.keluar || 0), 0);

      const saldoAkhir = saldoAwal + totalMasuk - totalKeluar;

      return { batch: b, saldoAwal, totalMasuk, totalKeluar, saldoAkhir };
    });
  }, [batchesInScope, transaksi, periode]);

  const rekapTotal = useMemo(() => {
    return batchSummary.reduce(
      (acc, r) => ({
        saldoAwal: acc.saldoAwal + r.saldoAwal,
        totalMasuk: acc.totalMasuk + r.totalMasuk,
        totalKeluar: acc.totalKeluar + r.totalKeluar,
        saldoAkhir: acc.saldoAkhir + r.saldoAkhir,
      }),
      { saldoAwal: 0, totalMasuk: 0, totalKeluar: 0, saldoAkhir: 0 },
    );
  }, [batchSummary]);

  // 2. Riwayat Transaksi dengan Saldo Berjalan
  const transactionsWithSaldo = useMemo(() => {
    if (batchesInScope.length === 0) return [];

    // Ambil semua transaksi untuk batch dalam scope
    const batchIds = batchesInScope.map((b) => b.id);
    const allInPeriod = transaksi
      .filter((t) => batchIds.includes(t.batchId))
      .filter((t) => isInPeriod(t.tanggal, periode.start, periode.end))
      .sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));

    // Map Saldo Awal per batch
    const saldoAwalMap = {};
    batchSummary.forEach((r) => {
      saldoAwalMap[r.batch.id] = r.saldoAwal;
    });

    const byBatch = {};
    allInPeriod.forEach((t) => {
      if (!byBatch[t.batchId]) byBatch[t.batchId] = [];
      byBatch[t.batchId].push(t);
    });

    const computed = [];
    Object.keys(byBatch).forEach((bId) => {
      let running = saldoAwalMap[bId] || 0;
      byBatch[bId].forEach((t) => {
        running = running + (t.masuk || 0) - (t.keluar || 0);
        computed.push({ ...t, saldoBatch: running });
      });
    });

    const filtered = computed.filter((t) => {
      if (filterJenisTransaksi && t.jenis !== filterJenisTransaksi)
        return false;
      return true;
    });

    return filtered.sort((a, b) => new Date(a.tanggal) - new Date(b.tanggal));
  }, [batchesInScope, transaksi, periode, filterJenisTransaksi, batchSummary]);

  // =========================================================

  const handleExportCSV = () => {
    const headers = [
      "Tanggal",
      "Jenis",
      "Referensi",
      "Obat",
      "Batch",
      "Masuk",
      "Keluar",
      "Saldo Batch",
      "Keterangan",
    ];
    const rows = transactionsWithSaldo.map((t) => [
      t.tanggal,
      t.jenis,
      t.referensi,
      t.obat?.nama,
      t.batch?.noBatch,
      t.masuk || 0,
      t.keluar || 0,
      t.saldoBatch,
      t.keterangan,
    ]);
    exportCSV(
      `KartuStok_${periode.start}_sd_${periode.end}.csv`,
      headers,
      rows,
    );
  };

  if (loading && batches.length === 0)
    return (
      <div className="card">
        <div className="empty-state">Memuat data...</div>
      </div>
    );

  return (
    <>
      <div className="page-header no-print">
        <div>
          <h2>Kartu Stok</h2>
          <p>
            Kartu stok per obat sesuai format Dinas Kesehatan.{" "}
            <strong>Ringkasan per Batch</strong> menunjukkan total akhir,{" "}
            <strong>Riwayat Transaksi</strong> menunjukkan detail per kejadian.
          </p>
        </div>
        <button className="btn" onClick={() => navigate("/operator/stok")}>
          Kembali ke Stok
        </button>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card no-print">
        <div className="section-title">Filter Data</div>
        <div className="form-grid">
          <div className="form-group">
            <label>Jenis Obat</label>
            <select
              value={filterJenis}
              onChange={(e) => {
                setFilterJenis(e.target.value);
                setFilterObat("");
                setBatchId("");
              }}
            >
              <option value="">Semua Jenis</option>
              <option value="Program">Program</option>
              <option value="Buffer">Buffer</option>
            </select>
          </div>
          <div className="form-group">
            <label>Obat</label>
            <select
              value={filterObat}
              onChange={(e) => {
                setFilterObat(e.target.value);
                setBatchId("");
              }}
            >
              <option value="">Semua Obat</option>
              {obatOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nama}
                </option>
              ))}
            </select>
          </div>
          {selectedBatches.length > 1 && (
            <div className="form-group">
              <label>Batch (Spesifik)</label>
              <select
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
              >
                <option value="">Semua Batch ({selectedBatches.length})</option>
                {selectedBatches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.noBatch} — exp {b.expiry}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div style={{ marginTop: 16 }}>
          <label
            style={{ fontSize: 12, fontWeight: 600, color: "var(--gray-600)" }}
          >
            Periode Laporan
          </label>
          <div
            style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}
          >
            {periodeTemplates.map((p) => (
              <button
                key={p.key}
                className={`btn btn-sm ${periodeKey === p.key ? "btn-primary" : ""}`}
                onClick={() => setPeriodeKey(p.key)}
              >
                {p.label}
              </button>
            ))}
          </div>
          {periodeKey === "custom" && (
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div className="form-group">
                <label>Awal</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Akhir</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {(filterObat || batchId) && (
        <div className="card">
          <div className="section-title">
            Ringkasan per Batch — {periode.label}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Batch</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Saldo Awal Periode</th>
                  <th style={{ textAlign: "right" }}>Total Masuk</th>
                  <th style={{ textAlign: "right" }}>Total Keluar</th>
                  <th style={{ textAlign: "right" }}>Saldo Akhir Periode</th>
                </tr>
              </thead>
              <tbody>
                {batchSummary.map((r) => {
                  const exp = getExpiryInfo(r.batch.expiry);
                  return (
                    <tr key={r.batch.id}>
                      <td>
                        <code>{r.batch.noBatch}</code>
                      </td>
                      <td>{r.batch.expiry}</td>
                      <td>
                        <span className={`badge ${exp.cls}`}>{exp.label}</span>
                      </td>
                      <td style={{ textAlign: "right" }}>{fmt(r.saldoAwal)}</td>
                      <td
                        style={{ textAlign: "right", color: "var(--success)" }}
                      >
                        {r.totalMasuk > 0 ? `+${fmt(r.totalMasuk)}` : "-"}
                      </td>
                      <td
                        style={{ textAlign: "right", color: "var(--danger)" }}
                      >
                        {r.totalKeluar > 0 ? `-${fmt(r.totalKeluar)}` : "-"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <strong>{fmt(r.saldoAkhir)}</strong>
                      </td>
                    </tr>
                  );
                })}
                {batchSummary.length > 1 && (
                  <tr
                    style={{
                      background: "var(--gray-100)",
                      fontWeight: "bold",
                    }}
                  >
                    <td colSpan={3}>REKAP TOTAL</td>
                    <td style={{ textAlign: "right" }}>
                      {fmt(rekapTotal.saldoAwal)}
                    </td>
                    <td style={{ textAlign: "right", color: "var(--success)" }}>
                      {rekapTotal.totalMasuk > 0
                        ? `+${fmt(rekapTotal.totalMasuk)}`
                        : "-"}
                    </td>
                    <td style={{ textAlign: "right", color: "var(--danger)" }}>
                      {rekapTotal.totalKeluar > 0
                        ? `-${fmt(rekapTotal.totalKeluar)}`
                        : "-"}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {fmt(rekapTotal.saldoAkhir)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(filterObat || batchId) && (
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <div className="section-title" style={{ marginBottom: 0 }}>
              Riwayat Transaksi — {periode.label}
            </div>
            <div style={{ display: "flex", gap: 6 }} className="no-print">
              <select
                value={filterJenisTransaksi}
                onChange={(e) => setFilterJenisTransaksi(e.target.value)}
                style={{
                  fontSize: 12,
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid var(--gray-300)",
                }}
              >
                <option value="">Semua Jenis Transaksi</option>
                <option value="Penerimaan">Penerimaan</option>
                <option value="SBBK">SBBK</option>
                <option value="Adjustment">Adjustment</option>
              </select>
              <button
                className="btn btn-sm"
                onClick={handleExportCSV}
                disabled={transactionsWithSaldo.length === 0}
              >
                Ekspor CSV
              </button>
              <button
                className="btn btn-sm"
                onClick={exportPDFViaPrint}
                disabled={transactionsWithSaldo.length === 0}
              >
                Cetak PDF
              </button>
            </div>
          </div>

          {transactionsWithSaldo.length === 0 ? (
            <div className="empty-state">
              Tidak ada transaksi pada periode ini.
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Jenis</th>
                    <th>Referensi</th>
                    <th>Obat</th>
                    <th>Batch</th>
                    <th style={{ textAlign: "right" }}>Masuk</th>
                    <th style={{ textAlign: "right" }}>Keluar</th>
                    <th style={{ textAlign: "right" }}>Saldo</th>
                    <th>Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {transactionsWithSaldo.map((t) => (
                    <tr key={t.id}>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                        {t.tanggal}
                      </td>
                      <td>
                        <span
                          className={`badge ${t.jenis === "Penerimaan" ? "badge-success" : t.jenis === "SBBK" ? "badge-info" : "badge-warning"}`}
                        >
                          {t.jenis}
                        </span>
                      </td>
                      <td>
                        <code>{t.referensi}</code>
                      </td>
                      <td style={{ fontSize: 12 }}>{t.obat?.nama}</td>
                      <td>
                        <code style={{ fontSize: 11 }}>{t.batch?.noBatch}</code>
                      </td>
                      <td
                        style={{ textAlign: "right", color: "var(--success)" }}
                      >
                        {t.masuk > 0 ? `+${fmt(t.masuk)}` : "-"}
                      </td>
                      <td
                        style={{ textAlign: "right", color: "var(--danger)" }}
                      >
                        {t.keluar > 0 ? `-${fmt(t.keluar)}` : "-"}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <strong>{fmt(t.saldoBatch)}</strong>
                      </td>
                      <td style={{ fontSize: 12 }}>{t.keterangan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {!filterObat && !batchId && (
        <div className="card">
          <div className="empty-state">
            Pilih Obat (atau Batch spesifik) untuk menampilkan Kartu Stok.
          </div>
        </div>
      )}
    </>
  );
}
