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

      items.forEach((item) => {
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
          <h2>Konfigurasi Sistem</h2>
          <p>Ambang notifikasi kedaluwarsa dan batas minimum stok (tersimpan di PostgreSQL).</p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={loading || saving}>
          {saving ? "Menyimpan..." : "Simpan Konfigurasi"}
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      {saved && (
        <div
          style={{
            background: "#ecfdf3",
            color: "#067647",
            padding: 12,
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          Konfigurasi berhasil disimpan ke database dan tercatat di Audit Trail.
        </div>
      )}

      {loading ? (
        <div className="card">
          <div className="empty-state">Memuat konfigurasi sistem...</div>
        </div>
      ) : (
        <>
          <div className="card">
            <h3 style={{ fontSize: 15, marginBottom: 16 }}>Notifikasi Kedaluwarsa</h3>
            <p style={{ fontSize: 12, color: "var(--gray-600)", marginBottom: 12 }}>
              Ambang berlaku seragam untuk semua jenis obat.
            </p>
            <div className="form-grid">
              <div className="form-group">
                <label>Ambang Peringatan Awal (bulan)</label>
                <input
                  type="number"
                  min={1}
                  value={config.expiryWarning}
                  onChange={(e) => handleChange("expiryWarning", Number(e.target.value))}
                  disabled={saving}
                />
                <small style={{ color: "var(--gray-600)" }}>Warna kuning di dashboard</small>
              </div>
              <div className="form-group">
                <label>Ambang Kritis (bulan)</label>
                <input
                  type="number"
                  min={1}
                  value={config.expiryCritical}
                  onChange={(e) => handleChange("expiryCritical", Number(e.target.value))}
                  disabled={saving}
                />
                <small style={{ color: "var(--gray-600)" }}>Warna merah, perlu tindakan</small>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ fontSize: 15, marginBottom: 16 }}>Stok</h3>
            <div className="form-grid">
              <div className="form-group">
                <label>Batas Minimum Stok Default (bulan pemakaian)</label>
                <input
                  type="number"
                  min={1}
                  value={config.stokMinimumDefault}
                  onChange={(e) => handleChange("stokMinimumDefault", Number(e.target.value))}
                  disabled={saving}
                />
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}