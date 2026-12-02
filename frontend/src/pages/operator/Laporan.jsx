import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const getExpiryInfo = (expiryDate) => {
  const d = Math.ceil((new Date(expiryDate) - new Date()) / 86400000);
  if (d < 0) {
    return {
      status: "expired",
      days: d,
      label: `Kedaluwarsa ${Math.abs(d)} hari lalu`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 180) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 240) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "warning",
      badgeClass: "badge-warning",
    };
  }
  return {
    status: "normal",
    days: d,
    label: `${d} hari lagi`,
    color: "safe",
    badgeClass: "badge-success",
  };
};

export default function Laporan() {
  const [jenis, setJenis] = useState("stok");
  const [periodeAwal, setPeriodeAwal] = useState("2026-01-01");
  const [periodeAkhir, setPeriodeAkhir] = useState("2026-12-31");
  const [filterJenisObat, setFilterJenisObat] = useState("");
  const [preview, setPreview] = useState(false);

  const [dbBatches, setDbBatches] = useState([]);
  const [dbTransaksi, setDbTransaksi] = useState([]);
  const [dbPenerimaan, setDbPenerimaan] = useState([]);
  const [dbSBBK, setDbSBBK] = useState([]);
  const [dbPenyesuaian, setDbPenyesuaian] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [batches, transaksi, penerimaan, sbbk, penyesuaian] =
          await Promise.all([
            api.get("/batch"),
            api.get("/transaksi"),
            api.get("/penerimaan"),
            api.get("/sbbk"),
            api.get("/penyesuaian"),
          ]);
        setDbBatches(Array.isArray(batches) ? batches : []);
        setDbTransaksi(Array.isArray(transaksi) ? transaksi : []);
        setDbPenerimaan(Array.isArray(penerimaan) ? penerimaan : []);
        setDbSBBK(Array.isArray(sbbk) ? sbbk : []);
        setDbPenyesuaian(Array.isArray(penyesuaian) ? penyesuaian : []);
      } catch (err) {
        console.error("[Laporan] Gagal fetch data:", err);
        setErrorMsg(err.message || "Gagal memuat data laporan.");
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, []);

  const LAPORAN = [
    {
      id: "stok",
      label: "Laporan Stok per Batch",
      dateField: null,
      useJenisFilter: true,
      build: () =>
        dbBatches.map((b) => {
          const exp = getExpiryInfo(b.expiry);
          return {
            ...b,
            namaObat: b.obat?.nama,
            satuan: b.obat?.satuan,
            jenis: b.obat?.jenis,
            exp,
          };
        }),
      columns: [
        { key: "namaObat", label: "Nama Obat" },
        { key: "noBatch", label: "No. Batch" },
        { key: "expiry", label: "Expiry" },
        {
          key: "exp",
          label: "Status Kedaluwarsa",
          render: (r) => (
            <span className={`badge ${r.exp.badgeClass}`}>{r.exp.label}</span>
          ),
        },
        {
          key: "stok",
          label: "Stok",
          align: "right",
          render: (r) => fmt(r.stok),
        },
        { key: "satuan", label: "Satuan" },
        { key: "jenis", label: "Kategori" },
        {
          key: "hargaSatuan",
          label: "Harga Satuan",
          align: "right",
          render: (r) => rupiah(r.hargaSatuan),
        },
        { key: "pabrik", label: "Pabrik" },
        { key: "sumberAnggaran", label: "Sumber Anggaran" },
      ],
      summary: (rows) => [
        { label: "Jumlah Batch", value: fmt(rows.length) },
        {
          label: "Total Unit Stok",
          value: fmt(rows.reduce((s, r) => s + r.stok, 0)),
        },
        {
          label: "Total Nilai Stok",
          value: rupiah(rows.reduce((s, r) => s + r.stok * r.hargaSatuan, 0)),
        },
        {
          label: "Batch Kedaluwarsa",
          value: fmt(rows.filter((r) => r.exp.status === "expired").length),
        },
      ],
    },
    {
      id: "kartu",
      label: "Kartu Stok (Mutasi Persediaan)",
      dateField: "tanggal",
      useJenisFilter: false,
      build: () =>
        dbTransaksi.map((t) => ({
          ...t,
          namaObat: t.obat?.nama,
          noBatch: t.batch?.noBatch,
        })),
      columns: [
        { key: "tanggal", label: "Tanggal" },
        { key: "jenis", label: "Jenis Transaksi" },
        { key: "referensi", label: "Referensi" },
        { key: "namaObat", label: "Nama Obat" },
        { key: "noBatch", label: "No. Batch" },
        {
          key: "masuk",
          label: "Masuk",
          align: "right",
          render: (r) => (r.masuk > 0 ? `+${fmt(r.masuk)}` : "-"),
        },
        {
          key: "keluar",
          label: "Keluar",
          align: "right",
          render: (r) => (r.keluar > 0 ? `-${fmt(r.keluar)}` : "-"),
        },
        { key: "keterangan", label: "Keterangan" },
      ],
      summary: (rows) => [
        { label: "Jumlah Mutasi", value: fmt(rows.length) },
        {
          label: "Total Masuk",
          value: fmt(rows.reduce((s, r) => s + (r.masuk || 0), 0)),
        },
        {
          label: "Total Keluar",
          value: fmt(rows.reduce((s, r) => s + (r.keluar || 0), 0)),
        },
      ],
    },
    {
      id: "penerimaan",
      label: "Laporan Penerimaan Obat",
      dateField: "tanggal",
      useJenisFilter: false,
      build: () => dbPenerimaan,
      columns: [
        { key: "tanggal", label: "Tanggal" },
        { key: "noSPB", label: "No. SPB" },
        { key: "noSBBK", label: "No. SBBK" },
        { key: "asal", label: "Asal Instansi" },
        { key: "sumberAnggaran", label: "Sumber Anggaran" },
        {
          key: "totalItem",
          label: "Jumlah Item",
          align: "right",
          render: (r) => r.items?.length || 0,
        },
        {
          key: "status",
          label: "Status",
          render: (r) => {
            const labels = {
              selesai: "Selesai",
              discrepancy: "Ketidaksesuaian",
              parsial: "Parsial",
              pending: "Menunggu",
            };
            return labels[r.status] || r.status;
          },
        },
      ],
      summary: (rows) => [
        { label: "Jumlah Dokumen", value: fmt(rows.length) },
        {
          label: "Total Item",
          value: fmt(rows.reduce((s, r) => s + (r.items?.length || 0), 0)),
        },
        {
          label: "Discrepancy / Parsial",
          value: fmt(
            rows.filter(
              (r) => r.status === "discrepancy" || r.status === "parsial",
            ).length,
          ),
        },
      ],
    },
    {
      id: "sbbk",
      label: "Laporan Distribusi SBBK",
      dateField: "tanggal",
      useJenisFilter: false,
      build: () => dbSBBK.filter((s) => s.status === "terbit"),
      columns: [
        { key: "nomor", label: "Nomor SBBK" },
        { key: "tanggal", label: "Tanggal Terbit" },
        { key: "ifk", label: "IFK Tujuan" },
        {
          key: "permintaanNomor",
          label: "Ref. Permintaan",
          render: (r) => r.permintaan?.nomorSurat || "-",
        },
        {
          key: "totalItem",
          label: "Jumlah Item",
          align: "right",
          render: (r) => r.items?.length || 0,
        },
      ],
      summary: (rows) => [
        { label: "Jumlah SBBK Terbit", value: fmt(rows.length) },
        {
          label: "Total Item Didistribusikan",
          value: fmt(rows.reduce((s, r) => s + (r.items?.length || 0), 0)),
        },
      ],
    },
    {
      id: "expiry",
      label: "Laporan Obat Mendekati Kedaluwarsa",
      dateField: null,
      useJenisFilter: true,
      build: () =>
        dbBatches
          .map((b) => {
            const exp = getExpiryInfo(b.expiry);
            return { ...b, namaObat: b.obat?.nama, jenis: b.obat?.jenis, exp };
          })
          .filter((b) => b.exp.color !== "safe" && b.exp.status !== "expired")
          .sort((a, b) => a.exp.days - b.exp.days),
      columns: [
        { key: "namaObat", label: "Nama Obat" },
        { key: "noBatch", label: "No. Batch" },
        { key: "expiry", label: "Expiry" },
        {
          key: "exp",
          label: "Sisa Waktu",
          render: (r) => (
            <span className={`badge ${r.exp.badgeClass}`}>{r.exp.label}</span>
          ),
        },
        {
          key: "stok",
          label: "Stok",
          align: "right",
          render: (r) => fmt(r.stok),
        },
        { key: "satuan", label: "Satuan", render: (r) => r.obat?.satuan },
      ],
      summary: (rows) => [
        { label: "Batch Berisiko", value: fmt(rows.length) },
        {
          label: "Total Stok Berisiko",
          value: fmt(rows.reduce((s, r) => s + r.stok, 0)),
        },
      ],
    },
    {
      id: "variance",
      label: "Laporan Variance Stock Opname",
      dateField: "tanggal",
      useJenisFilter: false,
      build: () =>
        dbPenyesuaian
          .filter((p) => p.tipe === "opname")
          .flatMap((so) =>
            (so.items || []).map((it) => ({
              ...it,
              nomor: so.nomor,
              tanggal: so.tanggal,
              namaObat: it.batch?.obat?.nama || "-",
              noBatch: it.batch?.noBatch || "-",
            })),
          ),
      columns: [
        { key: "nomor", label: "No. Opname" },
        { key: "tanggal", label: "Tanggal" },
        { key: "namaObat", label: "Obat" },
        { key: "noBatch", label: "Batch" },
        {
          key: "stokSistem",
          label: "Stok Sistem",
          align: "right",
          render: (r) => fmt(r.stokSistem),
        },
        {
          key: "stokFisik",
          label: "Stok Fisik",
          align: "right",
          render: (r) => fmt(r.stokFisik),
        },
        {
          key: "selisih",
          label: "Selisih",
          align: "right",
          render: (r) => (r.selisih > 0 ? `+${r.selisih}` : r.selisih),
        },
        { key: "kategoriAlasan", label: "Kategori" },
        { key: "alasan", label: "Alasan" },
      ],
      summary: (rows) => [
        { label: "Item Diperiksa", value: fmt(rows.length) },
        {
          label: "Item Berselisih",
          value: fmt(rows.filter((r) => r.selisih !== 0).length),
        },
        {
          label: "Total Variance",
          value: fmt(rows.reduce((s, r) => s + r.selisih, 0)),
        },
      ],
    },
    {
      id: "penyesuaian",
      label: "Laporan Penyesuaian Stok (Manual)",
      dateField: "tanggal",
      useJenisFilter: false,
      build: () =>
        dbPenyesuaian
          .filter((p) => p.tipe === "manual")
          .flatMap((so) =>
            (so.items || []).map((it) => ({
              ...it,
              nomor: so.nomor,
              tanggal: so.tanggal,
              namaObat: it.batch?.obat?.nama || "-",
              noBatch: it.batch?.noBatch || "-",
            })),
          ),
      columns: [
        { key: "nomor", label: "No. Dokumen" },
        { key: "tanggal", label: "Tanggal" },
        { key: "namaObat", label: "Obat" },
        { key: "noBatch", label: "Batch" },
        {
          key: "selisih",
          label: "Jumlah",
          align: "right",
          render: (r) => (r.selisih > 0 ? `+${r.selisih}` : r.selisih),
        },
        { key: "kategoriAlasan", label: "Kategori" },
        { key: "alasan", label: "Alasan" },
      ],
      summary: (rows) => [
        { label: "Jumlah Penyesuaian", value: fmt(rows.length) },
        {
          label: "Penambahan",
          value: fmt(rows.filter((r) => r.selisih > 0).length),
        },
        {
          label: "Pengurangan",
          value: fmt(rows.filter((r) => r.selisih < 0).length),
        },
      ],
    },
  ];

  const config = LAPORAN.find((l) => l.id === jenis);
  const allRows = useMemo(
    () => config.build(),
    [config, dbBatches, dbTransaksi, dbPenerimaan, dbSBBK, dbPenyesuaian],
  );

  const rows = useMemo(() => {
    return allRows.filter((r) => {
      if (
        config.useJenisFilter &&
        filterJenisObat &&
        r.jenis !== filterJenisObat
      )
        return false;
      if (config.dateField && r[config.dateField]) {
        const tgl = String(r[config.dateField]).slice(0, 10);
        if (periodeAwal && tgl < periodeAwal) return false;
        if (periodeAkhir && tgl > periodeAkhir) return false;
      }
      return true;
    });
  }, [allRows, config, filterJenisObat, periodeAwal, periodeAkhir]);

  const summary = config.summary(rows);

  const handleEksporCSV = () => {
    const headers = config.columns.map((c) => c.label);
    const data = rows.map((r) =>
      config.columns.map((c) => {
        const raw = c.render ? c.render(r) : r[c.key];
        return typeof raw === "object" ? (r[c.key] ?? "") : raw;
      }),
    );
    exportCSV(
      `${config.id}_${periodeAwal}_sd_${periodeAkhir}.csv`,
      headers,
      data,
    );
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data modul pelaporan...</div>
      </div>
    );
  }

  return (
    <>
      <div className="report-print-header">
        <div>
          <strong style={{ fontSize: 15 }}>
            DINAS KESEHATAN PROVINSI SULAWESI UTARA — INSTALASI FARMASI
          </strong>
          <div style={{ fontSize: 12, color: "#475569" }}>
            {config.label}{" "}
            {config.dateField
              ? `· Periode ${periodeAwal} s.d. ${periodeAkhir}`
              : "· Kondisi Terkini"}
          </div>
        </div>
      </div>

      <div className="page-header no-print">
        <div>
          <h2>Pusat Pelaporan &amp; Ekspor Data</h2>
          <p>
            Pilih jenis laporan inventori, atur rentang tanggal, lalu tampilkan
            pratinjau atau unduh berkas.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card no-print">
        <div className="card-header">
          <div>
            <h3>Konfigurasi Parameter Laporan</h3>
            <p>Tentukan jenis laporan dan kriteria penyaringan data</p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group full">
            <label>Jenis Laporan *</label>
            <select
              value={jenis}
              onChange={(e) => {
                setJenis(e.target.value);
                setPreview(false);
              }}
            >
              {LAPORAN.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          {config.dateField && (
            <>
              <div className="form-group">
                <label>Periode Awal</label>
                <input
                  type="date"
                  value={periodeAwal}
                  onChange={(e) => setPeriodeAwal(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Periode Akhir</label>
                <input
                  type="date"
                  value={periodeAkhir}
                  onChange={(e) => setPeriodeAkhir(e.target.value)}
                />
              </div>
            </>
          )}

          {config.useJenisFilter && (
            <div className="form-group">
              <label>Kategori Obat</label>
              <select
                value={filterJenisObat}
                onChange={(e) => setFilterJenisObat(e.target.value)}
              >
                <option value="">Semua Kategori</option>
                <option value="Program">Program</option>
                <option value="Buffer">Buffer</option>
              </select>
            </div>
          )}
        </div>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <button className="btn btn-primary" onClick={() => setPreview(true)}>
            Tampilkan Pratinjau
          </button>
          <button
            className="btn"
            onClick={handleEksporCSV}
            disabled={rows.length === 0}
          >
            Ekspor Excel (CSV)
          </button>
          <button
            className="btn"
            onClick={exportPDFViaPrint}
            disabled={rows.length === 0}
          >
            Cetak / Ekspor PDF
          </button>

          {!config.dateField && (
            <span
              style={{
                fontSize: 12,
                color: "var(--gray-500)",
                marginLeft: "auto",
              }}
            >
              * Laporan ini menampilkan posisi persediaan terkini.
            </span>
          )}
        </div>
      </div>

      {preview && (
        <>
          <div className="info-banner info no-print">
            <strong>Pratinjau Laporan Aktif:</strong> Menampilkan {rows.length}{" "}
            baris data terkini dari basis data PostgreSQL.
          </div>

          <div className="stat-grid">
            {summary.map((s, i) => (
              <div
                key={i}
                className={`stat-card ${i === 0 ? "accent-teal" : "accent-slate"}`}
              >
                <div className="label">{s.label}</div>
                <div className="value" style={{ fontSize: 22 }}>
                  {s.value}
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3>{config.label}</h3>
                <p>
                  {config.dateField
                    ? `Periode: ${periodeAwal} s.d. ${periodeAkhir}`
                    : "Snapshot Persediaan Gudang"}
                </p>
              </div>
              <span className="badge badge-gray">{rows.length} baris data</span>
            </div>

            {rows.length === 0 ? (
              <div className="empty-state">
                Tidak ada data yang sesuai dengan filter laporan.
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>No</th>
                      {config.columns.map((c) => (
                        <th
                          key={c.key}
                          style={
                            c.align === "right" ? { textAlign: "right" } : {}
                          }
                        >
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td>{i + 1}</td>
                        {config.columns.map((c) => (
                          <td
                            key={c.key}
                            style={
                              c.align === "right"
                                ? { textAlign: "right", whiteSpace: "nowrap" }
                                : {}
                            }
                          >
                            {c.render ? c.render(r) : (r[c.key] ?? "-")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
