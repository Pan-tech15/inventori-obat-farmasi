import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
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

export default function DetailPermintaanOperator() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [data, setData] = useState(null);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [permintaan, semuaBatch] = await Promise.all([
          api.get(`/permintaan/${id}`),
          api.get("/batch"),
        ]);
        setData(permintaan);
        setBatches(Array.isArray(semuaBatch) ? semuaBatch : []);
      } catch (err) {
        console.error("[DetailPermintaanOperator] Gagal fetch:", err);
        setErrorMsg(err.message || "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat detail permintaan...</div>
      </div>
    );
  }
  if (errorMsg) {
    return (
      <div className="card">
        <div className="info-banner danger">{errorMsg}</div>
        <button
          className="btn"
          onClick={() => navigate("/operator/permintaan")}
        >
          Kembali
        </button>
      </div>
    );
  }
  if (!data) return <div className="card">Permintaan tidak ditemukan.</div>;

  const itemChecks = (data.items || []).map((it) => {
    const available = batches
      .filter(
        (b) => b.obatId === it.obatId && b.status !== "expired" && b.stok > 0,
      )
      .reduce((sum, b) => sum + Number(b.stok || 0), 0);

    return {
      item: it,
      available,
      cukup: available >= it.jumlahDiminta,
      kurang: available < it.jumlahDiminta ? it.jumlahDiminta - available : 0,
    };
  });

  const semuaCukup = itemChecks.every((x) => x.cukup);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Detail Permintaan — {data.nomorSurat}</h2>
          <p>
            Pengajuan dari <strong>{data.kabKota}</strong> · Tanggal{" "}
            {String(data.tanggal).slice(0, 10)}
          </p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/permintaan")}
        >
          ← Kembali ke Daftar
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Metadata Surat Permintaan</h3>
            <p>Rincian identitas surat permohonan distribusi obat</p>
          </div>
          <span
            className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
          >
            {STATUS_LABEL[data.status] || data.status}
          </span>
        </div>

        <div className="meta-grid">
          <div className="meta-item">
            <div className="meta-label">Nomor Surat</div>
            <div className="meta-value">
              <code>{data.nomorSurat}</code>
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Instansi Kab/Kota</div>
            <div className="meta-value">{data.kabKota}</div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Tanggal Surat</div>
            <div className="meta-value">
              {String(data.tanggal).slice(0, 10)}
            </div>
          </div>
          <div className="meta-item">
            <div className="meta-label">Total Item Diminta</div>
            <div className="meta-value">{itemChecks.length} Jenis Obat</div>
          </div>
          <div className="meta-item full">
            <div className="meta-label">Catatan Pemohon</div>
            <div
              className="meta-value"
              style={{ fontWeight: 500, color: "var(--gray-700)" }}
            >
              {data.catatan || "Tidak ada catatan tambahan."}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Validasi Ketersediaan Stok Gudang</h3>
            <p>
              Perbandingan kebutuhan permintaan terhadap stok layak pakai
              (non-expired)
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 48 }}>No</th>
                <th>Nama Obat</th>
                <th>Kategori</th>
                <th style={{ textAlign: "right" }}>Jumlah Diminta</th>
                <th style={{ textAlign: "right" }}>Stok Tersedia</th>
                <th>Status Stok</th>
              </tr>
            </thead>
            <tbody>
              {itemChecks.map(({ item, available, cukup, kurang }, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td className="cell-title">{item.obat?.nama || "-"}</td>
                  <td>
                    <span
                      className={`badge ${item.obat?.jenis === "Program" ? "badge-info" : "badge-warning"}`}
                    >
                      {item.obat?.jenis === "Program"
                        ? `Program: ${item.obat.program}`
                        : "Buffer"}
                    </span>
                  </td>
                  <td className="num-col">
                    <strong>{fmt(item.jumlahDiminta)}</strong>{" "}
                    <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                      {item.obat?.satuan}
                    </span>
                  </td>
                  <td className="num-col">
                    {fmt(available)}{" "}
                    <span style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                      {item.obat?.satuan}
                    </span>
                  </td>
                  <td>
                    {cukup ? (
                      <span className="badge badge-success">Stok Cukup</span>
                    ) : (
                      <span className="badge badge-danger">
                        Kurang {fmt(kurang)} {item.obat?.satuan}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!semuaCukup && data.status === "pending" && (
          <div
            className="info-banner warning"
            style={{ marginTop: 16, marginBottom: 0 }}
          >
            <strong>Stok Belum Mencukupi:</strong> Terdapat item obat yang
            jumlah permintaannya melebihi stok layak pakai saat ini. Penerbitan
            SBBK ditahan hingga stok terpenuhi atau dikoordinasikan dengan
            Kab/Kota.
          </div>
        )}
        {semuaCukup && data.status === "pending" && (
          <div
            className="info-banner success"
            style={{ marginTop: 16, marginBottom: 0 }}
          >
            <strong>Siap Diterbitkan SBBK:</strong> Seluruh item tersedia di
            gudang. Klik <strong>Buat SBBK</strong> untuk mengalokasikan batch
            secara otomatis menggunakan metode FEFO.
          </div>
        )}
      </div>

      <div className="form-actions">
        <button
          className="btn"
          onClick={() => navigate("/operator/permintaan")}
        >
          Kembali
        </button>
        {data.status === "pending" && (
          <button
            className="btn btn-primary"
            onClick={() =>
              navigate(`/operator/sbbk/baru?permintaan=${data.id}`)
            }
            disabled={!semuaCukup}
          >
            Buat SBBK →
          </button>
        )}
        {data.status === "diproses" && (
          <button
            className="btn btn-primary"
            onClick={() =>
              navigate(`/operator/sbbk/baru?permintaan=${data.id}`)
            }
          >
            Lanjutkan SBBK Draft →
          </button>
        )}
      </div>
    </>
  );
}
