import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";

const Icons = {
  dashboard: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  chart: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 3v18h18" />
      <path d="M18 17V9M13 17V5M8 17v-3" />
    </svg>
  ),
  box: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  ),
  swap: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="17 1 21 5 17 9" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <polyline points="7 23 3 19 7 15" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  ),
  file: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
  users: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  pill: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
      <path d="m8.5 8.5 7 7" />
    </svg>
  ),
  tag: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  ),
  settings: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  ),
  shield: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  database: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  ),
  clock: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  ),
  user: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  inbox: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  ),
  truck: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="1" y="3" width="15" height="13" />
      <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  ),
  alert: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  sliders: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="4" y1="21" x2="4" y2="14" />
      <line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" />
      <line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" />
      <line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  ),
  plusCircle: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  ),
};

const menuAdmin = [
  { to: "/admin/dashboard", label: "Beranda Sistem", icon: Icons.dashboard },
  { section: "PEMANTAUAN" },
  {
    to: "/admin/monitoring-dashboard",
    label: "Beranda Pemantauan",
    icon: Icons.chart,
  },
  {
    to: "/admin/monitoring-persediaan",
    label: "Pemantauan Persediaan",
    icon: Icons.box,
  },
  {
    to: "/admin/monitoring-transaksi",
    label: "Pemantauan Transaksi",
    icon: Icons.swap,
  },
  {
    to: "/admin/monitoring-laporan",
    label: "Laporan & Ekspor",
    icon: Icons.file,
  },
  { section: "SISTEM" },
  { to: "/admin/pengguna", label: "Manajemen Pengguna", icon: Icons.users },
  { to: "/admin/master-obat", label: "Master Data Obat", icon: Icons.pill },
  { to: "/admin/master-referensi", label: "Master Referensi", icon: Icons.tag },
  {
    to: "/admin/konfigurasi",
    label: "Konfigurasi Sistem",
    icon: Icons.settings,
  },
  { to: "/admin/audit-trail", label: "Jejak Audit", icon: Icons.shield },
  {
    to: "/admin/backup",
    label: "Cadangan & Pemulihan",
    icon: Icons.database,
  },
  { to: "/admin/riwayat-login", label: "Riwayat Masuk", icon: Icons.clock },
  { section: "AKUN" },
  { to: "/admin/profile", label: "Profil Saya", icon: Icons.user },
];

const menuOperator = [
  { to: "/operator/dashboard", label: "Beranda", icon: Icons.dashboard },
  { section: "PERMINTAAN" },
  {
    to: "/operator/permintaan",
    label: "Permintaan Kab/Kota",
    icon: Icons.inbox,
  },
  { section: "TRANSAKSI" },
  { to: "/operator/penerimaan", label: "Penerimaan Obat", icon: Icons.box },
  { to: "/operator/sbbk", label: "SBBK / Distribusi", icon: Icons.truck },
  { section: "PERSEDIAAN" },
  { to: "/operator/stok", label: "Stok & Batch", icon: Icons.pill },
  { to: "/operator/kartu-stok", label: "Kartu Stok", icon: Icons.file },
  {
    to: "/operator/karantina",
    label: "Peringatan Kedaluwarsa",
    icon: Icons.alert,
  },
  { section: "PENYESUAIAN" },
  {
    to: "/operator/penyesuaian",
    label: "Stok Opname & Penyesuaian",
    icon: Icons.sliders,
  },
  { section: "RIWAYAT" },
  {
    to: "/operator/riwayat-transaksi",
    label: "Riwayat Transaksi",
    icon: Icons.swap,
  },
  { section: "LAINNYA" },
  { to: "/operator/laporan", label: "Laporan", icon: Icons.chart },
  { to: "/operator/profile", label: "Profil Saya", icon: Icons.user },
];

const menuKabKota = [
  { to: "/kabkota/dashboard", label: "Beranda", icon: Icons.dashboard },
  { section: "PERMINTAAN" },
  { to: "/kabkota/permintaan", label: "Permintaan Saya", icon: Icons.inbox },
  {
    to: "/kabkota/permintaan/baru",
    label: "Buat Permintaan",
    icon: Icons.plusCircle,
  },
  { section: "AKUN" },
  { to: "/kabkota/profile", label: "Profil Saya", icon: Icons.user },
];

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [logoError, setLogoError] = useState(false);
  const session = JSON.parse(localStorage.getItem("session") || "{}");

  const menu =
    session.role === "Operator"
      ? menuOperator
      : session.role === "Kab/Kota"
        ? menuKabKota
        : menuAdmin;

  const activeMenu = menu.find(
    (m) =>
      m.to &&
      (location.pathname === m.to || location.pathname.startsWith(`${m.to}/`)),
  );

  const handleLogout = () => {
    localStorage.removeItem("session");
    navigate("/login");
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo" aria-hidden="true">
            {!logoError ? (
              <img
                src="/logo-sulut.png"
                alt="Logo Provinsi Sulawesi Utara"
                onError={() => setLogoError(true)}
              />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z" />
              </svg>
            )}
          </div>
          <div className="brand-text">
            SIMOBA Farmasi
            <small>Dinkes Prov. Sulawesi Utara</small>
          </div>
        </div>

        <nav>
          {menu.map((item, i) =>
            item.section ? (
              <div key={i} className="sidebar-section">
                {item.section}
              </div>
            ) : (
              <NavLink key={item.to} to={item.to}>
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ),
          )}
        </nav>

        <div className="sidebar-footer">
          <span>Hak Akses</span>
          <span className="role-pill">{session.role || "-"}</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <div className="page-title">
              <span className="breadcrumb-muted">Instalasi Farmasi</span>
              <span className="breadcrumb-sep">/</span>
              <span>{activeMenu?.label || session.role || "Aplikasi"}</span>
            </div>
          </div>

          <div className="user-info">
            <div className="user-meta">
              <strong>{session.nama || "-"}</strong>
              <span>{session.kabKota || session.role || "Pengguna"}</span>
            </div>
            <div className="avatar">
              {(session.nama || "U").charAt(0).toUpperCase()}
            </div>
            <button onClick={handleLogout} title="Keluar dari sesi">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Keluar
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}