import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV } from "../../utils/export";

const PAGE_SIZE = 6;

const formatWaktu = (iso) => {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleString("id-ID", {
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

const getAksiCategory = (aksi = "") => {
  const upper = aksi.toUpperCase();
  if (
    upper.includes("HAPUS") ||
    upper.includes("NONAKTIF") ||
    upper.includes("GAGAL") ||
    upper.includes("TOLAK") ||
    upper.includes("BATAL") ||
    upper.includes("MUSNAH")
  ) {
    return "hapus";
  }
  if (
    upper.includes("TAMBAH") ||
    upper.includes("TERBIT") ||
    upper.includes("BACKUP") ||
    upper.includes("BERHASIL") ||
    upper.includes("CREATE") ||
    upper.includes("SIMPAN") ||
    upper.includes("RESTORE")
  ) {
    return "tambah";
  }
  if (
    upper.includes("UBAH") ||
    upper.includes("EDIT") ||
    upper.includes("UPDATE") ||
    upper.includes("SESUAI") ||
    upper.includes("VERIFIKASI") ||
    upper.includes("PROSES") ||
    upper.includes("SETUJU") ||
    upper.includes("KONFIG")
  ) {
    return "ubah";
  }
  return "lainnya";
};

const getAksiBadge = (aksi = "") => {
  const cat = getAksiCategory(aksi);
  if (cat === "hapus") return "badge-danger";
  if (cat === "tambah") return "badge-success";
  if (cat === "ubah") return "badge-info";
  return "badge-gray";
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

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State Filter
  const [search, setSearch] = useState("");
  const [filterKategoriAksi, setFilterKategoriAksi] = useState("");
  const [filterModul, setFilterModul] = useState("");
  const [filterAksi, setFilterAksi] = useState("");
  const [filterUser, setFilterUser] = useState("");
  const [tanggalAwal, setTanggalAwal] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");

  // State Pagination
  const [page, setPage] = useState(1);

  const fetchLogs = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await api.get("/audit-trail");
      const normalized = (Array.isArray(data) ? data : []).map((a) => ({
        ...a,
        tanggalStr: toLocalDateStr(a.createdAt),
        waktuStr: formatWaktu(a.createdAt),
        usernameStr: a.user?.username || "sistem",
        namaStr: a.user?.nama || "",
        aksiCat: getAksiCategory(a.aksi),
      }));
      setLogs(normalized);
    } catch (err) {
      console.error("[AuditTrail] Gagal memuat log:", err);
      setErrorMsg(err.message || "Gagal memuat data audit trail.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Reset halaman ke 1 saat kriteria filter berubah
  useEffect(() => {
    setPage(1);
  }, [
    search,
    filterKategoriAksi,
    filterModul,
    filterAksi,
    filterUser,
    tanggalAwal,
    tanggalAkhir,
  ]);

  const modulList = useMemo(
    () => [...new Set(logs.map((a) => a.modul).filter(Boolean))].sort(),
    [logs],
  );

  const aksiList = useMemo(
    () => [...new Set(logs.map((a) => a.aksi).filter(Boolean))].sort(),
    [logs],
  );

  const userList = useMemo(() => {
    const map = new Map();
    logs.forEach((a) => {
      if (a.usernameStr && !map.has(a.usernameStr)) {
        map.set(
          a.usernameStr,
          a.namaStr ? `${a.usernameStr} (${a.namaStr})` : a.usernameStr,
        );
      }
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.value.localeCompare(b.value));
  }, [logs]);

  const totalTambah = useMemo(
    () => logs.filter((a) => a.aksiCat === "tambah").length,
    [logs],
  );
  const totalUbah = useMemo(
    () => logs.filter((a) => a.aksiCat === "ubah").length,
    [logs],
  );
  const totalHapus = useMemo(
    () => logs.filter((a) => a.aksiCat === "hapus").length,
    [logs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((a) => {
      const matchSearch =
        !q ||
        a.usernameStr.toLowerCase().includes(q) ||
        a.namaStr.toLowerCase().includes(q) ||
        (a.modul || "").toLowerCase().includes(q) ||
        (a.entitas || "").toLowerCase().includes(q) ||
        (a.aksi || "").toLowerCase().includes(q) ||
        (a.alasan || "").toLowerCase().includes(q);
      const matchKategori =
        !filterKategoriAksi || a.aksiCat === filterKategoriAksi;
      const matchModul = !filterModul || a.modul === filterModul;
      const matchAksi = !filterAksi || a.aksi === filterAksi;
      const matchUser = !filterUser || a.usernameStr === filterUser;
      const matchDateStart = !tanggalAwal || a.tanggalStr >= tanggalAwal;
      const matchDateEnd = !tanggalAkhir || a.tanggalStr <= tanggalAkhir;

      return (
        matchSearch &&
        matchKategori &&
        matchModul &&
        matchAksi &&
        matchUser &&
        matchDateStart &&
        matchDateEnd
      );
    });
  }, [
    logs,
    search,
    filterKategoriAksi,
    filterModul,
    filterAksi,
    filterUser,
    tanggalAwal,
    tanggalAkhir,
  ]);

  // Kalkulasi Pagination (6 data per halaman)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);
  const pageNumbers = getPageNumbers(safePage, totalPages);

  const hasActiveFilter = Boolean(
    search ||
      filterKategoriAksi ||
      filterModul ||
      filterAksi ||
      filterUser ||
      tanggalAwal ||
      tanggalAkhir,
  );

  const resetFilters = () => {
    setSearch("");
    setFilterKategoriAksi("");
    setFilterModul("");
    setFilterAksi("");
    setFilterUser("");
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
      "Modul",
      "Aksi",
      "Entitas",
      "Keterangan",
    ];
    const rows = filtered.map((a, i) => [
      i + 1,
      a.waktuStr,
      a.usernameStr,
      a.namaStr || "-",
      a.modul,
      a.aksi,
      a.entitas || "-",
      a.alasan || "-",
    ]);
    exportCSV(
      `audit-trail-${new Date().toISOString().slice(0, 10)}.csv`,
      headers,
      rows,
    );
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Jejak Audit Sistem (Audit Trail)</h2>
          <p>
            Rekaman permanen setiap aktivitas pengguna dan perubahan data.
            Bersifat read-only.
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
            onClick={fetchLogs}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card accent-slate clickable"
          onClick={resetFilters}
          title="Klik untuk menampilkan seluruh rekaman audit"
          style={
            !hasActiveFilter
              ? { outline: "2px solid var(--primary)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Total Rekaman Audit</div>
          <div className="value">{logs.length.toLocaleString("id-ID")}</div>
          <div className="desc">{modulList.length} modul terpantau</div>
        </div>

        <div
          className="stat-card accent-green clickable"
          onClick={() =>
            setFilterKategoriAksi((prev) => (prev === "tambah" ? "" : "tambah"))
          }
          title="Klik untuk memfilter aktivitas tambah, terbit, atau backup"
          style={
            filterKategoriAksi === "tambah"
              ? { outline: "2px solid var(--success)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Tambah / Terbit</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {totalTambah.toLocaleString("id-ID")}
          </div>
          <div className="desc">Klik untuk filter pembuatan data</div>
        </div>

        <div
          className="stat-card accent-blue clickable"
          onClick={() =>
            setFilterKategoriAksi((prev) => (prev === "ubah" ? "" : "ubah"))
          }
          title="Klik untuk memfilter aktivitas perubahan atau penyesuaian"
          style={
            filterKategoriAksi === "ubah"
              ? { outline: "2px solid var(--info)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Ubah / Penyesuaian</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {totalUbah.toLocaleString("id-ID")}
          </div>
          <div className="desc">Klik untuk filter pembaruan data</div>
        </div>

        <div
          className="stat-card accent-rose clickable"
          onClick={() =>
            setFilterKategoriAksi((prev) => (prev === "hapus" ? "" : "hapus"))
          }
          title="Klik untuk memfilter penghapusan, nonaktif, atau kegagalan"
          style={
            filterKategoriAksi === "hapus"
              ? { outline: "2px solid var(--danger)", outlineOffset: -2 }
              : {}
          }
        >
          <div className="label">Hapus / Penolakan</div>
          <div className="value" style={{ color: "var(--danger)" }}>
            {totalHapus.toLocaleString("id-ID")}
          </div>
          <div className="desc">Klik untuk filter aksi kritis</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="segmented-group">
            {[
              { key: "", label: "Semua Aksi" },
              { key: "tambah", label: "Tambah / Terbit" },
              { key: "ubah", label: "Ubah / Sesuaikan" },
              { key: "hapus", label: "Hapus / Gagal" },
            ].map((kat) => (
              <button
                key={kat.key}
                type="button"
                className={`segmented-btn ${filterKategoriAksi === kat.key ? "active" : ""}`}
                onClick={() => setFilterKategoriAksi(kat.key)}
              >
                {kat.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari user, entitas, aksi, keterangan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 230, flex: "1 1 230px" }}
          />

          <select
            value={filterModul}
            onChange={(e) => setFilterModul(e.target.value)}
          >
            <option value="">Semua Modul</option>
            {modulList.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={filterAksi}
            onChange={(e) => setFilterAksi(e.target.value)}
          >
            <option value="">Semua Jenis Aksi</option>
            {aksiList.map((ax) => (
              <option key={ax} value={ax}>
                {ax}
              </option>
            ))}
          </select>

          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
          >
            <option value="">Semua Pengguna</option>
            {userList.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label}
              </option>
            ))}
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
          <span className="badge badge-gray">{filtered.length} log</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 52 }}>No</th>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Modul</th>
                <th>Aksi</th>
                <th>Entitas</th>
                <th>Keterangan / Alasan</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat log audit trail...</div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada log yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((a, i) => (
                  <tr key={a.id}>
                    <td style={{ color: "var(--gray-500)", fontSize: 12.5 }}>
                      {startIndex + i + 1}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{a.waktuStr}</td>
                    <td>
                      <code>{a.usernameStr}</code>
                      {a.namaStr && (
                        <div className="cell-sub">{a.namaStr}</div>
                      )}
                    </td>
                    <td className="cell-title">{a.modul}</td>
                    <td>
                      <span className={`badge ${getAksiBadge(a.aksi)}`}>
                        {a.aksi}
                      </span>
                    </td>
                    <td>
                      <code>{a.entitas || "-"}</code>
                    </td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {a.alasan || "-"}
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