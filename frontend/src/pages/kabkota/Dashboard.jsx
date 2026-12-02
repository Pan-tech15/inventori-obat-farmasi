import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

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

export default function DashboardKabKota() {
  const navigate = useNavigate();
  const session = JSON.parse(localStorage.getItem("session") || "{}");
  const kabKota = session.kabKota || "Instalasi Farmasi Kab/Kota";

  const [permintaanSaya, setPermintaanSaya] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const result = await api.get("/permintaan");
      const list = Array.isArray(result) ? result : [];
      const sorted = [...list].sort(
        (a, b) => new Date(b.tanggal) - new Date(a.tanggal),
      );
      setPermintaanSaya(sorted);
    } catch (err) {
      console.error("[DashboardKabKota] Gagal fetch:", err);
      setErrorMsg(err.message || "Gagal memuat ringkasan permintaan.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const stats = useMemo(() => {
    return {
      total: permintaanSaya.length,
      pending: permintaanSaya.filter((p) => p.status === "pending").length,
      diproses: permintaanSaya.filter((p) => p.status === "diproses").length,
      selesai: permintaanSaya.filter((p) => p.status === "selesai").length,
    };
  }, [permintaanSaya]);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Beranda {kabKota}</h2>
          <p>
            Selamat datang, <strong>{session.nama || "Staf Farmasi"}</strong> —
            pantau status pengajuan dan distribusi obat dari Provinsi.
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

      <div className="stat-grid">
        <div
          className="stat-card accent-slate"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/kabkota/permintaan")}
        >
          <div className="label">Total Pengajuan</div>
          <div className="value">{fmt(stats.total)}</div>
          <div className="desc">Seluruh surat permintaan diajukan</div>
        </div>
        <div
          className="stat-card accent-amber"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/kabkota/permintaan?status=pending")}
        >
          <div className="label">Menunggu Tinjauan</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {fmt(stats.pending)}
          </div>
          <div className="desc">Menunggu antrean Operator Provinsi</div>
        </div>
        <div
          className="stat-card accent-teal"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/kabkota/permintaan?status=diproses")}
        >
          <div className="label">Sedang Diproses</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {fmt(stats.diproses)}
          </div>
          <div className="desc">Draft SBBK disiapkan Operator</div>
        </div>
        <div
          className="stat-card accent-green"
          style={{ cursor: "pointer" }}
          onClick={() => navigate("/kabkota/permintaan?status=selesai")}
        >
          <div className="label">Selesai &amp; Terbit SBBK</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {fmt(stats.selesai)}
          </div>
          <div className="desc">Telah dipenuhi dan siap dikirim</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Pengajuan Permintaan Terbaru</h3>
            <p>
              5 dokumen permintaan terakhir yang dikirim ke Dinas Kesehatan
              Provinsi
            </p>
          </div>
          <button
            className="btn btn-sm"
            onClick={() => navigate("/kabkota/permintaan")}
          >
            Lihat Semua Pengajuan →
          </button>
        </div>

        {loading ? (
          <div className="empty-state">Memuat data permintaan terbaru...</div>
        ) : permintaanSaya.length === 0 ? (
          <div className="empty-state">
            Belum ada pengajuan permintaan. Klik{" "}
            <strong>+ Buat Permintaan Baru</strong> untuk memulai.
          </div>
        ) : (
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
                {permintaanSaya.slice(0, 5).map((p) => (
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
