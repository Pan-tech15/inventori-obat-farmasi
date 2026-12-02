import { useState, useEffect } from "react";
import { api } from "../../api/client";

const DEFAULT_CONFIG = {
  expiryWarning: 8,
  expiryCritical: 6,
  stokMinimumDefault: 3,
};

export default function KonfigurasiSistem() {
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [refIds, setRefIds] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fetchConfig = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const items = await api.get("/referensi/konfigurasi");
      const nextConfig = { ...DEFAULT_CONFIG };
      const idsMap = {};

      (Array.isArray(items) ? items : []).forEach((item) => {
        idsMap[item.nama] = item.id;
        if (item.nama in nextConfig && !Number.isNaN(Number(item.keterangan))) {
          nextConfig[item.nama] = Number(item.keterangan);
        }
      });

      setConfig(nextConfig);
      setRefIds(idsMap);
    } catch (err) {
      console.error("[KonfigurasiSistem] Gagal memuat konfigurasi:", err);
      setErrorMsg(err.message || "Gagal memuat konfigurasi sistem.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleChange = (key, value) => {
    setConfig({ ...config, [key]: value });
    setSaved(false);
  };

  const handleSave = async () => {
    if (config.expiryCritical >= config.expiryWarning) {
      alert("Ambang kritis harus lebih kecil daripada ambang peringatan awal.");
      return;
    }

    setSaving(true);
    setErrorMsg("");
    try {
      const keys = Object.keys(DEFAULT_CONFIG);
      for (const key of keys) {
        const payload = {
          tipe: "konfigurasi",
          nama: key,
          keterangan: String(config[key]),
        };

        if (refIds[key]) {
          await api.put(`/referensi/${refIds[key]}`, payload);
        } else {
          await api.post("/referensi", payload);
        }
      }

      await fetchConfig();
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    } catch (err) {
      console.error("[KonfigurasiSistem] Gagal menyimpan konfigurasi:", err);
      setErrorMsg(err.message || "Gagal menyimpan konfigurasi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Konfigurasi Parameter Sistem</h2>
          <p>
            Atur ambang notifikasi kedaluwarsa FEFO dan batas minimum persediaan
            gudang.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={handleSave}
          disabled={loading || saving}
        >
          {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger">
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      {saved && (
        <div className="info-banner success">
          <strong>✓ Tersimpan:</strong> Parameter konfigurasi berhasil
          diperbarui ke database dan dicatat di Audit Trail.
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="empty-state">Memuat parameter konfigurasi...</div>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="card-header">
              <div>
                <h3>1. Ambang Notifikasi Kedaluwarsa (FEFO)</h3>
                <p>
                  Berlaku seragam untuk seluruh kategori obat Program dan Buffer
                </p>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Ambang Peringatan Awal (bulan) *</label>
                <input
                  type="number"
                  min={1}
                  value={config.expiryWarning}
                  onChange={(e) =>
                    handleChange("expiryWarning", Number(e.target.value))
                  }
                  disabled={saving}
                />
                <small style={{ color: "var(--gray-500)" }}>
                  Ditandai lencana kuning pada dashboard dan kartu stok
                </small>
              </div>
              <div className="form-group">
                <label>Ambang Kritis (bulan) *</label>
                <input
                  type="number"
                  min={1}
                  value={config.expiryCritical}
                  onChange={(e) =>
                    handleChange("expiryCritical", Number(e.target.value))
                  }
                  disabled={saving}
                />
                <small style={{ color: "var(--gray-500)" }}>
                  Ditandai lencana merah sebagai prioritas distribusi segera
                </small>
              </div>
            </div>

            <div className="meta-grid" style={{ marginTop: 18 }}>
              <div className="meta-item">
                <div className="meta-label">Zona Aman (Hijau)</div>
                <div className="meta-value">
                  <span className="badge badge-success">
                    &gt; {config.expiryWarning} bulan
                  </span>
                </div>
              </div>
              <div className="meta-item">
                <div className="meta-label">Zona Peringatan (Kuning)</div>
                <div className="meta-value">
                  <span className="badge badge-warning">
                    {config.expiryCritical + 1} – {config.expiryWarning} bulan
                  </span>
                </div>
              </div>
              <div className="meta-item">
                <div className="meta-label">Zona Kritis (Merah)</div>
                <div className="meta-value">
                  <span className="badge badge-danger">
                    ≤ {config.expiryCritical} bulan
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h3>2. Parameter Batas Minimum Persediaan</h3>
                <p>
                  Acuan default buffer stok sebelum sistem memicu peringatan
                  stok menipis
                </p>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Batas Minimum Stok Default (bulan pemakaian) *</label>
                <input
                  type="number"
                  min={1}
                  value={config.stokMinimumDefault}
                  onChange={(e) =>
                    handleChange("stokMinimumDefault", Number(e.target.value))
                  }
                  disabled={saving}
                />
                <small style={{ color: "var(--gray-500)" }}>
                  Digunakan apabila item obat belum memiliki stok minimum
                  spesifik
                </small>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button
              className="btn btn-primary"
              onClick={handleSave}
              disabled={loading || saving}
            >
              {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
            </button>
          </div>
        </>
      )}
    </>
  );
}
