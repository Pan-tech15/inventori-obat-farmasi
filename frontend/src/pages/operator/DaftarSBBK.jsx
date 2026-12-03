import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const PAGE_SIZE = 6;

const STATUS_LABEL = { draft: "Draft", terbit: "Terbit" };
const STATUS_CLASS = { draft: "badge-warning", terbit: "badge-success" };

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function DaftarSBBK() {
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
      const result = await api.get("/sbbk");
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error("[DaftarSBBK] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat daftar SBBK.");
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

  const handleHapusDraft = async (id, nomor) => {
    if (
      !confirm(
        `Hapus draft ${nomor}? Permintaan terkait akan kembali ke status Menunggu.`,
      )
    ) {
      return;
    }
    try {
      await api.delete(`/sbbk/${id}`);
      alert("Draft berhasil dihapus.");
      fetchData();
    } catch (err) {
      console.error("[DaftarSBBK] Gagal hapus:", err);
      alert(`Gagal menghapus draft:\n${err.message}`);
    }
  };

  // Opsi filter jenis & program spesifik dinamis dari item SBBK
  const jenisObatOptions = useMemo(() => {
    const programSet = new Set();
    data.forEach((s) => {
      (s.items || []).forEach((it) => {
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

  // Helper untuk mengecek kecocokan item obat/batch dengan pencarian & filter jenis
  const isItemMatching = (item, queryLower, jenisFilter) => {
    const nama = (item.obat?.nama || "").toLowerCase();
    const kode = (item.obat?.kode || "").toLowerCase();
    const noBatch = (item.batch?.noBatch || "").toLowerCase();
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
      noBatch.includes(queryLower) ||
      program.toLowerCase().includes(queryLower);

    return matchJenis && matchText;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return data
      .filter((s) => !filterStatus || s.status === filterStatus)
      .filter((s) => {
        const tgl = String(s.tanggal || "").slice(0, 10);
        if (tanggalMulai && tgl < tanggalMulai) return false;
        if (tanggalAkhir && tgl > tanggalAkhir) return false;
        return true;
      })
      .filter((s) => {
        if (!filterJenisObat) return true;
        return (s.items || []).some((it) =>
          isItemMatching(it, "", filterJenisObat),
        );
      })
      .filter((s) => {
        if (!q) return true;
        const matchHeader =
          (s.nomor || "").toLowerCase().includes(q) ||
          (s.ifk || "").toLowerCase().includes(q) ||
          (s.permintaan?.nomorSurat || "").toLowerCase().includes(q);
        const matchObat = (s.items || []).some((it) =>
          isItemMatching(it, q, ""),
        );
        return matchHeader || matchObat;
      })
      .sort((a, b) => {
        if (a.status === "draft" && b.status !== "draft") return -1;
        if (a.status !== "draft" && b.status === "draft") return 1;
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

  const draftCount = data.filter((s) => s.status === "draft").length;
  const terbitCount = data.filter((s) => s.status === "terbit").length;

  const qLower = search.trim().toLowerCase();
  const isFilteringObat = Boolean(qLower || filterJenisObat);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>SBBK / Distribusi Obat</h2>
          <p>
            Pengelolaan Surat Bukti Barang Keluar ke Instalasi Farmasi Kab/Kota.
            Draft dapat dilanjutkan; SBBK terbit bersifat permanen.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/operator/sbbk/baru")}
        >
          + Buat SBBK Baru
        </button>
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
            setFilterStatus((prev) => (prev === "draft" ? "" : "draft"))
          }
          title="Klik untuk memfilter Draft SBBK"
        >
          <div className="label">Draft SBBK</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {draftCount}
          </div>
          <div className="desc">Belum diterbitkan (stok belum terpotong)</div>
        </div>
        <div
          className="stat-card accent-green clickable"
          onClick={() =>
            setFilterStatus((prev) => (prev === "terbit" ? "" : "terbit"))
          }
          title="Klik untuk memfilter SBBK Terbit"
        >
          <div className="label">SBBK Terbit</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {terbitCount}
          </div>
          <div className="desc">Dokumen resmi telah diterbitkan</div>
        </div>
        <div
          className="stat-card accent-slate clickable"
          onClick={() => setFilterStatus("")}
          title="Tampilkan semua dokumen"
        >
          <div className="label">Total Dokumen SBBK</div>
          <div className="value">{data.length}</div>
          <div className="desc">Seluruh riwayat distribusi</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar" style={{ flexWrap: "wrap", gap: 8 }}>
          <input
            placeholder="Cari SBBK, permintaan, IFK, nama obat, atau batch..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 250, flex: "1 1 250px" }}
          />

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="terbit">Terbit</option>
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
          <span className="badge badge-gray">{filtered.length} dokumen</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor SBBK &amp; Ref</th>
                <th>Tanggal</th>
                <th>IFK Tujuan</th>
                <th>Kandungan Obat &amp; Kategori</th>
                <th style={{ textAlign: "center" }}>Cetak</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat daftar SBBK...</div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">
                      Tidak ada SBBK yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((s) => {
                  const items = s.items || [];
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

                  // Prioritaskan item yang cocok dengan pencarian/filter ke depan
                  const sortedItems = [...items].sort((a, b) => {
                    const aHit =
                      isFilteringObat &&
                      isItemMatching(a, qLower, filterJenisObat);
                    const bHit =
                      isFilteringObat &&
                      isItemMatching(b, qLower, filterJenisObat);
                    return Number(bHit) - Number(aHit);
                  });

                  const isExpanded = Boolean(expandedRows[s.id]);
                  const visibleItems = isExpanded
                    ? sortedItems
                    : sortedItems.slice(0, 2);
                  const hiddenCount = sortedItems.length - visibleItems.length;

                  return (
                    <tr
                      key={s.id}
                      style={
                        s.status === "draft"
                          ? { background: "var(--warning-bg)" }
                          : {}
                      }
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div>
                          <code>{s.nomor}</code>
                        </div>
                        {s.permintaan?.nomorSurat && (
                          <div
                            style={{
                              fontSize: 11.5,
                              color: "var(--gray-500)",
                              marginTop: 2,
                            }}
                          >
                            Ref:{" "}
                            <code style={{ fontSize: 11 }}>
                              {s.permintaan.nomorSurat}
                            </code>
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {String(s.tanggal || "").slice(0, 10)}
                      </td>
                      <td className="cell-title">{s.ifk}</td>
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

                        {/* Daftar obat spesifik + nomor batch alokasi */}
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
                                {it.obat?.nama || "-"}
                                {it.batch?.noBatch
                                  ? ` [${it.batch.noBatch}]`
                                  : ""}{" "}
                                ({fmt(it.jumlah)} {it.obat?.satuan || ""})
                              </span>
                            );
                          })}

                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpandRow(s.id)}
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
                              onClick={() => toggleExpandRow(s.id)}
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
                      <td style={{ textAlign: "center" }}>
                        <span className="badge badge-gray">
                          {s.cetakUlangKe || 0}×
                        </span>
                      </td>
                      <td>
                        <span
                          className={`badge ${STATUS_CLASS[s.status] || "badge-gray"}`}
                        >
                          {STATUS_LABEL[s.status] || s.status}
                        </span>
                      </td>
                      <td className="num-col" style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          {s.status === "draft" ? (
                            <>
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={() =>
                                  navigate(`/operator/sbbk/draft/${s.id}`)
                                }
                              >
                                Lanjutkan
                              </button>
                              <button
                                className="btn btn-sm btn-danger"
                                onClick={() => handleHapusDraft(s.id, s.nomor)}
                                title="Hapus draft"
                              >
                                ×
                              </button>
                            </>
                          ) : (
                            <button
                              className="btn btn-sm"
                              onClick={() => navigate(`/operator/sbbk/${s.id}`)}
                            >
                              Lihat Detail
                            </button>
                          )}
                        </div>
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
              dari <strong>{filtered.length}</strong> dokumen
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
