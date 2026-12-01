import { useState, useEffect } from "react";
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
  const kabKota = session.kabKota || "";

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        // Backend otomatis memfilter hanya permintaan milik Kab/Kota ini
        const result = await api.get("/permintaan");
        setData(result);
      } catch (err) {
        console.error("[DashboardKabKota] Gagal fetch:", err);
        setErrorMsg(err.message || "Gagal memuat data dashboard.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // Hitung Statistik
  const totalPermintaan = data.length;
  const pending = data.filter((p) => p.status === "pending").length;
  const diproses = data.filter((p) => p.status === "diproses").length;
  const selesai = data.filter((p) => p.status === "selesai").length;

  // Ambil 5 permintaan terbaru untuk tabel
  const permintaanTerbaru = [...data]
    .sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal))
    .slice(0, 5);

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data dashboard...</div>
      </div>
    );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Beranda {kabKota}</h2>
          <p>
            Selamat datang, {session.nama || "Staf"} — kelola permintaan obat
            Anda di sini.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => navigate("/kabkota/permintaan/baru")}
        >
          + Buat Permintaan
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          {errorMsg}
        </div>
      )}

      {/* 4 KARTU RINGKASAN */}
      <div className="stat-grid">
        <div
          className="stat-card"
          onClick={() => navigate("/kabkota/permintaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat semua permintaan"
        >
          <div className="label">Total Permintaan</div>
          <div className="value">{totalPermintaan}</div>
          <div className="desc">seluruh permintaan Anda</div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate("/kabkota/permintaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat permintaan berstatus Menunggu"
        >
          <div className="label">Menunggu</div>
          <div className="value" style={{ color: "var(--warning)" }}>
            {pending}
          </div>
          <div className="desc">belum diproses Operator</div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate("/kabkota/permintaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat permintaan yang sedang diproses"
        >
          <div className="label">Diproses</div>
          <div className="value" style={{ color: "var(--info)" }}>
            {diproses}
          </div>
          <div className="desc">sedang disiapkan SBBK-nya</div>
        </div>

        <div
          className="stat-card"
          onClick={() => navigate("/kabkota/permintaan")}
          style={{ cursor: "pointer" }}
          title="Klik untuk melihat permintaan yang sudah selesai"
        >
          <div className="label">Selesai</div>
          <div className="value" style={{ color: "var(--success)" }}>
            {selesai}
          </div>
          <div className="desc">obat sudah didistribusikan</div>
        </div>
      </div>

      {/* TABEL PERMINTAAN TERBARU */}
      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <h3 style={{ fontSize: 15 }}>Permintaan Terbaru</h3>
          <button
            className="btn btn-sm"
            onClick={() => navigate("/kabkota/permintaan")}
          >
            Lihat Semua
          </button>
        </div>

        {permintaanTerbaru.length === 0 ? (
          <div className="empty-state">
            Belum ada permintaan. Klik "+ Buat Permintaan" untuk memulai.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Nomor Surat</th>
                  <th>Tanggal</th>
                  <th style={{ textAlign: "center" }}>Item</th>
                  <th>Status</th>
                  <th>Catatan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {permintaanTerbaru.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code>{p.nomorSurat}</code>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{p.tanggal}</td>
                    <td style={{ textAlign: "center" }}>
                      {p.items?.length || 0}
                    </td>
                    <td>
                      <span
                        className={`badge ${STATUS_CLASS[p.status] || "badge-gray"}`}
                      >
                        {STATUS_LABEL[p.status] || p.status}
                      </span>
                    </td>
                    <td style={{ fontSize: 12 }}>{p.catatan || "-"}</td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={() => navigate(`/kabkota/permintaan/${p.id}`)}
                      >
                        Lihat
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
