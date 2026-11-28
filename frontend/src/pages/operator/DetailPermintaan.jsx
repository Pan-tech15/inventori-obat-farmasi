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
        // Fetch detail permintaan dan semua batch secara paralel
        const [permintaan, semuaBatch] = await Promise.all([
          api.get(`/permintaan/${id}`),
          api.get("/batch"),
        ]);
        setData(permintaan);
        setBatches(semuaBatch);
      } catch (err) {
        console.error("[DetailPermintaanOperator] Gagal fetch:", err);
        setErrorMsg(err.message || "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data...</div>
      </div>
    );
  if (errorMsg)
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
  if (!data) return <div className="card">Permintaan tidak ditemukan.</div>;

  // Cek ketersediaan stok per item
  const itemChecks = data.items.map((it) => {
    const available = batches
      .filter(
        (b) => b.obatId === it.obatId && b.status !== "expired" && b.stok > 0,
      )
      .reduce((sum, b) => sum + b.stok, 0);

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
            Dari {data.kabKota} · {data.tanggal}
          </p>
        </div>
        <button
          className="btn"
          onClick={() => navigate("/operator/permintaan")}
        >
          Kembali
        </button>
      </div>

      <div className="card">
        <div className="section-title">Informasi Permintaan</div>
        <dl className="detail-list">
          <dt>Nomor Surat</dt>
          <dd>
            <code>{data.nomorSurat}</code>
          </dd>
          <dt>Kab/Kota Pengirim</dt>
          <dd>
            <strong>{data.kabKota}</strong>
          </dd>
          <dt>Tanggal</dt>
          <dd>{data.tanggal}</dd>
          <dt>Status</dt>
          <dd>
            <span
              className={`badge ${STATUS_CLASS[data.status] || "badge-gray"}`}
            >
              {STATUS_LABEL[data.status] || data.status}
            </span>
          </dd>
          <dt>Catatan</dt>
          <dd>{data.catatan || "-"}</dd>
        </dl>
      </div>

      <div className="card">
        <div className="section-title">
          Item yang Diminta & Ketersediaan Stok
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>Obat</th>
                <th style={{ textAlign: "right" }}>Diminta</th>
                <th style={{ textAlign: "right" }}>Stok Tersedia</th>
                <th>Status Ketersediaan</th>
              </tr>
            </thead>
            <tbody>
              {itemChecks.map(({ item, available, cukup, kurang }, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <strong style={{ fontSize: 12 }}>
                        {item.obat?.nama || "-"}
                      </strong>
                      <span
                        className="badge badge-gray"
                        style={{
                          fontSize: 10,
                          alignSelf: "flex-start",
                          marginTop: 2,
                        }}
                      >
                        {item.obat?.jenis === "Program"
                          ? `Program: ${item.obat.program}`
                          : "Buffer"}
                      </span>
                    </div>
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {fmt(item.jumlahDiminta)} {item.obat?.satuan}
                  </td>
                  <td style={{ textAlign: "right" }}>
                    {fmt(available)} {item.obat?.satuan}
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
          <div className="info-banner warning" style={{ marginTop: 12 }}>
            <strong>Perhatian:</strong> Ada item yang stoknya belum mencukupi.
            SBBK tidak dapat dibuat sampai semua item tersedia. Tunggu
            pengiriman dari Kemenkes atau koordinasikan dengan Kab/Kota.
          </div>
        )}
        {semuaCukup && data.status === "pending" && (
          <div className="info-banner success" style={{ marginTop: 12 }}>
            <strong>Siap dibuatkan SBBK.</strong> Semua item tersedia. Klik
            "Buat SBBK" untuk melanjutkan. Sistem akan otomatis mengalokasikan
            batch berdasarkan FEFO.
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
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
            Buat SBBK
          </button>
        )}
        {data.status === "diproses" && (
          <button
            className="btn btn-primary"
            onClick={() =>
              navigate(`/operator/sbbk/baru?permintaan=${data.id}`)
            }
          >
            Lanjutkan SBBK Draft
          </button>
        )}
      </div>
    </>
  );
}
