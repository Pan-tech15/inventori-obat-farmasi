import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const PAGE_SIZE = 6;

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
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= criticalDays) {
      return {
        status: "normal",
        level: "critical",
        days: d,
        label: `${d} hari lagi`,
        color: "danger",
        badgeClass: "badge-danger",
      };
    }
    if (d <= warningDays) {
      return {
        status: "normal",
        level: "warning",
        days: d,
        label: `${d} hari lagi`,
        color: "warning",
        badgeClass: "badge-warning",
      };
    }
    return {
      status: "normal",
      level: "safe",
      days: d,
      label: `${d} hari lagi`,
      color: "safe",
      badgeClass: "badge-success",
    };
  };
};

export default function KarantinaExpiry() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [thresholds, setThresholds] = useState({ warning: 8, critical: 6 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State filter & pencarian
  const [filterTab, setFilterTab] = useState("warning");
  const [filterJenisExpiry, setFilterJenisExpiry] = useState("");
  const [filterJenis, setFilterJenis] = useState("");
  const [expiryMulai, setExpiryMulai] = useState("");
  const [expiryAkhir, setExpiryAkhir] = useState("");
  const [search, setSearch] = useState("");

  // State pagination
  const [page, setPage] = useState(1);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [resBatch, resKonfig] = await Promise.all([
          api.get("/batch"),
          api.get("/referensi/konfigurasi").catch(() => []),
        ]);

        setData(Array.isArray(resBatch) ? resBatch : []);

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
        console.error("[KarantinaExpiry] Gagal fetch:", err);
        setErrorMsg("Gagal memuat data peringatan kedaluwarsa.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Reset halaman ke 1 saat filter berubah
  useEffect(() => {
    setPage(1);
  }, [
    filterTab,
    filterJenisExpiry,
    filterJenis,
    expiryMulai,
    expiryAkhir,
    search,
  ]);

  const getExpiryInfo = useMemo(
    () => buildExpiryHelper(thresholds.warning, thresholds.critical),
    [thresholds],
  );

  // Batch aktif dengan stok > 0
  const semuaBatch = useMemo(() => {
    return data
      .filter((b) => b.status !== "dimusnahkan" && Number(b.stok || 0) > 0)
      .map((b) => ({
        ...b,
        expiryStr: String(b.expiry || "").slice(0, 10),
        exp: getExpiryInfo(b.expiry),
      }));
  }, [data, getExpiryInfo]);

  // Opsi program spesifik dinamis
  const programOptions = useMemo(() => {
    const setProg = new Set();
    semuaBatch.forEach((b) => {
      if (
        b.obat?.jenis === "Program" &&
        b.obat?.program &&
        b.obat.program !== "Umum"
      ) {
        setProg.add(b.obat.program);
      }
    });
    return Array.from(setProg).sort();
  }, [semuaBatch]);

  // Filter kategori obat (Buffer / Program) diterapkan ke penghitung tab & kartu
  const batchByKategori = useMemo(() => {
    return semuaBatch.filter((b) => {
      const jenis = b.obat?.jenis || "Buffer";
      const program = b.obat?.program || "Umum";
      if (!filterJenis) return true;
      if (filterJenis === "Buffer") return jenis === "Buffer";
      if (filterJenis === "Program") return jenis === "Program";
      if (filterJenis.startsWith("Program:")) {
        return (
          jenis === "Program" &&
          program === filterJenis.slice("Program:".length)
        );
      }
      return true;
    });
  }, [semuaBatch, filterJenis]);

  const peringatan = useMemo(
    () =>
      batchByKategori
        .filter((b) => b.exp.status === "normal" && b.exp.color !== "safe")
        .sort((a, b) => a.exp.days - b.exp.days),
    [batchByKategori],
  );

  const expired = useMemo(
    () =>
      batchByKategori
        .filter((b) => b.exp.status === "expired")
        .sort((a, b) => a.exp.days - b.exp.days),
    [batchByKategori],
  );

  // Handler sinkronisasi tab & dropdown jenis kedaluwarsa
  const handleTabChange = (nextTab) => {
    setFilterTab(nextTab);
    if (nextTab === "expired") {
      setFilterJenisExpiry("expired");
    } else if (filterJenisExpiry === "expired") {
      setFilterJenisExpiry("");
    }
  };

  const handleJenisExpiryChange = (val) => {
    setFilterJenisExpiry(val);
    if (val === "expired") {
      setFilterTab("expired");
    } else if (val === "critical" || val === "warning") {
      setFilterTab("warning");
    }
  };

  const activeData = useMemo(() => {
    const baseList = filterTab === "warning" ? peringatan : expired;
    const q = search.trim().toLowerCase();

    return baseList.filter((b) => {
      // Filter sub-jenis kedaluwarsa (Kritis / Peringatan / Kedaluwarsa)
      if (filterJenisExpiry && b.exp.level !== filterJenisExpiry) {
        return false;
      }

      // Filter rentang tanggal expiry
      if (expiryMulai && b.expiryStr < expiryMulai) return false;
      if (expiryAkhir && b.expiryStr > expiryAkhir) return false;

      // Filter pencarian teks
      if (q) {
        const matchText =
          (b.obat?.nama || "").toLowerCase().includes(q) ||
          (b.obat?.kode || "").toLowerCase().includes(q) ||
          (b.noBatch || "").toLowerCase().includes(q) ||
          (b.pabrik || "").toLowerCase().includes(q);
        if (!matchText) return false;
      }

      return true;
    });
  }, [
    filterTab,
    peringatan,
    expired,
    filterJenisExpiry,
    expiryMulai,
    expiryAkhir,
    search,
  ]);

  // Kalkulasi pagination (6 data per halaman)
  const totalPages = Math.max(1, Math.ceil(activeData.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = activeData.slice(startIndex, startIndex + PAGE_SIZE);

  const unitPeringatan = peringatan.reduce(
    (s, b) => s + Number(b.stok || 0),
    0,
  );
  const unitExpired = expired.reduce((s, b) => s + Number(b.stok || 0), 0);

  const hasActiveFilter = Boolean(
    search || filterJenis || filterJenisExpiry || expiryMulai || expiryAkhir,
  );

  const resetFilters = () => {
    setSearch("");
    setFilterJenis("");
    setFilterJenisExpiry("");
    setExpiryMulai("");
    setExpiryAkhir("");
    setPage(1);
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat pemantauan kedaluwarsa...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Peringatan Kedaluwarsa &amp; Karantina</h2>
          <p>
            Pemantauan batch mendekati masa kedaluwarsa (≤ {thresholds.warning}{" "}
            bulan) untuk prioritas FEFO dan karantina obat kedaluwarsa.
          </p>
        </div>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="stat-grid">
        <div
          className="stat-card accent-amber clickable"
          onClick={() => handleTabChange("warning")}
          title="Klik untuk melihat batch mendekati kedaluwarsa"
          style={
            filterTab === "warning"
              ? { outline: "2px solid var(--warning)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Mendekati Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {peringatan.length}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Batch
            </span>
          </div>
          <div className="desc">
            {fmt(unitPeringatan)} unit stok fisik perlu prioritas distribusi
            FEFO
          </div>
        </div>

        <div
          className="stat-card accent-rose clickable"
          onClick={() => handleTabChange("expired")}
          title="Klik untuk melihat batch sudah kedaluwarsa"
          style={
            filterTab === "expired"
              ? { outline: "2px solid var(--danger)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Sudah Kedaluwarsa</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {expired.length}{" "}
            <span
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: "var(--gray-500)",
              }}
            >
              Batch
            </span>
          </div>
          <div className="desc">
            {fmt(unitExpired)} unit stok fisik perlu karantina &amp; pemusnahan
          </div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="segmented-group">
            <button
              type="button"
              className={`segmented-btn ${filterTab === "warning" ? "active" : ""}`}
              onClick={() => handleTabChange("warning")}
            >
              Mendekati Kedaluwarsa ({peringatan.length})
            </button>
            <button
              type="button"
              className={`segmented-btn ${filterTab === "expired" ? "active" : ""}`}
              onClick={() => handleTabChange("expired")}
            >
              Sudah Kedaluwarsa ({expired.length})
            </button>
          </div>

          <input
            placeholder="Cari nama obat, nomor batch, atau pabrik..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220, flex: "1 1 220px" }}
          />

          <select
            value={filterJenisExpiry}
            onChange={(e) => handleJenisExpiryChange(e.target.value)}
          >
            <option value="">Semua Jenis Kedaluwarsa</option>
            <option value="critical">
              Kritis (≤ {thresholds.critical} Bulan)
            </option>
            <option value="warning">
              Peringatan ({thresholds.critical + 1}–{thresholds.warning} Bulan)
            </option>
            <option value="expired">Sudah Kedaluwarsa</option>
          </select>

          <select
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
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
          <span className="badge badge-gray">{activeData.length} batch</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat &amp; Kategori</th>
                <th>No. Batch</th>
                <th>Tanggal Expiry</th>
                <th>Sisa Waktu</th>
                <th style={{ textAlign: "right" }}>Stok Fisik</th>
                <th style={{ textAlign: "right" }}>Harga Satuan</th>
                <th style={{ textAlign: "right" }}>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada batch yang sesuai dengan filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="cell-title">{b.obat?.nama}</div>
                      <div className="cell-sub">
                        <span
                          className={`badge ${b.obat?.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                          style={{ fontSize: 10 }}
                        >
                          {b.obat?.jenis === "Program"
                            ? `Program: ${b.obat.program}`
                            : "Buffer"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <code>{b.noBatch}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{b.expiryStr}</td>
                    <td>
                      <span className={`badge ${b.exp.badgeClass}`}>
                        {b.exp.label}
                      </span>
                    </td>
                    <td className="num-col">
                      <strong>{fmt(b.stok)}</strong>{" "}
                      <span
                        style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                      >
                        {b.obat?.satuan}
                      </span>
                    </td>
                    <td className="num-col" style={{ whiteSpace: "nowrap" }}>
                      {rupiah(b.hargaSatuan)}
                    </td>
                    <td className="num-col" style={{ whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        {b.exp.status === "expired" ? (
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              navigate(
                                `/operator/penyesuaian?tab=manual&batchId=${b.id}&kategori=Kedaluwarsa`,
                              )
                            }
                          >
                            Catat Pemusnahan
                          </button>
                        ) : (
                          <button
                            className="btn btn-sm btn-primary"
                            onClick={() => navigate(`/operator/sbbk/baru`)}
                          >
                            Distribusikan
                          </button>
                        )}
                        <button
                          className="btn btn-sm"
                          onClick={() =>
                            navigate(`/operator/kartu-stok?batch=${b.id}`)
                          }
                        >
                          Kartu Stok
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Kontrol Pagination (6 data per halaman) */}
        {activeData.length > 0 && (
          <div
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
                {Math.min(startIndex + PAGE_SIZE, activeData.length)}
              </strong>{" "}
              dari <strong>{activeData.length}</strong> batch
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
