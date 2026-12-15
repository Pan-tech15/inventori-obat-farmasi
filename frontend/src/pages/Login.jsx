import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

const DAFTAR_KAB_KOTA = [
  "IFK Kab. Bolaang Mongondow",
  "IFK Kab. Bolaang Mongondow Selatan",
  "IFK Kab. Bolaang Mongondow Timur",
  "IFK Kab. Bolaang Mongondow Utara",
  "IFK Kab. Kepulauan Sangihe",
  "IFK Kab. Kepulauan Siau Tagulandang Biaro",
  "IFK Kab. Kepulauan Talaud",
  "IFK Kab. Minahasa",
  "IFK Kab. Minahasa Selatan",
  "IFK Kab. Minahasa Tenggara",
  "IFK Kab. Minahasa Utara",
  "IFK Kota Bitung",
  "IFK Kota Kotamobagu",
  "IFK Kota Manado",
  "IFK Kota Tomohon",
];

export default function Login() {
  const navigate = useNavigate();

  // Mode tampilan: "masuk" atau "daftar"
  const [mode, setMode] = useState("masuk");

  // State formulir Masuk
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  // State formulir Daftar Akun
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);
  const [regRole, setRegRole] = useState("Operator");
  const [regKabKota, setRegKabKota] = useState("");

  // State umpan balik
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const switchMode = (targetMode) => {
    setMode(targetMode);
    setError("");
    setSuccessMsg("");
  };

  const fillCredential = (user, pass) => {
    setUsername(user);
    setPassword(pass);
    setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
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
        "Terjadi kesalahan saat masuk ke sistem. Periksa kembali nama pengguna dan kata sandi Anda.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (regRole === "Kab/Kota" && !regKabKota) {
      setError("Silakan pilih instansi Kabupaten/Kota terlebih dahulu.");
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/register", {
        username: regUsername.trim(),
        password: regPassword,
        role: regRole,
        kabKota: regRole === "Kab/Kota" ? regKabKota : null,
      });

      setSuccessMsg(
        "Pendaftaran akun berhasil dikirim. Silakan tunggu aktivasi dari Administrator sebelum masuk ke aplikasi.",
      );
      setRegUsername("");
      setRegPassword("");
      setRegRole("Operator");
      setRegKabKota("");
      setMode("masuk");
    } catch (err) {
      setError(
        err.message ||
        "Gagal mendaftarkan akun baru. Nama pengguna mungkin sudah terdaftar.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        backgroundColor: "var(--gray-100, #f1f5f9)",
      }}
    >
      <div
        className="login-card"
        style={{
          width: "100%",
          maxWidth: 440,
          margin: "0 auto",
        }}
      >
        {/* Header Logo Provinsi & Identitas Aplikasi */}
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          {!logoError ? (
            <img
              src="/logo-provinsi.png"
              alt="Logo Provinsi Sulawesi Utara"
              onError={() => setLogoError(true)}
              style={{
                width: 64,
                height: 64,
                objectFit: "contain",
                margin: "0 auto 10px",
                display: "block",
              }}
            />
          ) : (
            <div
              style={{
                width: 60,
                height: 60,
                margin: "0 auto 10px",
                borderRadius: 12,
                backgroundColor: "var(--primary, #0f766e)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              SULUT
            </div>
          )}

          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "var(--primary, #0f766e)",
              marginBottom: 2,
            }}
          >
            Aplikasi Inventori Obat
          </div>
          <h1 style={{ marginBottom: 4 }}>
            {mode === "masuk" ? "Masuk ke Sistem" : "Daftar Akun Baru"}
          </h1>
          <p className="subtitle" style={{ marginBottom: 0 }}>
            Dinas Kesehatan Provinsi Sulawesi Utara
          </p>
        </div>

        {error && <div className="error-msg">{error}</div>}

        {successMsg && (
          <div className="info-banner success" style={{ marginBottom: 14 }}>
            {successMsg}
          </div>
        )}

        {mode === "masuk" ? (
          <>
            <form onSubmit={handleLogin}>
              <div className="form-group">
                <label>Nama Pengguna</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan nama pengguna"
                  autoFocus
                  required
                  disabled={loading}
                />
              </div>

              <div className="form-group">
                <label>Kata Sandi</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    style={{ paddingRight: 52 }}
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
                {loading ? "Memverifikasi Akun..." : "Masuk"}
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => switchMode("daftar")}
                style={{
                  width: "100%",
                  padding: "10px 16px",
                  fontSize: 14,
                  marginTop: 8,
                }}
                disabled={loading}
              >
                Daftar Akun
              </button>
            </form>

            <div className="hint" style={{ marginTop: 16 }}>
              <strong style={{ display: "block", marginBottom: 6 }}>
                Akun Pengujian Sistem (Klik untuk isi otomatis):
              </strong>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div
                  onClick={() => fillCredential("vanesh", "password123")}
                  style={{ cursor: "pointer" }}
                  title="Klik untuk mengisi akun Admin"
                >
                  • <strong>Admin:</strong> <code>vanesh</code> · Kata Sandi:{" "}
                  <code>password123</code>
                </div>
                <div
                  onClick={() => fillCredential("marsela", "password123")}
                  style={{ cursor: "pointer" }}
                  title="Klik untuk mengisi akun Operator"
                >
                  • <strong>Operator:</strong> <code>marsela</code> · Kata
                  Sandi: <code>password123</code>
                </div>
                <div
                  onClick={() => fillCredential("ifk.manado", "password123")}
                  style={{ cursor: "pointer" }}
                  title="Klik untuk mengisi akun IFK Kota Manado"
                >
                  • <strong>IFK Manado:</strong> <code>ifk.manado</code> ·
                  Kata Sandi: <code>password123</code>
                </div>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="form-group">
              <label>Nama Pengguna *</label>
              <input
                type="text"
                value={regUsername}
                onChange={(e) => setRegUsername(e.target.value)}
                placeholder="Contoh: operator.p2p atau ifk.bitung"
                autoFocus
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label>Kata Sandi *</label>
              <div style={{ position: "relative" }}>
                <input
                  type={showRegPass ? "text" : "password"}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Buat kata sandi minimal 6 karakter"
                  style={{ paddingRight: 52 }}
                  minLength={6}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowRegPass((v) => !v)}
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
                  {showRegPass ? "Tutup" : "Lihat"}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Peran Pengguna *</label>
              <select
                value={regRole}
                onChange={(e) => {
                  const selected = e.target.value;
                  setRegRole(selected);
                  if (selected !== "Kab/Kota") setRegKabKota("");
                }}
                disabled={loading}
              >
                <option value="Operator">Operator</option>
                <option value="Kab/Kota">Kabupaten/Kota</option>
              </select>
            </div>

            {regRole === "Kab/Kota" && (
              <div className="form-group">
                <label>Kabupaten/Kota *</label>
                <select
                  value={regKabKota}
                  onChange={(e) => setRegKabKota(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">— Pilih Kabupaten/Kota —</option>
                  {DAFTAR_KAB_KOTA.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            )}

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
              {loading ? "Mendaftarkan Akun..." : "Daftar Akun"}
            </button>

            <button
              type="button"
              className="btn"
              onClick={() => switchMode("masuk")}
              style={{
                width: "100%",
                padding: "10px 16px",
                fontSize: 14,
                marginTop: 8,
              }}
              disabled={loading}
            >
              Kembali ke Halaman Masuk
            </button>
          </form>
        )}
      </div>
    </div>
  );
}