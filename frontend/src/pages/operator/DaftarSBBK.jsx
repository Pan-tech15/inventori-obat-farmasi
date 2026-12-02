import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const STATUS_LABEL = { draft: "Draft", terbit: "Terbit" };
const STATUS_CLASS = { draft: "badge-warning", terbit: "badge-success" };

export default function DaftarSBBK() {
  const navigate = useNavigate();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");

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

  const filtered = data
    .filter((s) => !filterStatus || s.status === filterStatus)
    .filter((s) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (s.nomor || "").toLowerCase().includes(q) ||
        (s.ifk || "").toLowerCase().includes(q) ||
        (s.permintaan?.nomorSurat || "").toLowerCase().includes(q)
      );
    });

  const draftCount = data.filter((s) => s.status === "draft").length;
  const terbitCount = data.filter((s) => s.status === "terbit").length;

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
        <div className="stat-card accent-amber">
          <div className="label">Draft SBBK</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {draftCount}
          </div>
          <div className="desc">Belum diterbitkan (stok belum terpotong)</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">SBBK Terbit</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {terbitCount}
          </div>
          <div className="desc">Dokumen resmi telah diterbitkan</div>
        </div>
        <div className="stat-card accent-slate">
          <div className="label">Total Dokumen SBBK</div>
          <div className="value">{data.length}</div>
          <div className="desc">Seluruh riwayat distribusi</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nomor SBBK, surat permintaan, atau IFK tujuan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 280 }}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="draft">Draft</option>
            <option value="terbit">Terbit</option>
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} dokumen</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor SBBK</th>
                <th>Tanggal</th>
                <th>IFK Tujuan</th>
                <th>Ref. Permintaan</th>
                <th style={{ textAlign: "right" }}>Jml Item</th>
                <th style={{ textAlign: "center" }}>Cetak Ulang</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">Memuat daftar SBBK...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      Tidak ada SBBK yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr
                    key={s.id}
                    style={
                      s.status === "draft"
                        ? { background: "var(--warning-bg)" }
                        : {}
                    }
                  >
                    <td>
                      <code>{s.nomor}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(s.tanggal).slice(0, 10)}
                    </td>
                    <td className="cell-title">{s.ifk}</td>
                    <td>
                      {s.permintaan ? (
                        <code style={{ fontSize: 11.5 }}>
                          {s.permintaan.nomorSurat}
                        </code>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td className="num-col">{s.items?.length || 0} item</td>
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
                    <td className="num-col">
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
