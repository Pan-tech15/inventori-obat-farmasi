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
  if (d < 0)
    return {
      status: "expired",
      label: "Kedaluwarsa",
      color: "danger",
      badgeClass: "badge-danger",
    };
  if (d <= 180)
    return {
      status: "normal",
      label: `${d} Hari`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  if (d <= 240)
    return {
      status: "normal",
      label: `${d} Hari`,
      color: "warning",
      badgeClass: "badge-warning",
    };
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
        console.error("[OperatorDashboard] Gagal memuat data beranda:", err);
        setErrorMsg(
          err?.message || "Gagal memuat data beranda. Periksa koneksi backend.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  const obatMap = useMemo(() => {
    const map = {};
    dataObat.forEach((o) => {
      map[o.id] = o;
    });
    return map;
  }, [dataObat]);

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

  const statBuffer = useMemo(() => {
    const macam = dataObat.filter((o) => o.jenis === "Buffer").length;
    const batches = activeBatches.filter((b) => b.jenisObat === "Buffer");
    const sudahExp = batches.filter((b) => b.exp.status === "expired").length;
    const hampirExp = batches.filter(
      (b) => b.exp.status === "normal" && b.exp.color !== "safe",
    ).length;
    return { macam, totalExp: sudahExp + hampirExp, sudahExp, hampirExp };
  }, [dataObat, activeBatches]);

  const statProgram = useMemo(() => {
    const macam = dataObat.filter((o) => o.jenis === "Program").length;
    const batches = activeBatches.filter((b) => b.jenisObat === "Program");
    const sudahExp = batches.filter((b) => b.exp.status === "expired").length;
    const hampirExp = batches.filter(
      (b) => b.exp.status === "normal" && b.exp.color !== "safe",
    ).length;
    return { macam, totalExp: sudahExp + hampirExp, sudahExp, hampirExp };
  }, [dataObat, activeBatches]);

  const jumlahIfkAktif = useMemo(
    () =>
      dataUsers.filter(
        (u) =>
          String(u.role || "").toLowerCase() === "kab/kota" &&
          String(u.status || "").toLowerCase() === "aktif",
      ).length,
    [dataUsers],
  );

  const jumlahPenerimaanBulanIni = useMemo(
    () =>
      dataPenerimaan.filter(
        (p) =>
          p.status === "selesai" &&
          isSameMonth(p.tanggal, currentMonth, currentYear),
      ).length,
    [dataPenerimaan, currentMonth, currentYear],
  );

  const jumlahPermintaanSelesaiBulanIni = useMemo(
    () =>
      dataPermintaan.filter(
        (p) =>
          p.status === "selesai" &&
          isSameMonth(p.tanggal, currentMonth, currentYear),
      ).length,
    [dataPermintaan, currentMonth, currentYear],
  );

  const jumlahDistribusiBulanIni = useMemo(
    () =>
      dataSBBK.filter(
        (s) =>
          s.status === "terbit" &&
          isSameMonth(s.tanggal, currentMonth, currentYear),
      ).length,
    [dataSBBK, currentMonth, currentYear],
  );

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

      if (t.jenis === "Penerimaan") bucket.masuk += Number(t.masuk || 0);
      else if (t.jenis === "SBBK") bucket.keluar += Number(t.keluar || 0);
    });

    const maxVal = Math.max(
      10,
      ...buckets.map((b) => Math.max(b.masuk, b.keluar)),
    );
    const totalMasukTahun = buckets.reduce((acc, b) => acc + b.masuk, 0);
    const totalKeluarTahun = buckets.reduce((acc, b) => acc + b.keluar, 0);

    return { buckets, maxVal, totalMasukTahun, totalKeluarTahun };
  }, [dataTransaksi, currentYear, chartJenisFilter, obatMap]);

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
      if (oId != null)
        totalPerObat[oId] = (totalPerObat[oId] || 0) + Number(b.stok || 0);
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
        <div className="empty-state">Memuat data beranda operasional...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Beranda Operasional</h2>
          <p>
            Selamat datang, <strong>{session.nama || "Operator"}</strong> —
            ringkasan persediaan &amp; transaksi bulan {labelBulanIni}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            className="btn btn-primary"
            onClick={() => navigate("/operator/penerimaan/baru")}
          >
            + Catat Penerimaan
          </button>
          <button
            className="btn"
            onClick={() => navigate("/operator/sbbk/baru")}
          >
            + Buat Distribusi SBBK
          </button>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      {/* 6 KARTU RINGKASAN KPI */}
      <div
        className="stat-grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}
      >
        <div
          className="stat-card accent-teal clickable"
          onClick={() => navigate("/operator/stok")}
          title="Klik untuk melihat master & stok obat"
        >
          <div className="label">Obat Buffer</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {statBuffer.macam}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Macam
            </span>
          </div>
          <div className="desc">
            Risiko Expiry:{" "}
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

        <div
          className="stat-card accent-blue clickable"
          onClick={() => navigate("/operator/stok")}
          title="Klik untuk melihat master & stok obat"
        >
          <div className="label">Obat Program</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {statProgram.macam}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Macam
            </span>
          </div>
          <div className="desc">
            Risiko Expiry:{" "}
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

        <div className="stat-card accent-slate">
          <div className="label">IFK Kab/Kota Aktif</div>
          <div className="value">{jumlahIfkAktif}</div>
          <div className="desc">Instansi Kab/Kota dengan akun aktif</div>
        </div>

        <div
          className="stat-card accent-green clickable"
          onClick={() => navigate("/operator/penerimaan")}
          title="Klik untuk membuka daftar penerimaan"
        >
          <div className="label">Penerimaan Bulan Ini</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {jumlahPenerimaanBulanIni}
          </div>
          <div className="desc">Status selesai — {labelBulanIni}</div>
        </div>

        <div
          className="stat-card accent-amber clickable"
          onClick={() => navigate("/operator/permintaan")}
          title="Klik untuk membuka daftar permintaan"
        >
          <div className="label">Permintaan Terlayani</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {jumlahPermintaanSelesaiBulanIni}
          </div>
          <div className="desc">Status selesai — {labelBulanIni}</div>
        </div>

        <div
          className="stat-card accent-teal clickable"
          onClick={() => navigate("/operator/sbbk")}
          title="Klik untuk membuka daftar distribusi SBBK"
        >
          <div className="label">Distribusi SBBK</div>
          <div className="value">{jumlahDistribusiBulanIni}</div>
          <div className="desc">SBBK terbit — {labelBulanIni}</div>
        </div>
      </div>

      {/* PANEL PERHATIAN */}
      {(permintaanPending > 0 || expiredBatches.length > 0) && (
        <div className="alert-card">
          <div className="alert-card-title">
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Tindakan Prioritas Diperlukan
          </div>
          <ul>
            {permintaanPending > 0 && (
              <li>
                <a
                  href="#permintaan"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/operator/permintaan");
                  }}
                >
                  {permintaanPending} permintaan Kab/Kota berstatus pending
                </a>{" "}
                dan menunggu verifikasi operator.
              </li>
            )}
            {expiredBatches.length > 0 && (
              <li>
                <a
                  href="#karantina"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/operator/karantina");
                  }}
                >
                  {expiredBatches.length} batch telah melewati tanggal
                  kedaluwarsa
                </a>{" "}
                dan perlu segera diproses pemusnahannya.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* DIAGRAM TREN MUTASI BULANAN */}
      <div className="card">
        <div className="card-header">
          <div>
            <h3>
              Tren Mutasi Obat Masuk vs. Distribusi Keluar — Tahun {currentYear}
            </h3>
            <p>
              Akumulasi {currentYear}:{" "}
              <strong style={{ color: "var(--success)" }}>
                +{fmt(monthlyTrend.totalMasukTahun)} unit masuk
              </strong>{" "}
              ·{" "}
              <strong style={{ color: "var(--info)" }}>
                -{fmt(monthlyTrend.totalKeluarTahun)} unit distribusi
              </strong>
            </p>
          </div>

          <div className="segmented-group">
            {["Semua", "Buffer", "Program"].map((jenis) => (
              <button
                key={jenis}
                type="button"
                className={`segmented-btn ${chartJenisFilter === jenis ? "active" : ""}`}
                onClick={() => setChartJenisFilter(jenis)}
              >
                {jenis === "Semua" ? "Semua Obat" : `Obat ${jenis}`}
              </button>
            ))}
          </div>
        </div>

        {/* Legenda & Hover Info */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
            fontSize: 12,
            marginBottom: 12,
            padding: "8px 12px",
            background: "var(--gray-50)",
            border: "1px solid var(--gray-200)",
            borderRadius: 8,
          }}
        >
          <div style={{ display: "flex", gap: 18 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  background: "#059669",
                  display: "inline-block",
                }}
              />
              Obat Masuk (Penerimaan Selesai)
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                fontWeight: 500,
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 3,
                  background: "#0284c7",
                  display: "inline-block",
                }}
              />
              Obat Keluar (SBBK Terbit)
            </span>
          </div>

          <div style={{ color: "var(--gray-700)", fontWeight: 600 }}>
            {hoveredMonthIdx !== null ? (
              <>
                {monthlyTrend.buckets[hoveredMonthIdx].fullLabel} {currentYear}:{" "}
                <span style={{ color: "var(--success)" }}>
                  Masuk {fmt(monthlyTrend.buckets[hoveredMonthIdx].masuk)}
                </span>{" "}
                ·{" "}
                <span style={{ color: "var(--info)" }}>
                  Keluar {fmt(monthlyTrend.buckets[hoveredMonthIdx].keluar)}
                </span>
              </>
            ) : (
              <span style={{ color: "var(--gray-400)", fontWeight: 500 }}>
                Sorot batang bulan untuk melihat rincian jumlah unit
              </span>
            )}
          </div>
        </div>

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
                    stroke="#e2e8f0"
                    strokeDasharray={ratio === 0 ? "0" : "3 3"}
                  />
                  <text
                    x="50"
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10"
                    fill="#64748b"
                  >
                    {fmt(val)}
                  </text>
                </g>
              );
            })}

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
                  <rect
                    x={groupX - 4}
                    y="24"
                    width={barW * 2 + 12}
                    height="166"
                    rx="6"
                    fill={
                      isHovered
                        ? "#f1f5f9"
                        : isCurrent
                          ? "#f0fdfa"
                          : "transparent"
                    }
                  />
                  <rect
                    x={groupX}
                    y={190 - hMasuk}
                    width={barW}
                    height={Math.max(hMasuk, b.masuk > 0 ? 3 : 0)}
                    rx="3"
                    fill="#059669"
                  />
                  <rect
                    x={groupX + barW + 4}
                    y={190 - hKeluar}
                    width={barW}
                    height={Math.max(hKeluar, b.keluar > 0 ? 3 : 0)}
                    rx="3"
                    fill="#0284c7"
                  />
                  <text
                    x={groupX + barW + 2}
                    y="209"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={isCurrent || isHovered ? "700" : "500"}
                    fill={isCurrent ? "#0f766e" : "#475569"}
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
      <div className="dashboard-split">
        <div className="card" style={{ margin: 0 }}>
          <div className="card-header">
            <div>
              <h3>Stok di Bawah Batas Minimum</h3>
              <p>Batch aktif dengan total stok obat di bawah ambang aman</p>
            </div>
            <button
              className="btn btn-sm"
              onClick={() => navigate("/operator/stok")}
            >
              Semua Stok
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Obat</th>
                  <th>Batch</th>
                  <th style={{ textAlign: "right" }}>Sisa Stok</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {stokMenipisPreview.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state" style={{ padding: 24 }}>
                        Seluruh stok obat berada di atas batas minimum.
                      </div>
                    </td>
                  </tr>
                ) : (
                  stokMenipisPreview.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="cell-title">
                          {b.obat?.nama || obatMap[b.obatId]?.nama}
                        </div>
                        <div className="cell-sub">
                          Total: {fmt(b.totalStokObat)} / Min:{" "}
                          {fmt(
                            b.obat?.stokMin ??
                              obatMap[b.obatId]?.stokMin ??
                              500,
                          )}
                        </div>
                      </td>
                      <td>
                        <code>{b.noBatch}</code>
                      </td>
                      <td className="num-col">
                        <span className="badge badge-warning">
                          {fmt(b.stok)}{" "}
                          {b.obat?.satuan || obatMap[b.obatId]?.satuan}
                        </span>
                      </td>
                      <td className="num-col">
                        <button
                          className="btn btn-sm"
                          onClick={() =>
                            navigate(
                              `/operator/penyesuaian?tab=manual&batchId=${b.id}`,
                            )
                          }
                        >
                          Sesuaikan
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ margin: 0 }}>
          <div className="card-header">
            <div>
              <h3>Mendekati Tanggal Kedaluwarsa</h3>
              <p>Prioritas pengeluaran FEFO (≤ 8 bulan sebelum kedaluwarsa)</p>
            </div>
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
                  <th>Obat &amp; Batch</th>
                  <th>Expiry</th>
                  <th style={{ textAlign: "right" }}>Sisa Waktu</th>
                  <th style={{ textAlign: "right" }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {mendekatiExpiryPreview.length === 0 ? (
                  <tr>
                    <td colSpan={4}>
                      <div className="empty-state" style={{ padding: 24 }}>
                        Tidak ada batch yang mendekati kedaluwarsa.
                      </div>
                    </td>
                  </tr>
                ) : (
                  mendekatiExpiryPreview.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <div className="cell-title">
                          {b.obat?.nama || obatMap[b.obatId]?.nama}
                        </div>
                        <div className="cell-sub">
                          <code>{b.noBatch}</code>
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {String(b.expiry).slice(0, 10)}
                      </td>
                      <td className="num-col">
                        <span className={`badge ${b.exp.badgeClass}`}>
                          {b.exp.label}
                        </span>
                      </td>
                      <td className="num-col">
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
        <div className="card-header">
          <div>
            <h3>Aktivitas Transaksi Terbaru ({labelBulanIni})</h3>
            <p>5 mutasi kartu stok terakhir pada bulan berjalan</p>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => navigate("/operator/riwayat-transaksi")}
          >
            Riwayat Lengkap
          </button>
        </div>
        {aktivitasBulanIni.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            Belum ada transaksi tercatat bulan ini.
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
                  <th style={{ textAlign: "right" }}>Mutasi Unit</th>
                </tr>
              </thead>
              <tbody>
                {aktivitasBulanIni.map((r) => (
                  <tr key={r.id}>
                    <td style={{ whiteSpace: "nowrap" }}>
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
                    <td className="cell-title">
                      {r.obat?.nama ||
                        obatMap[r.obatId]?.nama ||
                        r.batch?.obat?.nama ||
                        "-"}
                    </td>
                    <td
                      className="num-col"
                      style={{
                        fontWeight: 700,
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
