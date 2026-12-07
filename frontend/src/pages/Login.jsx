import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fillCredential = (user, pass) => {
    setUsername(user);
    setPassword(pass);
    setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await api.post("/auth/login", { username, password });
      localStorage.setItem(
        "session",
        JSON.stringify({
          token: data.token,
          id: data.user.id,
          nama: data.user.nama,
          username: data.user.username,
          role: data.user.role,
          kabKota: data.user.kabKota || null,
        }),
      );

      if (data.user.role === "Admin") navigate("/admin/dashboard");
      else if (data.user.role === "Operator") navigate("/operator/dashboard");
      else if (data.user.role === "Kab/Kota") navigate("/kabkota/dashboard");
      else navigate("/login");
    } catch (err) {
      setError(
        err.message ||
          "Terjadi kesalahan saat login. Periksa Console untuk detail.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      {/* Panel Kiri: Identitas Enterprise & Supply Chain Farmasi */}
      <div className="login-hero">
        <div style={{ position: "relative", zIndex: 1 }}>
          <div className="login-hero-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z" />
            </svg>
            SISTEM INFORMASI LOGISTIK FARMASI
          </div>

          <h2>Inventori &amp; Distribusi Obat Terintegrasi</h2>
          <p className="hero-desc">
            Platform pengelolaan persediaan obat Buffer dan Program berbasis
            batch, pemantauan kedaluwarsa FEFO, serta layanan permintaan
            distribusi Instalasi Farmasi Kabupaten/Kota se-Sulawesi Utara.
          </p>

          <div className="login-features">
            <div className="login-feature-item">
              <div className="login-feature-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <strong>Kendali Mutu &amp; FEFO Otomatis</strong>
                <span>
                  Pelacakan per nomor batch, ambang kedaluwarsa 6–8 bulan, dan
                  karantina pemusnahan.
                </span>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="1" y="3" width="15" height="13" />
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                  <circle cx="5.5" cy="18.5" r="2.5" />
                  <circle cx="18.5" cy="18.5" r="2.5" />
                </svg>
              </div>
              <div>
                <strong>Distribusi SBBK &amp; Kartu Stok Real-Time</strong>
                <span>
                  Penerbitan Surat Bukti Barang Keluar terhubung langsung dengan
                  mutasi stok.
                </span>
              </div>
            </div>

            <div className="login-feature-item">
              <div className="login-feature-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <div>
                <strong>Audit Trail &amp; Pelaporan Akuntabel</strong>
                <span>
                  Rekam jejak stock opname, penyesuaian stok, dan ekspor laporan
                  siap audit.
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="login-hero-footer">
          © {new Date().getFullYear()} Dinas Kesehatan Provinsi Sulawesi Utara —
          Instalasi Farmasi
        </div>
      </div>

      {/* Panel Kanan: Formulir Autentikasi */}
      <div className="login-form-side">
        <div className="login-card">
          <h1>Masuk ke Sistem</h1>
          <p className="subtitle">Dinas Kesehatan Provinsi Sulawesi Utara</p>

          {error && <div className="error-msg">{error}</div>}

          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username akun"
                autoFocus
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  style={{ paddingRight: 44 }}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    color: "var(--gray-500)",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {showPass ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{
                width: "100%",
                padding: "11px 16px",
                fontSize: 14,
                marginTop: 6,
              }}
              disabled={loading}
            >
              {loading ? "Memverifikasi Kredensial..." : "Masuk ke Aplikasi"}
            </button>
          </form>

          <div className="hint" style={{ textAlign: "left" }}>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>
              Akun Pengujian UAT:
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                paddingBottom: 6,
                marginBottom: 6,
                borderBottom: "1px dashed rgba(0, 0, 0, 0.12)",
              }}
            >
              <div>
                <strong>Admin:</strong> <code>vanesh</code> ·{" "}
                <code>password123</code>
              </div>
              <button
                type="button"
                onClick={() => fillCredential("vanesh", "password123")}
                disabled={loading}
                style={{
                  background: "none",
                  border: "1px solid currentColor",
                  borderRadius: 4,
                  padding: "2px 8px",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: "inherit",
                  flexShrink: 0,
                }}
              >
                Isi
              </button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div>
                <strong>IFK Manado:</strong> <code>ifk.manado</code> ·{" "}
                <code>password123</code>
              </div>
              <button
                type="button"
                onClick={() => fillCredential("ifk.manado", "password123")}
                disabled={loading}
                style={{
                  background: "none",
                  border: "1px solid currentColor",
                  borderRadius: 4,
                  padding: "2px 8px",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: "inherit",
                  flexShrink: 0,
                }}
              >
                Isi
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
