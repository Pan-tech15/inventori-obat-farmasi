import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

const NAMA_BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const NAMA_BULAN_LENGKAP = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const parseYearMonth = (tanggal) => {
  if (!tanggal) return null;
  const str = String(tanggal);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const [y, m] = str.slice(0, 10).split("-");
    return { year: Number(y), month: Number(m) };
  }
  const d = new Date(tanggal);
  if (Number.isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
};

const isSameMonth = (tanggal, bulan, tahun) => {
  const ym = parseYearMonth(tanggal);
  return ym ? ym.month === bulan && ym.year === tahun : false;
};

// Helper Expiry seragam (ambang 180 & 240 hari, berbasis tanggal lokal)
const getExpiryInfo = (expiryDate) => {
  if (!expiryDate) {
    return {
      status: "normal",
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
      label: "Kedaluwarsa",
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 180) {
    return {
      status: "normal",
      label: `${d} Hari`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 240) {
    return {
      status: "normal",
      label: `${d} Hari`,
      color: "warning",
      badgeClass: "badge-warning",
    };
  }
  return {
    status: "normal",
    label: `${d} Hari`,
    color: "safe",
    badgeClass: "badge-success",
  };
};

export default function Dashboard() {
  const navigate = useNavigate();
  const session = JSON.parse(localStorage.getItem("session") || "{}");

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const labelBulanIni = `${NAMA_BULAN_LENGKAP[currentMonth - 1]} ${currentYear}`;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [dataObat, setDataObat] = useState([]);
  const [dataBatch, setDataBatch] = useState([]);
  const [dataUsers, setDataUsers] = useState([]);
  const [dataPenerimaan, setDataPenerimaan] = useState([]);
  const [dataPermintaan, setDataPermintaan] = useState([]);
  const [dataSBBK, setDataSBBK] = useState([]);
  const [dataTransaksi, setDataTransaksi] = useState([]);

  // State interaksi diagram tren mutasi
  const [chartJenisFilter, setChartJenisFilter] = useState("Semua");
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState(null);

  useEffect(() => {
    const fetchAllData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [
          resObat,
          resBatch,
          resUsers,
          resPenerimaan,
          resPermintaan,
          resSBBK,
          resTransaksi,
        ] = await Promise.all([
          api.get("/obat"),
          api.get("/batch"),
          api.get("/users"),
          api.get("/penerimaan"),
          api.get("/permintaan"),
          api.get("/sbbk"),
          api.get("/transaksi"),
        ]);

        setDataObat(Array.isArray(resObat) ? resObat : []);
        setDataBatch(Array.isArray(resBatch) ? resBatch : []);
        setDataUsers(Array.isArray(resUsers) ? resUsers : []);
        setDataPenerimaan(Array.isArray(resPenerimaan) ? resPenerimaan : []);
        setDataPermintaan(Array.isArray(resPermintaan) ? resPermintaan : []);
        setDataSBBK(Array.isArray(resSBBK) ? resSBBK : []);
        setDataTransaksi(Array.isArray(resTransaksi) ? resTransaksi : []);
      } catch (err) {
        console.error("[OperatorDashboard] Gagal memuat data dashboard:", err);
        setErrorMsg(
          err?.message ||
            "Gagal memuat data dashboard. Periksa koneksi backend.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  // Peta obatId -> objek Obat untuk pencocokan jenis (Buffer / Program)
  const obatMap = useMemo(() => {
    const map = {};
    dataObat.forEach((o) => {
      map[o.id] = o;
    });
    return map;
  }, [dataObat]);

  // Batch aktif (belum dimusnahkan & stok > 0) beserta info expiry
  const activeBatches = useMemo(
    () =>
      dataBatch
        .filter((b) => b.status !== "dimusnahkan" && Number(b.stok || 0) > 0)
        .map((b) => ({
          ...b,
          jenisObat: b.obat?.jenis || obatMap[b.obatId]?.jenis || "",
          exp: getExpiryInfo(b.expiry),
        })),
    [dataBatch, obatMap],
  );

  // KARTU 1: Obat Buffer (Jumlah macam terdaftar + batch hampir/sudah kedaluwarsa)
  const statBuffer = useMemo(() => {
    const macam = dataObat.filter((o) => o.jenis === "Buffer").length;
    const batches = activeBatches.filter((b) => b.jenisObat === "Buffer");
    const sudahExp = batches.filter((b) => b.exp.status === "expired").length;
    const hampirExp = batches.filter(
      (b) => b.exp.status === "normal" && b.exp.color !== "safe",
    ).length;
    return { macam, totalExp: sudahExp + hampirExp, sudahExp, hampirExp };
  }, [dataObat, activeBatches]);

  // KARTU 2: Obat Program (Jumlah macam terdaftar + batch hampir/sudah kedaluwarsa)
  const statProgram = useMemo(() => {
    const macam = dataObat.filter((o) => o.jenis === "Program").length;
    const batches = activeBatches.filter((b) => b.jenisObat === "Program");
    const sudahExp = batches.filter((b) => b.exp.status === "expired").length;
    const hampirExp = batches.filter(
      (b) => b.exp.status === "normal" && b.exp.color !== "safe",
    ).length;
    return { macam, totalExp: sudahExp + hampirExp, sudahExp, hampirExp };
  }, [dataObat, activeBatches]);

  // KARTU 3: Jumlah IFK Kab/Kota (akun aktif dengan role Kab/Kota pada tabel Users)
  const jumlahIfkAktif = useMemo(
    () =>
      dataUsers.filter(
        (u) =>
          String(u.role || "").toLowerCase() === "kab/kota" &&
          String(u.status || "").toLowerCase() === "aktif",
      ).length,
    [dataUsers],
  );

  // KARTU 4: Jumlah Penerimaan Bulan Berjalan (status selesai/terkonfirmasi)
  const jumlahPenerimaanBulanIni = useMemo(
    () =>
      dataPenerimaan.filter(
        (p) =>
          p.status === "selesai" &&
          isSameMonth(p.tanggal, currentMonth, currentYear),
      ).length,
    [dataPenerimaan, currentMonth, currentYear],
  );

  // KARTU 5: Jumlah Permintaan Bulan Berjalan (status selesai)
  const jumlahPermintaanSelesaiBulanIni = useMemo(
    () =>
      dataPermintaan.filter(
        (p) =>
          p.status === "selesai" &&
          isSameMonth(p.tanggal, currentMonth, currentYear),
      ).length,
    [dataPermintaan, currentMonth, currentYear],
  );

  // KARTU 6: Jumlah Distribusi Bulan Berjalan (SBBK status terbit)
  const jumlahDistribusiBulanIni = useMemo(
    () =>
      dataSBBK.filter(
        (s) =>
          s.status === "terbit" &&
          isSameMonth(s.tanggal, currentMonth, currentYear),
      ).length,
    [dataSBBK, currentMonth, currentYear],
  );

  // Data Diagram Opsi 1: Tren Penerimaan vs Distribusi per Bulan Tahun Berjalan
  const monthlyTrend = useMemo(() => {
    const buckets = Array.from({ length: 12 }, (_, idx) => ({
      monthIdx: idx,
      label: NAMA_BULAN[idx],
      fullLabel: NAMA_BULAN_LENGKAP[idx],
      masuk: 0,
      keluar: 0,
    }));

    dataTransaksi.forEach((t) => {
      const ym = parseYearMonth(t.tanggal);
      if (!ym || ym.year !== currentYear) return;

      const jenisObat = t.obat?.jenis || obatMap[t.obatId]?.jenis || "";
      if (chartJenisFilter !== "Semua" && jenisObat !== chartJenisFilter)
        return;

      const bucket = buckets[ym.month - 1];
      if (!bucket) return;

      if (t.jenis === "Penerimaan") {
        bucket.masuk += Number(t.masuk || 0);
      } else if (t.jenis === "SBBK") {
        bucket.keluar += Number(t.keluar || 0);
      }
    });

    const maxVal = Math.max(
      10,
      ...buckets.map((b) => Math.max(b.masuk, b.keluar)),
    );
    const totalMasukTahun = buckets.reduce((acc, b) => acc + b.masuk, 0);
    const totalKeluarTahun = buckets.reduce((acc, b) => acc + b.keluar, 0);

    return { buckets, maxVal, totalMasukTahun, totalKeluarTahun };
  }, [dataTransaksi, currentYear, chartJenisFilter, obatMap]);

  // Panel Peringatan & Tabel Pemantauan
  const permintaanPending = useMemo(
    () => dataPermintaan.filter((p) => p.status === "pending").length,
    [dataPermintaan],
  );

  const expiredBatches = useMemo(
    () => activeBatches.filter((b) => b.exp.status === "expired"),
    [activeBatches],
  );

  const stokMenipisPreview = useMemo(() => {
    const usableBatches = activeBatches.filter(
      (b) => b.exp.status === "normal",
    );
    const totalPerObat = {};
    usableBatches.forEach((b) => {
      const oId = b.obatId ?? b.obat?.id;
      if (oId != null) {
        totalPerObat[oId] = (totalPerObat[oId] || 0) + Number(b.stok || 0);
      }
    });

    return usableBatches
      .filter((b) => {
        const oId = b.obatId ?? b.obat?.id;
        const minStok = b.obat?.stokMin ?? obatMap[oId]?.stokMin ?? 500;
        const totalObat =
          oId != null ? (totalPerObat[oId] ?? 0) : Number(b.stok || 0);
        return totalObat < minStok;
      })
      .map((b) => {
        const oId = b.obatId ?? b.obat?.id;
        return {
          ...b,
          totalStokObat:
            oId != null ? (totalPerObat[oId] ?? 0) : Number(b.stok || 0),
        };
      })
      .sort((a, b) => a.stok - b.stok)
      .slice(0, 5);
  }, [activeBatches, obatMap]);

  const mendekatiExpiryPreview = useMemo(
    () =>
      activeBatches
        .filter((b) => b.exp.status === "normal" && b.exp.color !== "safe")
        .sort((a, b) => new Date(a.expiry) - new Date(b.expiry))
        .slice(0, 5),
    [activeBatches],
  );

  const aktivitasBulanIni = useMemo(
    () =>
      dataTransaksi
        .filter((t) => isSameMonth(t.tanggal, currentMonth, currentYear))
        .sort(
          (a, b) =>
            new Date(b.tanggal) - new Date(a.tanggal) ||
            (b.id || 0) - (a.id || 0),
        )
        .slice(0, 5),
    [dataTransaksi, currentMonth, currentYear],
  );

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data dashboard...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Dashboard Operator</h2>
          <p>
            Selamat datang, {session.nama || "Operator"} — ringkasan persediaan
            bulan {labelBulanIni}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/operator/penerimaan/baru")}
          >
            + Penerimaan
          </button>
          <button
            className="btn btn-primary"
            style={{
              background: "var(--gray-800)",
              borderColor: "var(--gray-800)",
            }}
            onClick={() => navigate("/operator/sbbk/baru")}
          >
            + Distribusi
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          {errorMsg}
        </div>
      )}

      {/* 6 KARTU RINGKASAN SESUAI ARAHAN DOSEN PEMBIMBING */}
      <div
        className="stat-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {/* 1. Obat Buffer */}
        <div
          className="stat-card"
          onClick={() => navigate("/operator/stok")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat master & stok obat"
        >
          <div className="label">Obat Buffer</div>
          <div className="value" style={{ color: "var(--primary, #2563eb)" }}>
            {statBuffer.macam}{" "}
            <span style={{ fontSize: 14, fontWeight: 500 }}>Macam</span>
          </div>
          <div className="desc" style={{ marginTop: 4 }}>
            Hampir/Sudah Kedaluwarsa:{" "}
            <strong
              style={{
                color: statBuffer.totalExp > 0 ? "var(--danger)" : "inherit",
              }}
            >
              {statBuffer.totalExp} batch
            </strong>{" "}
            ({statBuffer.sudahExp} expired, {statBuffer.hampirExp} mendekati)
          </div>
        </div>

        {/* 2. Obat Program */}
        <div
          className="stat-card"
          onClick={() => navigate("/operator/stok")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat master & stok obat"
        >
          <div className="label">Obat Program</div>
          <div className="value" style={{ color: "var(--info, #0284c7)" }}>
            {statProgram.macam}{" "}
            <span style={{ fontSize: 14, fontWeight: 500 }}>Macam</span>
          </div>
          <div className="desc" style={{ marginTop: 4 }}>
            Hampir/Sudah Kedaluwarsa:{" "}
            <strong
              style={{
                color: statProgram.totalExp > 0 ? "var(--danger)" : "inherit",
              }}
            >
              {statProgram.totalExp} batch
            </strong>{" "}
            ({statProgram.sudahExp} expired, {statProgram.hampirExp} mendekati)
          </div>
        </div>

        {/* 3. Jumlah IFK Kab/Kota */}
        <div className="stat-card">
          <div className="label">Jumlah IFK Kab/Kota</div>
          <div className="value">{jumlahIfkAktif}</div>
          <div className="desc">
            IFK Kab/Kota yang memiliki akun berstatus aktif
          </div>
        </div>

        {/* 4. Jumlah Penerimaan (Bulan Berjalan - Selesai) */}
        <div
          className="stat-card"
          onClick={() => navigate("/operator/penerimaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk membuka daftar penerimaan"
        >
          <div className="label">Jumlah Penerimaan</div>
          <div className="value" style={{ color: "var(--success, #16a34a)" }}>
            {jumlahPenerimaanBulanIni}
          </div>
          <div className="desc">status selesai — bulan {labelBulanIni}</div>
        </div>

        {/* 5. Jumlah Permintaan (Bulan Berjalan - Selesai) */}
        <div
          className="stat-card"
          onClick={() => navigate("/operator/permintaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk membuka daftar permintaan"
        >
          <div className="label">Jumlah Permintaan</div>
          <div className="value" style={{ color: "var(--warning, #d97706)" }}>
            {jumlahPermintaanSelesaiBulanIni}
          </div>
          <div className="desc">status selesai — bulan {labelBulanIni}</div>
        </div>

        {/* 6. Jumlah Distribusi (Bulan Berjalan - Terbit) */}
        <div
          className="stat-card"
          onClick={() => navigate("/operator/sbbk")}
          style={{ cursor: "pointer" }}
          title="Klik untuk membuka daftar distribusi SBBK"
        >
          <div className="label">Jumlah Distribusi</div>
          <div className="value" style={{ color: "var(--gray-800, #1f2937)" }}>
            {jumlahDistribusiBulanIni}
          </div>
          <div className="desc">SBBK terbit — bulan {labelBulanIni}</div>
        </div>
      </div>

      {/* PANEL PERHATIAN */}
      {(permintaanPending > 0 || expiredBatches.length > 0) && (
        <div
          className="card"
          style={{
            borderLeft: "4px solid var(--danger)",
            background: "#fef3f2",
          }}
        >
          <h3 style={{ fontSize: 14, color: "var(--danger)", marginBottom: 8 }}>
            ⚠ Perlu Perhatian
          </h3>
          <ul
            style={{
              paddingLeft: 20,
              fontSize: 13,
              color: "var(--gray-800)",
              lineHeight: 1.6,
            }}
          >
            {permintaanPending > 0 && (
              <li>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/operator/permintaan");
                  }}
                  style={{
                    color: "var(--danger)",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  {permintaanPending} permintaan kab/kota berstatus pending dan
                  belum ditindaklanjuti
                </a>
              </li>
            )}
            {expiredBatches.length > 0 && (
              <li>
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/operator/karantina");
                  }}
                  style={{
                    color: "var(--danger)",
                    textDecoration: "underline",
                    cursor: "pointer",
                  }}
                >
                  {expiredBatches.length} batch sudah kedaluwarsa dan perlu
                  dicatat pemusnahannya
                </a>
              </li>
            )}
          </ul>
        </div>
      )}

      {/* DIAGRAM OPSI 1: TREN PENERIMAAN VS DISTRIBUSI BULANAN */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            marginBottom: 14,
          }}
        >
          <div>
            <h3 style={{ fontSize: 15, marginBottom: 2 }}>
              Tren Mutasi Obat Masuk (Penerimaan) vs. Keluar (Distribusi) —
              Tahun {currentYear}
            </h3>
            <p style={{ fontSize: 12, color: "var(--gray-600)", margin: 0 }}>
              Total Tahun {currentYear}:{" "}
              <strong style={{ color: "#16a34a" }}>
                +{fmt(monthlyTrend.totalMasukTahun)} unit masuk
              </strong>{" "}
              |{" "}
              <strong style={{ color: "#2563eb" }}>
                -{fmt(monthlyTrend.totalKeluarTahun)} unit distribusi
              </strong>
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {["Semua", "Buffer", "Program"].map((jenis) => (
              <button
                key={jenis}
                className={`btn btn-sm ${chartJenisFilter === jenis ? "btn-primary" : ""}`}
                onClick={() => setChartJenisFilter(jenis)}
              >
                {jenis === "Semua" ? "Semua Obat" : `Obat ${jenis}`}
              </button>
            ))}
          </div>
        </div>

        {/* Legenda & Tooltip Aktif */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            fontSize: 12,
            marginBottom: 10,
            padding: "6px 10px",
            background: "var(--gray-50, #f9fafb)",
            borderRadius: 6,
          }}
        >
          <div style={{ display: "flex", gap: 16 }}>
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  background: "#16a34a",
                  display: "inline-block",
                }}
              />
              Obat Masuk (Penerimaan Selesai)
            </span>
            <span
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  background: "#2563eb",
                  display: "inline-block",
                }}
              />
              Obat Keluar (Distribusi SBBK Terbit)
            </span>
          </div>

          <div style={{ color: "var(--gray-700)", fontWeight: 500 }}>
            {hoveredMonthIdx !== null ? (
              <>
                {monthlyTrend.buckets[hoveredMonthIdx].fullLabel} {currentYear}:{" "}
                <span style={{ color: "#16a34a" }}>
                  Masuk {fmt(monthlyTrend.buckets[hoveredMonthIdx].masuk)}
                </span>{" "}
                •{" "}
                <span style={{ color: "#2563eb" }}>
                  Keluar {fmt(monthlyTrend.buckets[hoveredMonthIdx].keluar)}
                </span>
              </>
            ) : (
              <span style={{ color: "var(--gray-500)" }}>
                Arahkan kursor ke batang bulan untuk melihat rincian unit
              </span>
            )}
          </div>
        </div>

        {/* SVG Grouped Bar Chart */}
        <div style={{ width: "100%", overflowX: "auto" }}>
          <svg
            viewBox="0 0 840 240"
            style={{
              width: "100%",
              minWidth: 620,
              height: "auto",
              display: "block",
            }}
            role="img"
            aria-label="Grafik Batang Penerimaan dan Distribusi Obat per Bulan"
          >
            {/* Garis Grid Horizontal (0%, 25%, 50%, 75%, 100%) */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => {
              const y = 190 - ratio * 160;
              const val = Math.round(monthlyTrend.maxVal * ratio);
              return (
                <g key={i}>
                  <line
                    x1="56"
                    y1={y}
                    x2="825"
                    y2={y}
                    stroke="#e5e7eb"
                    strokeDasharray={ratio === 0 ? "0" : "3 3"}
                  />
                  <text
                    x="50"
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#6b7280"
                  >
                    {fmt(val)}
                  </text>
                </g>
              );
            })}

            {/* Batang per Bulan */}
            {monthlyTrend.buckets.map((b, idx) => {
              const groupWidth = 63;
              const groupX = 64 + idx * groupWidth;
              const barW = 20;

              const hMasuk = (b.masuk / monthlyTrend.maxVal) * 160;
              const hKeluar = (b.keluar / monthlyTrend.maxVal) * 160;
              const isHovered = hoveredMonthIdx === idx;
              const isCurrent = idx + 1 === currentMonth;

              return (
                <g
                  key={b.label}
                  onMouseEnter={() => setHoveredMonthIdx(idx)}
                  onMouseLeave={() => setHoveredMonthIdx(null)}
                  style={{ cursor: "pointer" }}
                >
                  {/* Sorotan kolom bulan */}
                  <rect
                    x={groupX - 4}
                    y="24"
                    width={barW * 2 + 12}
                    height="166"
                    rx="4"
                    fill={
                      isHovered
                        ? "#f3f4f6"
                        : isCurrent
                          ? "#eff6ff"
                          : "transparent"
                    }
                  />

                  {/* Batang Masuk */}
                  <rect
                    x={groupX}
                    y={190 - hMasuk}
                    width={barW}
                    height={Math.max(hMasuk, b.masuk > 0 ? 3 : 0)}
                    rx="3"
                    fill="#16a34a"
                  />

                  {/* Batang Keluar */}
                  <rect
                    x={groupX + barW + 4}
                    y={190 - hKeluar}
                    width={barW}
                    height={Math.max(hKeluar, b.keluar > 0 ? 3 : 0)}
                    rx="3"
                    fill="#2563eb"
                  />

                  {/* Label Bulan */}
                  <text
                    x={groupX + barW + 2}
                    y="208"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isCurrent || isHovered ? "700" : "500"}
                    fill={isCurrent ? "#1d4ed8" : "#374151"}
                  >
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* 2 TABEL SIDE BY SIDE */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(400px, 1fr))",
          gap: "20px",
          marginBottom: "20px",
        }}
      >
        {/* Tabel Stok Menipis */}
        <div className="card" style={{ margin: 0 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <h3 style={{ fontSize: 15 }}>Stok Yang Dibawah Minimum</h3>
            <button
              className="btn btn-sm"
              onClick={() => navigate("/operator/stok")}
            >
              Lihat Semua
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Obat</th>
                  <th>Batch</th>
                  <th style={{ textAlign: "right" }}>Sisa Stok</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {stokMenipisPreview.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state" style={{ padding: 20 }}>
                        Tidak ada stok menipis.
                      </div>
                    </td>
                  </tr>
                ) : (
                  stokMenipisPreview.map((b) => (
                    <tr key={b.id}>
                      <td style={{ fontSize: 12 }}>
                        <strong>
                          {b.obat?.nama || obatMap[b.obatId]?.nama}
                        </strong>
                        <div style={{ fontSize: 11, color: "var(--gray-500)" }}>
                          Total Obat: {fmt(b.totalStokObat)} / Min:{" "}
                          {fmt(
                            b.obat?.stokMin ??
                              obatMap[b.obatId]?.stokMin ??
                              500,
                          )}
                        </div>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        <code>{b.noBatch}</code>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className="badge badge-warning">
                          {fmt(b.stok)}{" "}
                          {b.obat?.satuan || obatMap[b.obatId]?.satuan}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm"
                          onClick={() =>
                            navigate(
                              `/operator/penyesuaian?tab=manual&batchId=${b.id}`,
                            )
                          }
                        >
                          Re-stok
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Tabel Mendekati Kedaluwarsa */}
        <div className="card" style={{ margin: 0 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
            }}
          >
            <h3 style={{ fontSize: 15 }}>Mendekati Kedaluwarsa</h3>
            <button
              className="btn btn-sm"
              onClick={() => navigate("/operator/karantina")}
            >
              Lihat Semua
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Obat</th>
                  <th>Expiry</th>
                  <th style={{ textAlign: "right" }}>Sisa Hari</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {mendekatiExpiryPreview.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state" style={{ padding: 20 }}>
                        Tidak ada obat mendekati kedaluwarsa.
                      </div>
                    </td>
                  </tr>
                ) : (
                  mendekatiExpiryPreview.map((b) => (
                    <tr key={b.id}>
                      <td style={{ fontSize: 12 }}>
                        <strong>
                          {b.obat?.nama || obatMap[b.obatId]?.nama}
                        </strong>
                        <br />
                        <code style={{ fontSize: 11 }}>{b.noBatch}</code>
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {String(b.expiry).slice(0, 10)}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className={`badge ${b.exp.badgeClass}`}>
                          {b.exp.label}
                        </span>
                      </td>
                      <td>
                        <button
                          className="btn btn-sm"
                          onClick={() => navigate("/operator/sbbk/baru")}
                        >
                          Distribusi
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* AKTIVITAS TERAKHIR */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <h3 style={{ fontSize: 15 }}>
            Aktivitas Transaksi Bulan Ini ({labelBulanIni})
          </h3>
          <button
            className="btn btn-sm"
            onClick={() => navigate("/operator/riwayat-transaksi")}
          >
            Buka Riwayat
          </button>
        </div>
        {aktivitasBulanIni.length === 0 ? (
          <div className="empty-state" style={{ padding: 20 }}>
            Belum ada transaksi bulan ini.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Jenis</th>
                  <th>Referensi</th>
                  <th>Obat</th>
                  <th style={{ textAlign: "right" }}>Mutasi</th>
                </tr>
              </thead>
              <tbody>
                {aktivitasBulanIni.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                      {String(r.tanggal).slice(0, 10)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          r.jenis === "Penerimaan"
                            ? "badge-success"
                            : r.jenis === "SBBK"
                              ? "badge-info"
                              : "badge-warning"
                        }`}
                      >
                        {r.jenis}
                      </span>
                    </td>
                    <td>
                      <code>{r.referensi}</code>
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {r.obat?.nama ||
                        obatMap[r.obatId]?.nama ||
                        r.batch?.obat?.nama ||
                        "-"}
                    </td>
                    <td
                      style={{
                        textAlign: "right",
                        fontWeight: "bold",
                        color: r.masuk > 0 ? "var(--success)" : "var(--danger)",
                      }}
                    >
                      {r.masuk > 0 ? `+${fmt(r.masuk)}` : `-${fmt(r.keluar)}`}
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
