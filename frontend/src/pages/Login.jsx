import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";

export default function Login() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await api.post("/auth/login", { username, password });
      // Simpan session (token + user) untuk ProtectedRoute & Layout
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

      // Redirect sesuai role
      if (data.user.role === "Admin") navigate("/admin/dashboard");
      else if (data.user.role === "Operator") navigate("/operator/dashboard");
      else if (data.user.role === "Kab/Kota") navigate("/kabkota/dashboard");
      else navigate("/login");
    } catch (err) {
      // Tampilkan pesan yang jelas ke user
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
      <div className="login-card">
        <h1>Inventori Obat Farmasi</h1>
        <p className="subtitle">Dinas Kesehatan Provinsi Sulawesi Utara</p>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              autoFocus
              disabled={loading}
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              disabled={loading}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", justifyContent: "center", marginTop: 8 }}
            disabled={loading}
          >
            {loading ? "Memproses..." : "Masuk"}
          </button>
        </form>

        <div className="hint">
          <strong>Akun demo (database PostgreSQL):</strong>
          <br />
          Admin: <code>vanesh</code>
          <br />
          Password: <code>password123</code>
        </div>
      </div>
    </div>
  );
}
