import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV } from "../../utils/export";

const PAGE_SIZE = 6;

const formatWaktu = (iso) => {
  if (!iso) return "-";
  return new Date(iso).toLocaleString("id-ID", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const toLocalDateStr = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return d.toLocaleDateString("en-CA");
};

const getPageNumbers = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const pages = [1];
  if (currentPage > 3) pages.push("...");
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (currentPage < totalPages - 2) pages.push("...");
  pages.push(totalPages);
  return pages;
};

export default function RiwayatLogin() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State Filter
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterUser, setFilterUser] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [tanggalAwal, setTanggalAwal] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");

  // State Pagination
  const [page, setPage] = useState(1);

  const fetchHistory = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const logs = await api.get("/audit-trail/login-history");
      const mapped = (Array.isArray(logs) ? logs : []).map((l) => ({
        id: l.id,
        tanggalStr: toLocalDateStr(l.createdAt),
        waktu: formatWaktu(l.createdAt),
        username: l.user?.username || l.entitas || "-",
        nama: l.user?.nama || "-",
        role: l.user?.role || "",
        status: l.aksi === "LOGIN_BERHASIL" ? "Berhasil" : "Gagal",
        keterangan: l.alasan || "-",
      }));
      setHistory(mapped);
    } catch (err) {
      console.error("[RiwayatLogin] Gagal memuat riwayat login:", err);
      setErrorMsg(err.message || "Gagal memuat riwayat login.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Reset halaman ke 1 saat kriteria filter berubah
  useEffect(() => {
    setPage(1);
  }, [
    search,
    filterStatus,
    filterUser,
    filterRole,
    tanggalAwal,
    tanggalAkhir,
  ]);

  const userList = useMemo(
    () =>
      [
        ...new Set(
          history.map((h) => h.username).filter((u) => u && u !== "-"),
        ),
      ].sort(),
    [history],
  );

  const roleList = useMemo(
    () =>
      [...new Set(history.map((h) => h.role).filter(Boolean))].sort(),
    [history],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((h) => {
      const matchSearch =
        !q ||
        h.username.toLowerCase().includes(q) ||
        (h.nama || "").toLowerCase().includes(q) ||
        (h.keterangan || "").toLowerCase().includes(q);
      const matchStatus = !filterStatus || h.status === filterStatus;
      const matchUser = !filterUser || h.username === filterUser;
      const matchRole = !filterRole || h.role === filterRole;
      const matchDateStart = !tanggalAwal || h.tanggalStr >= tanggalAwal;
      const matchDateEnd = !tanggalAkhir || h.tanggalStr <= tanggalAkhir;
      return (
        matchSearch &&
        matchStatus &&
        matchUser &&
        matchRole &&
        matchDateStart &&
        matchDateEnd
      );
    });
  }, [
    history,
    search,
    filterStatus,
    filterUser,
    filterRole,
    tanggalAwal,
    tanggalAkhir,
  ]);

  const totalBerhasil = useMemo(
    () => history.filter((h) => h.status === "Berhasil").length,
    [history],
  );
  const totalGagal = useMemo(
    () => history.filter((h) => h.status === "Gagal").length,
    [history],
  );

  // Kalkulasi Pagination (6 data per halaman)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const pageNumbers = getPageNumbers(safePage, totalPages);

  const hasActiveFilter = Boolean(
    search ||
      filterStatus ||
      filterUser ||
      filterRole ||
      tanggalAwal ||
      tanggalAkhir,
  );

  const resetFilters = () => {
    setSearch("");
    setFilterStatus("");
    setFilterUser("");
    setFilterRole("");
    setTanggalAwal("");
    setTanggalAkhir("");
    setPage(1);
  };

  const handleExport = () => {
    if (filtered.length === 0) {
      alert("Tidak ada data untuk diekspor.");
      return;
    }
    const headers = [
      "No",
      "Waktu",
      "Username",
      "Nama",
      "Peran",
      "Status",
      "Keterangan & IP",
    ];
    const rows = filtered.map((h, i) => [
      i + 1,
      h.waktu,
      h.username,
      h.nama,
      h.role || "-",
      h.status,
      h.keterangan,
    ]);
    exportCSV(
      `riwayat-login-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Riwayat Login &amp; Keamanan Akses</h2>
          <p>
            Log percobaan autentikasi pengguna untuk memantau aktivitas akses
            sistem.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleExport}
          disabled={loading || filtered.length === 0}
        >
          Ekspor CSV
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchHistory}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card accent-slate clickable"
          onClick={resetFilters}
          title="Klik untuk menampilkan seluruh log autentikasi"
          style={
            !hasActiveFilter
              ? { outline: "2px solid var(--primary)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Total Percobaan Login</div>
          <div className="value">{history.length.toLocaleString("id-ID")}</div>
          <div className="desc">Seluruh log autentikasi</div>
        </div>
        <div
          className="stat-card accent-green clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "Berhasil" ? "" : "Berhasil"))
          }
          title="Klik untuk memfilter login yang berhasil"
          style={
            filterStatus === "Berhasil"
              ? { outline: "2px solid var(--success)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Login Berhasil</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {totalBerhasil.toLocaleString("id-ID")}
          </div>
          <div className="desc">Klik untuk filter sesi terverifikasi</div>
        </div>
        <div
          className="stat-card accent-rose clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "Gagal" ? "" : "Gagal"))
          }
          title="Klik untuk memfilter percobaan login yang gagal"
          style={
            filterStatus === "Gagal"
              ? { outline: "2px solid var(--danger)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Gagal / Ditolak</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {totalGagal.toLocaleString("id-ID")}
          </div>
          <div className="desc">Klik untuk filter akses ditolak</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="segmented-group">
            {[
              { key: "", label: "Semua Status" },
              { key: "Berhasil", label: "Berhasil" },
              { key: "Gagal", label: "Gagal" },
            ].map((s) => (
              <button
                key={s.key}
                type="button"
                className={`segmented-btn ${filterStatus === s.key ? "active" : ""}`}
                onClick={() => setFilterStatus(s.key)}
              >
                {s.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari username, nama, IP, keterangan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 230, flex: "1 1 230px" }}
          />

          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
          >
            <option value="">Semua Pengguna</option>
            {userList.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          {roleList.length > 0 && (
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
            >
              <option value="">Semua Peran</option>
              {roleList.map((r) => (
                <option key={r} value={r}>
                  {r.toUpperCase()}
                </option>
              ))}
            </select>
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12.5,
              color: "var(--gray-600)",
            }}
          >
            <span>Tanggal:</span>
            <input
              type="date"
              value={tanggalAwal}
              onChange={(e) => setTanggalAwal(e.target.value)}
              title="Tanggal Mulai"
            />
            <span>s/d</span>
            <input
              type="date"
              value={tanggalAkhir}
              onChange={(e) => setTanggalAkhir(e.target.value)}
              title="Tanggal Akhir"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={resetFilters}
            >
              Reset
            </button>
          )}

          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} baris</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 52 }}>No</th>
                <th>Waktu</th>
                <th>Username</th>
                <th>Nama Lengkap</th>
                <th>Status</th>
                <th>Keterangan &amp; Alamat IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">Memuat riwayat login...</div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Tidak ada riwayat login yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((h, i) => (
                  <tr key={h.id}>
                    <td style={{ color: "var(--gray-500)", fontSize: 12.5 }}>
                      {startIndex + i + 1}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{h.waktu}</td>
                    <td>
                      <code>{h.username}</code>
                    </td>
                    <td>
                      <div className="cell-title">{h.nama}</div>
                      {h.role && (
                        <div
                          className="cell-sub"
                          style={{ textTransform: "uppercase" }}
                        >
                          {h.role}
                        </div>
                      )}
                    </td>
                    <td>
                      <span
                        className={`badge ${h.status === "Berhasil" ? "badge-success" : "badge-danger"}`}
                      >
                        {h.status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {h.keterangan}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Kontrol Pagination (6 data per halaman) */}
        {!loading && filtered.length > 0 && (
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
                {Math.min(startIndex + PAGE_SIZE, filtered.length)}
              </strong>{" "}
              dari <strong>{filtered.length}</strong> log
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

              {pageNumbers.map((item, idx) =>
                item === "..." ? (
                  <span
                    key={`ellipsis-${idx}`}
                    style={{ padding: "0 4px", color: "var(--gray-400)" }}
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`btn btn-sm ${item === safePage ? "btn-primary" : ""}`}
                    onClick={() => setPage(item)}
                    style={{ minWidth: 32 }}
                  >
                    {item}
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