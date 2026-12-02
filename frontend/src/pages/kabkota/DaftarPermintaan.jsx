import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";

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

export default function DaftarPermintaanKabKota() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterStatus, setFilterStatus] = useState(
    searchParams.get("status") || "",
  );
  const [search, setSearch] = useState("");

  useEffect(() => {
    const statusParam = searchParams.get("status");
    if (statusParam !== null) {
      setFilterStatus(statusParam);
    }
  }, [searchParams]);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const result = await api.get("/permintaan");
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error("[DaftarPermintaanKabKota] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat daftar permintaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = data
    .filter((p) => !filterStatus || p.status === filterStatus)
    .filter((p) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        (p.nomorSurat || "").toLowerCase().includes(q) ||
        (p.catatan || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Daftar Permintaan Saya</h2>
          <p>
            Riwayat surat permintaan kebutuhan obat yang diajukan ke Dinas
            Kesehatan Provinsi.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/kabkota/permintaan/baru")}
        >
          + Buat Permintaan Baru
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

      <div className="card">
        <div className="filter-bar">
          <div className="segmented-group">
            {[
              { key: "", label: `Semua (${data.length})` },
              { key: "pending", label: "Menunggu" },
              { key: "diproses", label: "Diproses" },
              { key: "selesai", label: "Selesai" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`segmented-btn ${filterStatus === tab.key ? "active" : ""}`}
                onClick={() => setFilterStatus(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari nomor surat atau catatan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 240 }}
          />
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} dokumen</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nomor Surat</th>
                <th>Tanggal Pengajuan</th>
                <th style={{ textAlign: "right" }}>Jumlah Item</th>
                <th>Status</th>
                <th>Catatan</th>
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
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      Tidak ada dokumen permintaan yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code>{p.nomorSurat}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(p.tanggal).slice(0, 10)}
                    </td>
                    <td className="num-col">{p.items?.length || 0} item</td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[p.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[p.status] || p.status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5, color: "var(--gray-600)" }}>
                      {p.catatan || "-"}
                    </td>
                    <td className="num-col">
                      <button
                        className="btn btn-sm"
                        onClick={() => navigate(`/kabkota/permintaan/${p.id}`)}
                      >
                        Lihat Detail
                      </button>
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
