import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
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
      setData(result);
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
    )
      return;
    try {
      await api.delete(`/sbbk/${id}`);
      alert("Draft berhasil dihapus.");
      fetchData(); // Refresh data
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
        s.nomor.toLowerCase().includes(q) || s.ifk.toLowerCase().includes(q)
      );
    });

  return (
    <>
      <div className="page-header">
        <div>
          <h2>SBBK / Distribusi</h2>
          <p>
            Riwayat penerbitan SBBK. Draft dapat dilanjutkan; SBBK terbit tidak
            dapat diubah.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/operator/sbbk/baru")}
        >
          + Buat SBBK
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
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

      <div className="card">
        <div className="filter-bar">
          <input
            placeholder="Cari nomor SBBK atau IFK..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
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
          <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
            {filtered.length} SBBK
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor</th>
                <th>Tanggal</th>
                <th>IFK</th>
                <th>Untuk Permintaan</th>
                <th style={{ textAlign: "center" }}>Item</th>
                <th style={{ textAlign: "center" }}>Cetak Ulang</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>
                    <div className="empty-state">Memuat data...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7}>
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
                      s.status === "draft" ? { background: "#fffaeb" } : {}
                    }
                  >
                    <td>
                      <code>{s.nomor}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{s.tanggal}</td>
                    <td>{s.ifk}</td>
                    <td>
                      {s.permintaan ? (
                        <code style={{ fontSize: 11 }}>
                          {s.permintaan.nomorSurat}
                        </code>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {s.items?.length || 0}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {s.cetakUlangKe || 0}×
                    </td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[s.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[s.status] || s.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 4 }}>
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
