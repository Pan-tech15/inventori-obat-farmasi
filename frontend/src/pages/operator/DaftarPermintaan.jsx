import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const PAGE_SIZE = 6;

const STATUS_LABEL = {
  pending: "Menunggu",
  diproses: "Diproses",
  selesai: "Selesai",
};
const STATUS_CLASS = {
  pending: "badge-warning",
  diproses: "badge-info",
  selesai: "badge-success",
};

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function DaftarPermintaanOperator() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // State filter & pencarian
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterJenisObat, setFilterJenisObat] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");

  // State pagination & expand ringkasan item per baris
  const [page, setPage] = useState(1);
  const [expandedRows, setExpandedRows] = useState({});

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const result = await api.get("/permintaan");
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error("[DaftarPermintaanOperator] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat daftar permintaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Reset halaman ke 1 setiap kali kriteria filter berubah
  useEffect(() => {
    setPage(1);
  }, [search, filterStatus, filterJenisObat, tanggalMulai, tanggalAkhir]);

  // Opsi filter jenis & program spesifik dinamis dari item obat di seluruh permintaan
  const jenisObatOptions = useMemo(() => {
    const programSet = new Set();
    data.forEach((p) => {
      (p.items || []).forEach((it) => {
        const jenis = it.obat?.jenis || "Buffer";
        const program = it.obat?.program;
        if (jenis === "Program" && program && program !== "Umum") {
          programSet.add(program);
        }
      });
    });

    return [
      { value: "Buffer", label: "Mengandung Obat Buffer" },
      { value: "Program", label: "Mengandung Obat Program" },
      ...Array.from(programSet)
        .sort()
        .map((prog) => ({
          value: `Program:${prog}`,
          label: `Program: ${prog}`,
        })),
    ];
  }, [data]);

  // Helper untuk mengecek apakah sebuah item obat cocok dengan filter jenis/pencarian obat
  const isItemMatching = (item, queryLower, jenisFilter) => {
    const nama = (item.obat?.nama || "").toLowerCase();
    const kode = (item.obat?.kode || "").toLowerCase();
    const jenis = item.obat?.jenis || "Buffer";
    const program = item.obat?.program || "Umum";

    let matchJenis = true;
    if (jenisFilter === "Buffer") {
      matchJenis = jenis === "Buffer";
    } else if (jenisFilter === "Program") {
      matchJenis = jenis === "Program";
    } else if (jenisFilter.startsWith("Program:")) {
      const targetProg = jenisFilter.slice("Program:".length);
      matchJenis = jenis === "Program" && program === targetProg;
    }

    const matchText =
      !queryLower ||
      nama.includes(queryLower) ||
      kode.includes(queryLower) ||
      program.toLowerCase().includes(queryLower);

    return matchJenis && matchText;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return data
      .filter((p) => !filterStatus || p.status === filterStatus)
      .filter((p) => {
        const tgl = String(p.tanggal || "").slice(0, 10);
        if (tanggalMulai && tgl < tanggalMulai) return false;
        if (tanggalAkhir && tgl > tanggalAkhir) return false;
        return true;
      })
      .filter((p) => {
        if (!filterJenisObat) return true;
        return (p.items || []).some((it) =>
          isItemMatching(it, "", filterJenisObat),
        );
      })
      .filter((p) => {
        if (!q) return true;
        const matchHeader =
          (p.nomorSurat || "").toLowerCase().includes(q) ||
          (p.kabKota || "").toLowerCase().includes(q);
        const matchObat = (p.items || []).some((it) =>
          isItemMatching(it, q, ""),
        );
        return matchHeader || matchObat;
      })
      .sort((a, b) => {
        if (a.status === "pending" && b.status !== "pending") return -1;
        if (a.status !== "pending" && b.status === "pending") return 1;
        return new Date(b.tanggal) - new Date(a.tanggal);
      });
  }, [data, filterStatus, filterJenisObat, tanggalMulai, tanggalAkhir, search]);

  // Kalkulasi pagination (6 data per halaman)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const hasActiveFilter = Boolean(
    search || filterStatus || filterJenisObat || tanggalMulai || tanggalAkhir,
  );

  const resetFilters = () => {
    setSearch("");
    setFilterStatus("");
    setFilterJenisObat("");
    setTanggalMulai("");
    setTanggalAkhir("");
    setPage(1);
  };

  const toggleExpandRow = (id) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pendingCount = data.filter((p) => p.status === "pending").length;
  const diprosesCount = data.filter((p) => p.status === "diproses").length;
  const selesaiCount = data.filter((p) => p.status === "selesai").length;

  const qLower = search.trim().toLowerCase();
  const isFilteringObat = Boolean(qLower || filterJenisObat);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Permintaan Kab/Kota</h2>
          <p>
            Tinjau pengajuan kebutuhan obat dari Instalasi Farmasi
            Kabupaten/Kota dan terbitkan SBBK.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchData}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="stat-grid">
        <div
          className="stat-card accent-amber clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "pending" ? "" : "pending"))
          }
          title="Klik untuk memfilter status Menunggu"
        >
          <div className="label">Menunggu Verifikasi</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {pendingCount}
          </div>
          <div className="desc">Prioritas tinjauan operator</div>
        </div>
        <div
          className="stat-card accent-blue clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "diproses" ? "" : "diproses"))
          }
          title="Klik untuk memfilter status Diproses"
        >
          <div className="label">Sedang Diproses</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {diprosesCount}
          </div>
          <div className="desc">Dalam penyusunan draft SBBK</div>
        </div>
        <div
          className="stat-card accent-green clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "selesai" ? "" : "selesai"))
          }
          title="Klik untuk memfilter status Selesai"
        >
          <div className="label">Selesai Terlayani</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {selesaiCount}
          </div>
          <div className="desc">SBBK telah diterbitkan</div>
        </div>
        <div
          className="stat-card accent-slate clickable"
          onClick={() => setFilterStatus("")}
          title="Tampilkan semua status"
        >
          <div className="label">Total Permintaan</div>
          <div className="value">{data.length}</div>
          <div className="desc">Seluruh dokumen masuk</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ flexWrap: "wrap", gap: 8 }}>
          <input
            placeholder="Cari surat, Kab/Kota, atau nama/kode obat..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 250, flex: "1 1 250px" }}
          />

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="pending">Menunggu</option>
            <option value="diproses">Diproses</option>
            <option value="selesai">Selesai</option>
          </select>

          <select
            value={filterJenisObat}
            onChange={(e) => setFilterJenisObat(e.target.value)}
          >
            <option value="">Semua Jenis Obat</option>
            {jenisObatOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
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
            <span>Tgl:</span>
            <input
              type="date"
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
              title="Dari Tanggal"
            />
            <span>s/d</span>
            <input
              type="date"
              value={tanggalAkhir}
              onChange={(e) => setTanggalAkhir(e.target.value)}
              title="Sampai Tanggal"
            />
          </div>

          {hasActiveFilter && (
            <button type="button" className="btn btn-sm" onClick={resetFilters}>
              Reset
            </button>
          )}

          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} permintaan</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor Surat</th>
                <th>Tanggal</th>
                <th>Instansi Kab/Kota</th>
                <th>Kandungan Obat &amp; Kategori</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Memuat daftar permintaan...
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Tidak ada permintaan yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((p) => {
                  const items = p.items || [];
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

                  // Urutkan item yang cocok dengan pencarian/filter ke posisi paling depan
                  const sortedItems = [...items].sort((a, b) => {
                    const aHit =
                      isFilteringObat &&
                      isItemMatching(a, qLower, filterJenisObat);
                    const bHit =
                      isFilteringObat &&
                      isItemMatching(b, qLower, filterJenisObat);
                    return Number(bHit) - Number(aHit);
                  });

                  const isExpanded = Boolean(expandedRows[p.id]);
                  const visibleItems = isExpanded
                    ? sortedItems
                    : sortedItems.slice(0, 2);
                  const hiddenCount = sortedItems.length - visibleItems.length;

                  return (
                    <tr
                      key={p.id}
                      style={
                        p.status === "pending"
                          ? { background: "var(--warning-bg)" }
                          : {}
                      }
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        <code>{p.nomorSurat}</code>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {String(p.tanggal || "").slice(0, 10)}
                      </td>
                      <td className="cell-title">{p.kabKota}</td>
                      <td style={{ maxWidth: 340 }}>
                        {/* Ringkasan Kategori (Buffer / Program Spesifik) */}
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 4,
                            marginBottom: items.length > 0 ? 6 : 0,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 600,
                              color: "var(--gray-600)",
                              marginRight: 2,
                            }}
                          >
                            {items.length} item:
                          </span>
                          {hasBuffer && (
                            <span
                              className="badge badge-warning"
                              style={{ fontSize: 10.5, padding: "1px 6px" }}
                            >
                              Buffer
                            </span>
                          )}
                          {programList.map((prog) => (
                            <span
                              key={prog}
                              className="badge badge-info"
                              style={{ fontSize: 10.5, padding: "1px 6px" }}
                            >
                              {prog === "Umum" ? "Program" : `Program: ${prog}`}
                            </span>
                          ))}
                        </div>

                        {/* Daftar obat spesifik + sorotan jika dicari/difilter */}
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: 4,
                            alignItems: "center",
                          }}
                        >
                          {visibleItems.map((it) => {
                            const highlighted =
                              isFilteringObat &&
                              isItemMatching(it, qLower, filterJenisObat);
                            return (
                              <span
                                key={it.id}
                                style={{
                                  fontSize: 11.5,
                                  padding: "2px 7px",
                                  borderRadius: 4,
                                  background: highlighted
                                    ? "var(--primary-light)"
                                    : "var(--gray-100)",
                                  border: highlighted
                                    ? "1px solid var(--primary)"
                                    : "1px solid var(--gray-200)",
                                  color: highlighted
                                    ? "var(--primary-dark)"
                                    : "var(--gray-700)",
                                  fontWeight: highlighted ? 600 : 400,
                                }}
                              >
                                {it.obat?.nama || "-"} ({fmt(it.jumlahDiminta)}{" "}
                                {it.obat?.satuan || ""})
                              </span>
                            );
                          })}

                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpandRow(p.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "var(--primary)",
                                fontSize: 11.5,
                                fontWeight: 600,
                                cursor: "pointer",
                                padding: "2px 4px",
                              }}
                            >
                              +{hiddenCount} lainnya
                            </button>
                          )}

                          {isExpanded && sortedItems.length > 2 && (
                            <button
                              type="button"
                              onClick={() => toggleExpandRow(p.id)}
                              style={{
                                background: "none",
                                border: "none",
                                color: "var(--gray-500)",
                                fontSize: 11.5,
                                cursor: "pointer",
                                padding: "2px 4px",
                              }}
                            >
                              Ringkas
                            </button>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge ${STATUS_CLASS[p.status] || "badge-gray"}`}
                        >
                          {STATUS_LABEL[p.status] || p.status}
                        </span>
                      </td>
                      <td className="num-col" style={{ whiteSpace: "nowrap" }}>
                        <button
                          className={`btn btn-sm ${p.status === "pending" ? "btn-primary" : ""}`}
                          onClick={() =>
                            navigate(`/operator/permintaan/${p.id}`)
                          }
                        >
                          {p.status === "pending"
                            ? "Tinjau & Proses"
                            : "Lihat Detail"}
                        </button>
                      </td>
                    </tr>
                  );
                })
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
              dari <strong>{filtered.length}</strong> permintaan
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
