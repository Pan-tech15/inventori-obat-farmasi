import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export";

const PAGE_SIZE = 6;
const PREVIEW_ITEM_LIMIT = 3;
const currentYear = new Date().getFullYear();

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const rupiah = (n) => `Rp ${Number(n || 0).toLocaleString("id-ID")}`;

const buildExpiryHelper = (warningMonths = 8, criticalMonths = 6) => {
  const warningDays = warningMonths * 30;
  const criticalDays = criticalMonths * 30;

  return (expiryDate) => {
    const dateOnly = String(expiryDate || "").slice(0, 10);
    const expDate = new Date(`${dateOnly}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const d = Math.ceil((expDate - today) / 86400000);
    if (d < 0) {
      return {
        status: "expired",
        level: "expired",
        days: d,
        label: `Kedaluwarsa ${Math.abs(d)} hari lalu`,
        badgeClass: "badge-danger",
      };
    }
    if (d <= criticalDays) {
      return {
        status: "normal",
        level: "critical",
        days: d,
        label: `${d} hari lagi`,
        badgeClass: "badge-danger",
      };
    }
    if (d <= warningDays) {
      return {
        status: "normal",
        level: "warning",
        days: d,
        label: `${d} hari lagi`,
        badgeClass: "badge-warning",
      };
    }
    return {
      status: "normal",
      level: "safe",
      days: d,
      label: `${d} hari lagi`,
      badgeClass: "badge-success",
    };
  };
};

const formatKategoriObat = (obat) => {
  if (!obat) return "-";
  if (obat.jenis === "Program") {
    return obat.program && obat.program !== "Umum"
      ? `Program: ${obat.program}`
      : "Program";
  }
  return "Buffer";
};

const matchKategoriFilter = (obat, filterValue) => {
  if (!filterValue) return true;
  const jenis = obat?.jenis || "Buffer";
  const program = obat?.program || "Umum";
  if (filterValue === "Buffer") return jenis === "Buffer";
  if (filterValue === "Program") return jenis === "Program";
  if (filterValue.startsWith("Program:")) {
    return (
      jenis === "Program" && program === filterValue.slice("Program:".length)
    );
  }
  return true;
};

const renderKategoriBadge = (obat, label) => {
  if (!obat) {
    return <span style={{ color: "var(--gray-400)" }}>-</span>;
  }
  return (
    <span
      className={`badge ${obat.jenis === "Program" ? "badge-info" : "badge-warning"}`}
    >
      {label}
    </span>
  );
};

const renderSelisihCell = (val) => {
  const num = Number(val || 0);
  if (num > 0) {
    return <strong style={{ color: "var(--success)" }}>+{fmt(num)}</strong>;
  }
  if (num < 0) {
    return <strong style={{ color: "var(--danger)" }}>{fmt(num)}</strong>;
  }
  return <span style={{ color: "var(--gray-500)" }}>0</span>;
};

const renderDaftarObatVertikal = ({
  items,
  isExpanded,
  onToggleExpand,
  isPrinting,
  filterJenisObat,
  searchQuery,
}) => {
  if (!items || items.length === 0) {
    return <span style={{ color: "var(--gray-400)" }}>-</span>;
  }

  const q = searchQuery.trim().toLowerCase();
  const isFiltering = Boolean(q || filterJenisObat);

  const isMatch = (it) => {
    const matchJenis =
      !filterJenisObat || matchKategoriFilter(it.obat, filterJenisObat);
    const matchText =
      !q ||
      (it.nama || "").toLowerCase().includes(q) ||
      (it.noBatch || "").toLowerCase().includes(q) ||
      (it.obat?.program || "").toLowerCase().includes(q);
    return matchJenis && matchText;
  };

  const hasBuffer = items.some(
    (it) => (it.obat?.jenis || "Buffer") === "Buffer",
  );
  const programList = Array.from(
    new Set(
      items
        .filter((it) => it.obat?.jenis === "Program")
        .map((it) => it.obat?.program || "Program"),
    ),
  );

  const sortedItems = isFiltering
    ? [...items].sort((a, b) => Number(isMatch(b)) - Number(isMatch(a)))
    : items;

  const showAll = isPrinting || isExpanded;
  const visibleItems = showAll
    ? sortedItems
    : sortedItems.slice(0, PREVIEW_ITEM_LIMIT);
  const hiddenCount = sortedItems.length - visibleItems.length;

  return (
    <div style={{ minWidth: 250, maxWidth: 360 }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 4,
          marginBottom: 5,
        }}
      >
        {hasBuffer && (
          <span
            className="badge badge-warning"
            style={{ fontSize: 10, padding: "1px 6px" }}
          >
            Buffer
          </span>
        )}
        {programList.map((prog) => (
          <span
            key={prog}
            className="badge badge-info"
            style={{ fontSize: 10, padding: "1px 6px" }}
          >
            {prog === "Umum" ? "Program" : `Program: ${prog}`}
          </span>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        {visibleItems.map((it, idx) => {
          const highlighted = isFiltering && isMatch(it);
          return (
            <div
              key={it.key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 12,
                padding: highlighted ? "3px 6px" : "3px 0",
                borderRadius: highlighted ? 4 : 0,
                background: highlighted
                  ? "var(--primary-light)"
                  : "transparent",
                borderBottom:
                  idx < visibleItems.length - 1
                    ? "1px dashed var(--gray-200)"
                    : "none",
              }}
            >
              <div style={{ fontSize: 12.5, lineHeight: 1.4 }}>
                <span
                  style={{
                    fontWeight: highlighted ? 600 : 500,
                    color: highlighted
                      ? "var(--primary-dark)"
                      : "var(--gray-800)",
                  }}
                >
                  {it.nama}
                </span>{" "}
                {it.noBatch && it.noBatch !== "-" && (
                  <code style={{ fontSize: 11 }}>{it.noBatch}</code>
                )}
              </div>

              <div
                style={{
                  whiteSpace: "nowrap",
                  fontSize: 12.5,
                  color: it.isDiscrepancy
                    ? "var(--warning)"
                    : "var(--gray-700)",
                }}
              >
                <strong>{it.qtyDisplay}</strong>{" "}
                <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                  {it.satuan}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {!isPrinting && sortedItems.length > PREVIEW_ITEM_LIMIT && (
        <div className="no-print" style={{ marginTop: 4 }}>
          <button
            type="button"
            onClick={onToggleExpand}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              fontSize: 11.5,
              fontWeight: 600,
              color: isExpanded ? "var(--gray-500)" : "var(--primary)",
              cursor: "pointer",
            }}
          >
            {isExpanded
              ? "▲ Ringkas daftar obat"
              : `▼ +${hiddenCount} obat lainnya`}
          </button>
        </div>
      )}
    </div>
  );
};

export default function LaporanEkspor() {
  const [jenis, setJenis] = useState("stok");
  const [periodeAwal, setPeriodeAwal] = useState(`${currentYear}-01-01`);
  const [periodeAkhir, setPeriodeAkhir] = useState(`${currentYear}-12-31`);
  const [expiryAwal, setExpiryAwal] = useState("");
  const [expiryAkhir, setExpiryAkhir] = useState("");
  const [filterJenisObat, setFilterJenisObat] = useState("");
  const [filterSubStatus, setFilterSubStatus] = useState("");
  const [previewSearch, setPreviewSearch] = useState("");
  const [preview, setPreview] = useState(false);

  const [page, setPage] = useState(1);
  const [expandedItems, setExpandedItems] = useState({});
  const [isPrinting, setIsPrinting] = useState(false);

  const [thresholds, setThresholds] = useState({ warning: 8, critical: 6 });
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
        const [batches, transaksi, penerimaan, sbbk, penyesuaian, konfig] =
          await Promise.all([
            api.get("/batch"),
            api.get("/transaksi"),
            api.get("/penerimaan"),
            api.get("/sbbk"),
            api.get("/penyesuaian"),
            api.get("/referensi/konfigurasi").catch(() => []),
          ]);

        setDbBatches(Array.isArray(batches) ? batches : []);
        setDbTransaksi(Array.isArray(transaksi) ? transaksi : []);
        setDbPenerimaan(Array.isArray(penerimaan) ? penerimaan : []);
        setDbSBBK(Array.isArray(sbbk) ? sbbk : []);
        setDbPenyesuaian(Array.isArray(penyesuaian) ? penyesuaian : []);

        let warning = 8;
        let critical = 6;
        (konfig || []).forEach((k) => {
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
        console.error("[LaporanEkspor] Gagal memuat data:", err);
        setErrorMsg(err.message || "Gagal memuat data laporan.");
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, []);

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

  useEffect(() => {
    setPage(1);
  }, [
    jenis,
    periodeAwal,
    periodeAkhir,
    expiryAwal,
    expiryAkhir,
    filterJenisObat,
    filterSubStatus,
    previewSearch,
  ]);

  const toggleExpandItem = (rowKey) => {
    setExpandedItems((prev) => ({ ...prev, [rowKey]: !prev[rowKey] }));
  };

  const handleCetakPDF = () => {
    setIsPrinting(true);
    setTimeout(() => {
      exportPDFViaPrint();
    }, 60);
  };

  const getExpiryInfo = useMemo(
    () => buildExpiryHelper(thresholds.warning, thresholds.critical),
    [thresholds],
  );

  const batchById = useMemo(() => {
    const map = new Map();
    dbBatches.forEach((b) => map.set(Number(b.id), b));
    return map;
  }, [dbBatches]);

  const programOptions = useMemo(() => {
    const setProg = new Set();
    dbBatches.forEach((b) => {
      if (
        b.obat?.jenis === "Program" &&
        b.obat?.program &&
        b.obat.program !== "Umum"
      ) {
        setProg.add(b.obat.program);
      }
    });
    return Array.from(setProg).sort();
  }, [dbBatches]);

  const terapkanPintasanPeriode = (tipe) => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const mm = String(m).padStart(2, "0");
    const lastDay = String(new Date(y, m, 0).getDate()).padStart(2, "0");

    if (tipe === "bulan") {
      setPeriodeAwal(`${y}-${mm}-01`);
      setPeriodeAkhir(`${y}-${mm}-${lastDay}`);
    } else if (tipe === "triwulan") {
      const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
      const qEndMonth = qStartMonth + 2;
      const qLastDay = String(new Date(y, qEndMonth, 0).getDate()).padStart(
        2,
        "0",
      );
      setPeriodeAwal(`${y}-${String(qStartMonth).padStart(2, "0")}-01`);
      setPeriodeAkhir(
        `${y}-${String(qEndMonth).padStart(2, "0")}-${qLastDay}`,
      );
    } else {
      setPeriodeAwal(`${y}-01-01`);
      setPeriodeAkhir(`${y}-12-31`);
    }
  };

  const LAPORAN = useMemo(
    () => [
      {
        id: "stok",
        label: "Laporan Stok per Batch",
        dateType: "none",
        subFilterLabel: "Status Batch",
        subFilterOptions: [
          { value: "normal", label: "Normal" },
          { value: "expired", label: "Kedaluwarsa" },
        ],
        build: () =>
          dbBatches
            .filter((b) => b.status !== "dimusnahkan")
            .map((b) => {
              const exp = getExpiryInfo(b.expiry);
              return {
                ...b,
                kodeObat: b.obat?.kode || "-",
                namaObat: b.obat?.nama || "-",
                satuan: b.obat?.satuan || "-",
                kategoriLabel: formatKategoriObat(b.obat),
                expiryStr: String(b.expiry || "").slice(0, 10),
                exp,
              };
            })
            .sort((a, b) => a.expiryStr.localeCompare(b.expiryStr)),
        filterRow: (r) => {
          if (!matchKategoriFilter(r.obat, filterJenisObat)) return false;
          if (filterSubStatus && r.status !== filterSubStatus) return false;
          return true;
        },
        columns: [
          {
            key: "kodeObat",
            label: "Kode",
            nowrap: true,
            render: (r) => <code>{r.kodeObat}</code>,
            csvValue: (r) => r.kodeObat,
          },
          {
            key: "namaObat",
            label: "Nama Obat",
            render: (r) => <div className="cell-title">{r.namaObat}</div>,
            csvValue: (r) => r.namaObat,
          },
          {
            key: "kategoriLabel",
            label: "Kategori",
            render: (r) => renderKategoriBadge(r.obat, r.kategoriLabel),
            csvValue: (r) => r.kategoriLabel,
          },
          {
            key: "noBatch",
            label: "No. Batch",
            nowrap: true,
            render: (r) => <code>{r.noBatch}</code>,
            csvValue: (r) => r.noBatch,
          },
          { key: "expiryStr", label: "Tanggal Expiry", nowrap: true },
          {
            key: "exp",
            label: "Status Kedaluwarsa",
            render: (r) => (
              <span className={`badge ${r.exp.badgeClass}`}>{r.exp.label}</span>
            ),
            csvValue: (r) => r.exp.label,
          },
          {
            key: "stok",
            label: "Stok Tersedia",
            align: "right",
            render: (r) => (
              <>
                <strong>{fmt(r.stok)}</strong>{" "}
                <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                  {r.satuan}
                </span>
              </>
            ),
            csvValue: (r) => Number(r.stok || 0),
          },
          {
            key: "hargaSatuan",
            label: "Harga Satuan",
            align: "right",
            cellStyle: { fontSize: 12.5 },
            render: (r) => rupiah(r.hargaSatuan),
            csvValue: (r) => Number(r.hargaSatuan || 0),
          },
          {
            key: "pabrik",
            label: "Pabrik",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
          {
            key: "sumberAnggaran",
            label: "Sumber Anggaran",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
        ],
        summary: (rows) => [
          { label: "Total Batch Aktif", value: fmt(rows.length) },
          {
            label: "Batch Obat Program",
            value: fmt(
              rows.filter((r) => r.obat?.jenis === "Program").length,
            ),
          },
          {
            label: "Batch Obat Buffer",
            value: fmt(
              rows.filter((r) => (r.obat?.jenis || "Buffer") === "Buffer")
                .length,
            ),
          },
          {
            label: "Batch Kedaluwarsa",
            value: fmt(rows.filter((r) => r.exp.status === "expired").length),
          },
        ],
      },
      {
        id: "kartu",
        label: "Jurnal Riwayat Transaksi (Mutasi Persediaan)",
        dateType: "period",
        subFilterLabel: "Jenis Transaksi",
        subFilterOptions: [
          { value: "Penerimaan", label: "Penerimaan" },
          { value: "SBBK", label: "SBBK" },
          { value: "Adjustment", label: "Adjustment" },
        ],
        build: () =>
          dbTransaksi
            .map((t) => {
              const batchObj = t.batch?.obat
                ? t.batch
                : batchById.get(Number(t.batchId)) || t.batch;
              const obatObj = t.obat || batchObj?.obat || null;
              return {
                ...t,
                obat: obatObj,
                tanggalStr: String(t.tanggal || "").slice(0, 10),
                kodeObat: obatObj?.kode || "-",
                namaObat: obatObj?.nama || "-",
                kategoriLabel: formatKategoriObat(obatObj),
                noBatch: batchObj?.noBatch || "-",
                petugasNama: t.petugas?.nama || "-",
              };
            })
            .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)),
        filterRow: (r) => {
          if (!matchKategoriFilter(r.obat, filterJenisObat)) return false;
          if (filterSubStatus && r.jenis !== filterSubStatus) return false;
          if (periodeAwal && r.tanggalStr < periodeAwal) return false;
          if (periodeAkhir && r.tanggalStr > periodeAkhir) return false;
          return true;
        },
        columns: [
          { key: "tanggalStr", label: "Tanggal", nowrap: true },
          {
            key: "jenis",
            label: "Jenis Transaksi",
            render: (r) => (
              <span
                className={`badge ${r.jenis === "Penerimaan" ? "badge-success" : r.jenis === "SBBK" ? "badge-info" : "badge-warning"}`}
              >
                {r.jenis}
              </span>
            ),
            csvValue: (r) => r.jenis,
          },
          {
            key: "referensi",
            label: "No. Referensi",
            nowrap: true,
            render: (r) => <code>{r.referensi || "-"}</code>,
            csvValue: (r) => r.referensi || "-",
          },
          {
            key: "namaObat",
            label: "Nama Obat",
            render: (r) => <div className="cell-title">{r.namaObat}</div>,
            csvValue: (r) => r.namaObat,
          },
          {
            key: "kategoriLabel",
            label: "Kategori",
            render: (r) => renderKategoriBadge(r.obat, r.kategoriLabel),
            csvValue: (r) => r.kategoriLabel,
          },
          {
            key: "noBatch",
            label: "No. Batch",
            nowrap: true,
            render: (r) => <code>{r.noBatch}</code>,
            csvValue: (r) => r.noBatch,
          },
          {
            key: "masuk",
            label: "Masuk",
            align: "right",
            render: (r) =>
              r.masuk > 0 ? (
                <span style={{ color: "var(--success)", fontWeight: 600 }}>
                  +{fmt(r.masuk)}
                </span>
              ) : (
                <span style={{ color: "var(--gray-400)" }}>-</span>
              ),
            csvValue: (r) => Number(r.masuk || 0),
          },
          {
            key: "keluar",
            label: "Keluar",
            align: "right",
            render: (r) =>
              r.keluar > 0 ? (
                <span style={{ color: "var(--danger)", fontWeight: 600 }}>
                  -{fmt(r.keluar)}
                </span>
              ) : (
                <span style={{ color: "var(--gray-400)" }}>-</span>
              ),
            csvValue: (r) => Number(r.keluar || 0),
          },
          {
            key: "petugasNama",
            label: "Petugas",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
          {
            key: "keterangan",
            label: "Keterangan",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
        ],
        summary: (rows) => [
          { label: "Total Entri Jurnal", value: fmt(rows.length) },
          {
            label: "Akumulasi Unit Masuk",
            value: `+${fmt(rows.reduce((s, r) => s + Number(r.masuk || 0), 0))}`,
          },
          {
            label: "Akumulasi Unit Keluar",
            value: `-${fmt(rows.reduce((s, r) => s + Number(r.keluar || 0), 0))}`,
          },
        ],
      },
      {
        id: "penerimaan",
        label: "Laporan Penerimaan Obat",
        dateType: "period",
        subFilterLabel: "Status Penerimaan",
        subFilterOptions: [
          { value: "selesai", label: "Selesai" },
          { value: "pending", label: "Menunggu Verifikasi" },
          { value: "discrepancy", label: "Ada Ketidaksesuaian" },
          { value: "parsial", label: "Diterima Sebagian" },
        ],
        build: () => {
          const statusMeta = {
            selesai: { label: "Selesai", cls: "badge-success" },
            discrepancy: {
              label: "Ada Ketidaksesuaian",
              cls: "badge-warning",
            },
            parsial: { label: "Diterima Sebagian", cls: "badge-info" },
            pending: { label: "Menunggu Verifikasi", cls: "badge-gray" },
          };
          return dbPenerimaan
            .map((p) => {
              const items = p.items || [];
              const normalizedItems = items.map((it, idx) => {
                const diterima = Number(it.jumlahDiterima || 0);
                const dokumen = Number(it.jumlahDokumen || 0);
                const isDiff = diterima !== dokumen;
                return {
                  key: it.id ?? `${p.id}-${idx}`,
                  nama: it.obat?.nama || "-",
                  noBatch: it.noBatch || "-",
                  qtyDisplay: isDiff
                    ? `${fmt(diterima)} / ${fmt(dokumen)}`
                    : fmt(diterima),
                  satuan: it.obat?.satuan || "",
                  obat: it.obat,
                  isDiscrepancy: isDiff,
                };
              });
              const ringkasanObat = normalizedItems
                .map(
                  (it) =>
                    `${it.nama} [${it.noBatch}] (${it.qtyDisplay} ${it.satuan})`,
                )
                .join("; ");
              const st = statusMeta[p.status] || {
                label: p.status,
                cls: "badge-gray",
              };
              return {
                ...p,
                tanggalStr: String(p.tanggal || "").slice(0, 10),
                normalizedItems,
                ringkasanObat: ringkasanObat || "-",
                statusLabel: st.label,
                statusBadgeClass: st.cls,
              };
            })
            .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
        },
        filterRow: (r) => {
          if (filterSubStatus && r.status !== filterSubStatus) return false;
          if (periodeAwal && r.tanggalStr < periodeAwal) return false;
          if (periodeAkhir && r.tanggalStr > periodeAkhir) return false;
          if (
            filterJenisObat &&
            !(r.items || []).some((it) =>
              matchKategoriFilter(it.obat, filterJenisObat),
            )
          ) {
            return false;
          }
          return true;
        },
        columns: [
          { key: "tanggalStr", label: "Tanggal", nowrap: true },
          {
            key: "noSPB",
            label: "No. SPB",
            nowrap: true,
            render: (r) => <code>{r.noSPB}</code>,
            csvValue: (r) => r.noSPB,
          },
          {
            key: "noSBBK",
            label: "No. SBBK",
            nowrap: true,
            render: (r) => <code>{r.noSBBK || "-"}</code>,
            csvValue: (r) => r.noSBBK || "-",
          },
          {
            key: "asal",
            label: "Asal Instansi",
            render: (r) => <div className="cell-title">{r.asal}</div>,
            csvValue: (r) => r.asal,
          },
          {
            key: "sumberAnggaran",
            label: "Sumber Anggaran",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
          {
            key: "ringkasanObat",
            label: "Kandungan Obat & Batch",
            render: (r) => {
              const rowKey = `penerimaan-${r.id}`;
              return renderDaftarObatVertikal({
                items: r.normalizedItems,
                isExpanded: Boolean(expandedItems[rowKey]),
                onToggleExpand: () => toggleExpandItem(rowKey),
                isPrinting,
                filterJenisObat,
                searchQuery: previewSearch,
              });
            },
            csvValue: (r) => r.ringkasanObat,
          },
          {
            key: "totalItem",
            label: "Jml Item",
            align: "right",
            render: (r) => (
              <>
                <strong>{r.items?.length || 0}</strong>{" "}
                <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                  item
                </span>
              </>
            ),
            csvValue: (r) => r.items?.length || 0,
          },
          {
            key: "statusLabel",
            label: "Status",
            render: (r) => (
              <span className={`badge ${r.statusBadgeClass}`}>
                {r.statusLabel}
              </span>
            ),
            csvValue: (r) => r.statusLabel,
          },
        ],
        summary: (rows) => [
          { label: "Total Dokumen", value: fmt(rows.length) },
          {
            label: "Penerimaan Selesai",
            value: fmt(rows.filter((r) => r.status === "selesai").length),
          },
          {
            label: "Perlu Resolusi / Verifikasi",
            value: fmt(rows.filter((r) => r.status !== "selesai").length),
          },
          {
            label: "Total Baris Item",
            value: fmt(rows.reduce((s, r) => s + (r.items?.length || 0), 0)),
          },
        ],
      },
      {
        id: "sbbk",
        label: "Laporan Distribusi SBBK",
        dateType: "period",
        subFilterLabel: null,
        subFilterOptions: [],
        build: () =>
          dbSBBK
            .filter((s) => s.status === "terbit")
            .map((s) => {
              const items = s.items || [];
              const normalizedItems = items.map((it, idx) => ({
                key: it.id ?? `${s.id}-${idx}`,
                nama: it.obat?.nama || "-",
                noBatch: it.batch?.noBatch || "-",
                qtyDisplay: fmt(it.jumlah),
                satuan: it.obat?.satuan || "",
                obat: it.obat,
                isDiscrepancy: false,
              }));
              const ringkasanObat = normalizedItems
                .map(
                  (it) =>
                    `${it.nama} [${it.noBatch}] (${it.qtyDisplay} ${it.satuan})`,
                )
                .join("; ");
              return {
                ...s,
                tanggalStr: String(s.tanggal || "").slice(0, 10),
                permintaanNomor: s.permintaan?.nomorSurat || "-",
                normalizedItems,
                ringkasanObat: ringkasanObat || "-",
                totalUnit: items.reduce(
                  (sum, it) => sum + Number(it.jumlah || 0),
                  0,
                ),
              };
            })
            .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)),
        filterRow: (r) => {
          if (periodeAwal && r.tanggalStr < periodeAwal) return false;
          if (periodeAkhir && r.tanggalStr > periodeAkhir) return false;
          if (
            filterJenisObat &&
            !(r.items || []).some((it) =>
              matchKategoriFilter(it.obat, filterJenisObat),
            )
          ) {
            return false;
          }
          return true;
        },
        columns: [
          {
            key: "nomor",
            label: "Nomor SBBK",
            nowrap: true,
            render: (r) => <code>{r.nomor}</code>,
            csvValue: (r) => r.nomor,
          },
          { key: "tanggalStr", label: "Tanggal Terbit", nowrap: true },
          {
            key: "ifk",
            label: "IFK Tujuan",
            render: (r) => <div className="cell-title">{r.ifk}</div>,
            csvValue: (r) => r.ifk,
          },
          {
            key: "permintaanNomor",
            label: "Ref. Permintaan",
            nowrap: true,
            render: (r) => <code>{r.permintaanNomor}</code>,
            csvValue: (r) => r.permintaanNomor,
          },
          {
            key: "ringkasanObat",
            label: "Kandungan Obat & Batch",
            render: (r) => {
              const rowKey = `sbbk-${r.id}`;
              return renderDaftarObatVertikal({
                items: r.normalizedItems,
                isExpanded: Boolean(expandedItems[rowKey]),
                onToggleExpand: () => toggleExpandItem(rowKey),
                isPrinting,
                filterJenisObat,
                searchQuery: previewSearch,
              });
            },
            csvValue: (r) => r.ringkasanObat,
          },
          {
            key: "totalItem",
            label: "Jml Item",
            align: "right",
            render: (r) => (
              <>
                <strong>{r.items?.length || 0}</strong>{" "}
                <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                  item
                </span>
              </>
            ),
            csvValue: (r) => r.items?.length || 0,
          },
          {
            key: "cetakUlangKe",
            label: "Cetak Ulang",
            align: "center",
            render: (r) => (
              <span className="badge badge-gray">{r.cetakUlangKe || 0}×</span>
            ),
            csvValue: (r) => r.cetakUlangKe || 0,
          },
        ],
        summary: (rows) => [
          { label: "Jumlah SBBK Terbit", value: fmt(rows.length) },
          {
            label: "Total Item Didistribusikan",
            value: fmt(rows.reduce((s, r) => s + (r.items?.length || 0), 0)),
          },
          {
            label: "Total Unit Terdistribusi",
            value: fmt(rows.reduce((s, r) => s + r.totalUnit, 0)),
          },
        ],
      },
      {
        id: "expiry",
        label: "Laporan Pemantauan Kedaluwarsa & Karantina",
        dateType: "expiry",
        subFilterLabel: "Jenis Kedaluwarsa",
        subFilterOptions: [
          {
            value: "critical",
            label: `Kritis (≤ ${thresholds.critical} Bulan)`,
          },
          {
            value: "warning",
            label: `Peringatan (${thresholds.critical + 1}–${thresholds.warning} Bulan)`,
          },
          { value: "expired", label: "Sudah Kedaluwarsa" },
        ],
        build: () =>
          dbBatches
            .filter(
              (b) => b.status !== "dimusnahkan" && Number(b.stok || 0) > 0,
            )
            .map((b) => {
              const exp = getExpiryInfo(b.expiry);
              return {
                ...b,
                namaObat: b.obat?.nama || "-",
                kategoriLabel: formatKategoriObat(b.obat),
                satuan: b.obat?.satuan || "-",
                expiryStr: String(b.expiry || "").slice(0, 10),
                exp,
              };
            })
            .filter((b) => b.exp.level !== "safe")
            .sort((a, b) => a.exp.days - b.exp.days),
        filterRow: (r) => {
          if (!matchKategoriFilter(r.obat, filterJenisObat)) return false;
          if (filterSubStatus && r.exp.level !== filterSubStatus) return false;
          if (expiryAwal && r.expiryStr < expiryAwal) return false;
          if (expiryAkhir && r.expiryStr > expiryAkhir) return false;
          return true;
        },
        columns: [
          {
            key: "namaObat",
            label: "Nama Obat",
            render: (r) => <div className="cell-title">{r.namaObat}</div>,
            csvValue: (r) => r.namaObat,
          },
          {
            key: "kategoriLabel",
            label: "Kategori",
            render: (r) => renderKategoriBadge(r.obat, r.kategoriLabel),
            csvValue: (r) => r.kategoriLabel,
          },
          {
            key: "noBatch",
            label: "No. Batch",
            nowrap: true,
            render: (r) => <code>{r.noBatch}</code>,
            csvValue: (r) => r.noBatch,
          },
          { key: "expiryStr", label: "Tanggal Expiry", nowrap: true },
          {
            key: "exp",
            label: "Sisa Waktu",
            render: (r) => (
              <span className={`badge ${r.exp.badgeClass}`}>{r.exp.label}</span>
            ),
            csvValue: (r) => r.exp.label,
          },
          {
            key: "stok",
            label: "Stok Fisik",
            align: "right",
            render: (r) => (
              <>
                <strong>{fmt(r.stok)}</strong>{" "}
                <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                  {r.satuan}
                </span>
              </>
            ),
            csvValue: (r) => Number(r.stok || 0),
          },
          {
            key: "hargaSatuan",
            label: "Harga Satuan",
            align: "right",
            cellStyle: { fontSize: 12.5 },
            render: (r) => rupiah(r.hargaSatuan),
            csvValue: (r) => Number(r.hargaSatuan || 0),
          },
        ],
        summary: (rows) => [
          {
            label: "Mendekati Kedaluwarsa",
            value: `${fmt(rows.filter((r) => r.exp.status !== "expired").length)} Batch`,
          },
          {
            label: "Sudah Kedaluwarsa",
            value: `${fmt(rows.filter((r) => r.exp.status === "expired").length)} Batch`,
          },
          {
            label: "Total Stok Fisik Terdampak",
            value: fmt(rows.reduce((s, r) => s + Number(r.stok || 0), 0)),
          },
        ],
      },
      {
        id: "variance",
        label: "Laporan Variance Stock Opname",
        dateType: "period",
        subFilterLabel: null,
        subFilterOptions: [],
        build: () =>
          dbPenyesuaian
            .filter((p) => p.tipe === "opname")
            .flatMap((so) =>
              (so.items || []).map((it) => {
                const batchObj = it.batch?.obat
                  ? it.batch
                  : batchById.get(Number(it.batchId)) || it.batch;
                const obatObj = it.obat || batchObj?.obat || null;
                return {
                  ...it,
                  nomor: so.nomor,
                  tanggalStr: String(so.tanggal || "").slice(0, 10),
                  obat: obatObj,
                  namaObat: obatObj?.nama || "-",
                  kategoriLabel: formatKategoriObat(obatObj),
                  noBatch: batchObj?.noBatch || it.noBatch || "-",
                };
              }),
            ),
        filterRow: (r) => {
          if (!matchKategoriFilter(r.obat, filterJenisObat)) return false;
          if (periodeAwal && r.tanggalStr < periodeAwal) return false;
          if (periodeAkhir && r.tanggalStr > periodeAkhir) return false;
          return true;
        },
        columns: [
          {
            key: "nomor",
            label: "No. Opname",
            nowrap: true,
            render: (r) => <code>{r.nomor}</code>,
            csvValue: (r) => r.nomor,
          },
          { key: "tanggalStr", label: "Tanggal", nowrap: true },
          {
            key: "namaObat",
            label: "Obat",
            render: (r) => <div className="cell-title">{r.namaObat}</div>,
            csvValue: (r) => r.namaObat,
          },
          {
            key: "kategoriLabel",
            label: "Kategori Obat",
            render: (r) => renderKategoriBadge(r.obat, r.kategoriLabel),
            csvValue: (r) => r.kategoriLabel,
          },
          {
            key: "noBatch",
            label: "Batch",
            nowrap: true,
            render: (r) => <code>{r.noBatch}</code>,
            csvValue: (r) => r.noBatch,
          },
          {
            key: "stokSistem",
            label: "Stok Sistem",
            align: "right",
            render: (r) => fmt(r.stokSistem),
            csvValue: (r) => Number(r.stokSistem || 0),
          },
          {
            key: "stokFisik",
            label: "Stok Fisik",
            align: "right",
            render: (r) => <strong>{fmt(r.stokFisik)}</strong>,
            csvValue: (r) => Number(r.stokFisik || 0),
          },
          {
            key: "selisih",
            label: "Selisih",
            align: "right",
            render: (r) => renderSelisihCell(r.selisih),
            csvValue: (r) => Number(r.selisih || 0),
          },
          {
            key: "kategoriAlasan",
            label: "Kategori Alasan",
            render: (r) => (
              <span className="badge badge-gray">
                {r.kategoriAlasan || "-"}
              </span>
            ),
            csvValue: (r) => r.kategoriAlasan || "-",
          },
          {
            key: "alasan",
            label: "Alasan",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
        ],
        summary: (rows) => [
          { label: "Item Diperiksa", value: fmt(rows.length) },
          {
            label: "Item Berselisih",
            value: fmt(rows.filter((r) => Number(r.selisih) !== 0).length),
          },
          {
            label: "Total Variance",
            value: fmt(rows.reduce((s, r) => s + Number(r.selisih || 0), 0)),
          },
        ],
      },
      {
        id: "penyesuaian",
        label: "Laporan Penyesuaian Stok (Manual)",
        dateType: "period",
        subFilterLabel: null,
        subFilterOptions: [],
        build: () =>
          dbPenyesuaian
            .filter((p) => p.tipe === "manual")
            .flatMap((so) =>
              (so.items || []).map((it) => {
                const batchObj = it.batch?.obat
                  ? it.batch
                  : batchById.get(Number(it.batchId)) || it.batch;
                const obatObj = it.obat || batchObj?.obat || null;
                return {
                  ...it,
                  nomor: so.nomor,
                  tanggalStr: String(so.tanggal || "").slice(0, 10),
                  obat: obatObj,
                  namaObat: obatObj?.nama || "-",
                  kategoriLabel: formatKategoriObat(obatObj),
                  noBatch: batchObj?.noBatch || it.noBatch || "-",
                };
              }),
            ),
        filterRow: (r) => {
          if (!matchKategoriFilter(r.obat, filterJenisObat)) return false;
          if (periodeAwal && r.tanggalStr < periodeAwal) return false;
          if (periodeAkhir && r.tanggalStr > periodeAkhir) return false;
          return true;
        },
        columns: [
          {
            key: "nomor",
            label: "No. Dokumen",
            nowrap: true,
            render: (r) => <code>{r.nomor}</code>,
            csvValue: (r) => r.nomor,
          },
          { key: "tanggalStr", label: "Tanggal", nowrap: true },
          {
            key: "namaObat",
            label: "Obat",
            render: (r) => <div className="cell-title">{r.namaObat}</div>,
            csvValue: (r) => r.namaObat,
          },
          {
            key: "kategoriLabel",
            label: "Kategori Obat",
            render: (r) => renderKategoriBadge(r.obat, r.kategoriLabel),
            csvValue: (r) => r.kategoriLabel,
          },
          {
            key: "noBatch",
            label: "Batch",
            nowrap: true,
            render: (r) => <code>{r.noBatch}</code>,
            csvValue: (r) => r.noBatch,
          },
          {
            key: "selisih",
            label: "Jumlah",
            align: "right",
            render: (r) => renderSelisihCell(r.selisih),
            csvValue: (r) => Number(r.selisih || 0),
          },
          {
            key: "kategoriAlasan",
            label: "Kategori Alasan",
            render: (r) => (
              <span className="badge badge-gray">
                {r.kategoriAlasan || "-"}
              </span>
            ),
            csvValue: (r) => r.kategoriAlasan || "-",
          },
          {
            key: "alasan",
            label: "Alasan",
            cellStyle: { fontSize: 12.5, color: "var(--gray-600)" },
          },
        ],
        summary: (rows) => [
          { label: "Jumlah Penyesuaian", value: fmt(rows.length) },
          {
            label: "Penambahan",
            value: fmt(rows.filter((r) => Number(r.selisih) > 0).length),
          },
          {
            label: "Pengurangan",
            value: fmt(rows.filter((r) => Number(r.selisih) < 0).length),
          },
        ],
      },
    ],
    [
      dbBatches,
      batchById,
      dbTransaksi,
      dbPenerimaan,
      dbSBBK,
      dbPenyesuaian,
      getExpiryInfo,
      thresholds,
      filterJenisObat,
      filterSubStatus,
      periodeAwal,
      periodeAkhir,
      expiryAwal,
      expiryAkhir,
      expandedItems,
      isPrinting,
      previewSearch,
    ],
  );

  const config = LAPORAN.find((l) => l.id === jenis) || LAPORAN[0];

  const baseRows = useMemo(() => {
    const built = config.build();
    return built.filter((r) => config.filterRow(r));
  }, [config]);

  const rows = useMemo(() => {
    const q = previewSearch.trim().toLowerCase();
    if (!q) return baseRows;
    return baseRows.filter((r) =>
      config.columns.some((c) => {
        const val = c.csvValue ? c.csvValue(r) : r[c.key];
        return String(val ?? "")
          .toLowerCase()
          .includes(q);
      }),
    );
  }, [baseRows, config, previewSearch]);

  const summary = useMemo(() => config.summary(rows), [config, rows]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const displayedRows = isPrinting
    ? rows
    : rows.slice(startIndex, startIndex + PAGE_SIZE);

  const periodeKeterangan = useMemo(() => {
    if (config.dateType === "period") {
      return `Periode ${periodeAwal || "-"} s.d. ${periodeAkhir || "-"}`;
    }
    if (config.dateType === "expiry" && (expiryAwal || expiryAkhir)) {
      return `Rentang Expiry ${expiryAwal || "-"} s.d. ${expiryAkhir || "-"}`;
    }
    return "Posisi Terkini";
  }, [config.dateType, periodeAwal, periodeAkhir, expiryAwal, expiryAkhir]);

  const handleEksporCSV = () => {
    const headers = config.columns.map((c) => c.label);
    const data = rows.map((r) =>
      config.columns.map((c) => {
        if (c.csvValue) return c.csvValue(r);
        const raw = c.render ? c.render(r) : r[c.key];
        return typeof raw === "object" ? (r[c.key] ?? "") : (raw ?? "");
      }),
    );
    const suffix =
      config.dateType === "period"
        ? `${periodeAwal}_sd_${periodeAkhir}`
        : new Date().toISOString().slice(0, 10);
    exportCSV(`${config.id}_${suffix}.csv`, headers, data);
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
            {config.label} · {periodeKeterangan}
          </div>
        </div>
      </div>

      <div className="page-header no-print">
        <div>
          <h2>Laporan &amp; Ekspor Data</h2>
          <p>
            Pilih jenis laporan pengawasan inventori, atur kriteria penyaringan,
            lalu tampilkan pratinjau atau unduh berkas.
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
                setFilterSubStatus("");
                setPreviewSearch("");
                setExpandedItems({});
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

          <div className="form-group">
            <label>Kategori Obat</label>
            <select
              value={filterJenisObat}
              onChange={(e) => setFilterJenisObat(e.target.value)}
            >
              <option value="">Semua Kategori Obat</option>
              <option value="Program">Program (Semua)</option>
              {programOptions.map((prog) => (
                <option key={prog} value={`Program:${prog}`}>
                  Program: {prog}
                </option>
              ))}
              <option value="Buffer">Buffer</option>
            </select>
          </div>

          {config.subFilterLabel && (
            <div className="form-group">
              <label>{config.subFilterLabel}</label>
              <select
                value={filterSubStatus}
                onChange={(e) => setFilterSubStatus(e.target.value)}
              >
                <option value="">Semua</option>
                {config.subFilterOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {config.dateType === "period" && (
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
              <div className="form-group full">
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 12, color: "var(--gray-500)" }}>
                    Pintasan Periode:
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => terapkanPintasanPeriode("bulan")}
                  >
                    Bulan Ini
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => terapkanPintasanPeriode("triwulan")}
                  >
                    Triwulan Berjalan
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => terapkanPintasanPeriode("tahun")}
                  >
                    Tahun {currentYear}
                  </button>
                </div>
              </div>
            </>
          )}

          {config.dateType === "expiry" && (
            <>
              <div className="form-group">
                <label>Rentang Expiry Awal (Opsional)</label>
                <input
                  type="date"
                  value={expiryAwal}
                  onChange={(e) => setExpiryAwal(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Rentang Expiry Akhir (Opsional)</label>
                <input
                  type="date"
                  value={expiryAkhir}
                  onChange={(e) => setExpiryAkhir(e.target.value)}
                />
              </div>
            </>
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
            onClick={handleCetakPDF}
            disabled={rows.length === 0}
          >
            Cetak / Ekspor PDF
          </button>

          {config.dateType !== "period" && (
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
                <p>{periodeKeterangan}</p>
              </div>
            </div>

            <div className="filter-bar no-print" style={{ marginBottom: 14 }}>
              <div
                style={{
                  position: "relative",
                  flex: "1 1 280px",
                  maxWidth: 380,
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 11,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "var(--gray-400)",
                    pointerEvents: "none",
                  }}
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>

                <input
                  type="text"
                  placeholder="Cari obat, nomor dokumen, batch, atau keterangan..."
                  value={previewSearch}
                  onChange={(e) => setPreviewSearch(e.target.value)}
                  onFocus={(e) => {
                    e.currentTarget.style.borderColor = "var(--primary)";
                    e.currentTarget.style.boxShadow =
                      "0 0 0 3px var(--primary-light)";
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.borderColor = "var(--gray-300)";
                    e.currentTarget.style.boxShadow = "none";
                  }}
                  style={{
                    width: "100%",
                    minWidth: 250,
                    padding: previewSearch
                      ? "8px 32px 8px 34px"
                      : "8px 12px 8px 34px",
                    fontSize: 13,
                    lineHeight: 1.4,
                    color: "var(--gray-800)",
                    background: "#ffffff",
                    border: "1px solid var(--gray-300)",
                    borderRadius: 8,
                    outline: "none",
                    transition:
                      "border-color 0.15s ease, box-shadow 0.15s ease",
                  }}
                />

                {previewSearch && (
                  <button
                    type="button"
                    onClick={() => setPreviewSearch("")}
                    title="Hapus kata kunci pencarian"
                    aria-label="Hapus pencarian"
                    style={{
                      position: "absolute",
                      right: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 20,
                      height: 20,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "none",
                      borderRadius: "50%",
                      background: "var(--gray-200)",
                      color: "var(--gray-600)",
                      fontSize: 12,
                      lineHeight: 1,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    ×
                  </button>
                )}
              </div>

              <span className="spacer" />
              <span className="badge badge-gray">{rows.length} baris data</span>
            </div>

            {rows.length === 0 ? (
              <div className="empty-state">
                Tidak ada data yang sesuai dengan filter laporan.
              </div>
            ) : (
              <>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 44 }}>No</th>
                        {config.columns.map((c) => (
                          <th
                            key={c.key}
                            style={
                              c.align === "right"
                                ? { textAlign: "right" }
                                : c.align === "center"
                                  ? { textAlign: "center" }
                                  : {}
                            }
                          >
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRows.map((r, i) => (
                        <tr key={r.id ?? `${startIndex + i}`}>
                          <td
                            style={{
                              color: "var(--gray-500)",
                              fontSize: 12.5,
                            }}
                          >
                            {(isPrinting ? 0 : startIndex) + i + 1}
                          </td>
                          {config.columns.map((c) => {
                            const tdClass =
                              c.align === "right" ? "num-col" : undefined;
                            const tdStyle = {
                              ...(c.nowrap ? { whiteSpace: "nowrap" } : {}),
                              ...(c.align === "center"
                                ? { textAlign: "center" }
                                : {}),
                              ...(c.cellStyle || {}),
                            };
                            return (
                              <td
                                key={c.key}
                                className={tdClass}
                                style={
                                  Object.keys(tdStyle).length > 0
                                    ? tdStyle
                                    : undefined
                                }
                              >
                                {c.render ? c.render(r) : (r[c.key] ?? "-")}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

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
                      {Math.min(startIndex + PAGE_SIZE, rows.length)}
                    </strong>{" "}
                    dari <strong>{rows.length}</strong> baris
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
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}