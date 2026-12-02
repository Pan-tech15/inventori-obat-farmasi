import { useState, useEffect } from "react";
import { api } from "../../api/client";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";

const emptyForm = {
  nama: "",
  username: "",
  email: "",
  password: "",
  role: "Operator",
  kabKota: "",
  status: "Aktif",
};

const ROLE_BADGE = {
  Admin: "badge-danger",
  Operator: "badge-success",
  "Kab/Kota": "badge-info",
  Pimpinan: "badge-warning",
};

export default function ManajemenPengguna() {
  const session = JSON.parse(localStorage.getItem("session") || "{}");

  const [users, setUsers] = useState([]);
  const [daftarKabKota, setDaftarKabKota] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [confirmAction, setConfirmAction] = useState(null);
  const [toggling, setToggling] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [usersRes, refIfkRes] = await Promise.all([
        api.get("/users"),
        api.get("/referensi/ifk").catch((err) => {
          console.warn("[ManajemenPengguna] Gagal memuat referensi IFK:", err);
          return [];
        }),
      ]);

      setUsers(Array.isArray(usersRes) ? usersRes : []);

      const wilayahList = Array.from(
        new Set(
          (Array.isArray(refIfkRes) ? refIfkRes : [])
            .map((r) =>
              r.keterangan && r.keterangan !== "-" ? r.keterangan : r.nama,
            )
            .filter(Boolean),
        ),
      );
      setDaftarKabKota(wilayahList);
    } catch (err) {
      console.error("[ManajemenPengguna] Gagal memuat data pengguna:", err);
      setErrorMsg(err.message || "Gagal memuat data pengguna.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      (u.nama || "").toLowerCase().includes(q) ||
      (u.username || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.kabKota || "").toLowerCase().includes(q);
    const matchRole = !filterRole || u.role === filterRole;
    const matchStatus = !filterStatus || u.status === filterStatus;
    return matchSearch && matchRole && matchStatus;
  });

  const openTambah = () => {
    setEditing(null);
    setForm({
      ...emptyForm,
      kabKota: daftarKabKota[0] || "",
    });
    setShowForm(true);
  };

  const openEdit = (user) => {
    setEditing(user);
    setForm({
      nama: user.nama || "",
      username: user.username || "",
      email: user.email || "",
      password: "",
      role: user.role || "Operator",
      kabKota: user.kabKota || daftarKabKota[0] || "",
      status: user.status || "Aktif",
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.nama.trim() || !form.username.trim()) {
      alert("Nama lengkap dan username wajib diisi.");
      return;
    }
    if (form.role === "Kab/Kota" && !form.kabKota.trim()) {
      alert(
        "Wilayah Kab/Kota wajib diisi untuk pengguna dengan role Kab/Kota.",
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nama: form.nama.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password.trim(),
        role: form.role,
        kabKota: form.role === "Kab/Kota" ? form.kabKota.trim() : null,
        status: form.status,
      };

      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
      } else {
        await api.post("/users", payload);
      }

      setShowForm(false);
      await fetchData();
    } catch (err) {
      console.error("[ManajemenPengguna] Gagal menyimpan pengguna:", err);
      alert(`Gagal menyimpan pengguna:\n${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = (user) => {
    if (Number(user.id) === Number(session.id)) {
      alert("Anda tidak dapat menonaktifkan akun Anda sendiri.");
      return;
    }

    setConfirmAction({
      title:
        user.status === "Aktif" ? "Nonaktifkan Pengguna" : "Aktifkan Pengguna",
      message:
        user.status === "Aktif"
          ? `Nonaktifkan ${user.nama} (${user.username})? Pengguna tidak bisa login, tetapi riwayat transaksinya tetap tersimpan.`
          : `Aktifkan kembali akun ${user.nama} (${user.username})?`,
      onConfirm: async () => {
        setToggling(true);
        try {
          await api.patch(`/users/${user.id}/status`, {});
          setConfirmAction(null);
          await fetchData();
        } catch (err) {
          console.error("[ManajemenPengguna] Gagal mengubah status:", err);
          alert(`Gagal mengubah status pengguna:\n${err.message}`);
        } finally {
          setToggling(false);
        }
      },
    });
  };

  const aktifCount = users.filter((u) => u.status === "Aktif").length;
  const provCount = users.filter((u) =>
    ["Admin", "Operator", "Pimpinan"].includes(u.role),
  ).length;
  const kabKotaCount = users.filter((u) => u.role === "Kab/Kota").length;

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Manajemen Pengguna</h2>
          <p>
            Kelola hak akses dan status akun pengguna. Akun tidak dihapus
            permanen untuk menjaga jejak audit.
          </p>
        </div>
        <button className="btn btn-primary" onClick={openTambah}>
          + Tambah Pengguna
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
        <div className="stat-card accent-slate">
          <div className="label">Total Akun Terdaftar</div>
          <div className="value">{users.length}</div>
          <div className="desc">Seluruh role sistem</div>
        </div>
        <div className="stat-card accent-green">
          <div className="label">Pengguna Aktif</div>
          <div className="value" style={{ color: "var(--primary)" }}>
            {aktifCount}
          </div>
          <div className="desc">{users.length - aktifCount} akun nonaktif</div>
        </div>
        <div className="stat-card accent-teal">
          <div className="label">Internal Provinsi</div>
          <div className="value">{provCount}</div>
          <div className="desc">Admin, Operator &amp; Pimpinan</div>
        </div>
        <div className="stat-card accent-amber">
          <div className="label">Admin IFK Kab/Kota</div>
          <div className="value">{kabKotaCount}</div>
          <div className="desc">Akun pemohon distribusi</div>
        </div>
      </div>

      <div className="card">
        <div className="filter-bar">
          <div className="segmented-group">
            {[
              { key: "", label: "Semua Role" },
              { key: "Admin", label: "Admin" },
              { key: "Operator", label: "Operator" },
              { key: "Kab/Kota", label: "Kab/Kota" },
              { key: "Pimpinan", label: "Pimpinan" },
            ].map((r) => (
              <button
                key={r.key}
                type="button"
                className={`segmented-btn ${filterRole === r.key ? "active" : ""}`}
                onClick={() => setFilterRole(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>

          <input
            placeholder="Cari nama, username, email, wilayah..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 230 }}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
          <span className="spacer" />
          <span className="badge badge-gray">{filtered.length} pengguna</span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th style={{ width: 44 }}>No</th>
                <th>Nama Lengkap</th>
                <th>Username</th>
                <th>Email</th>
                <th>Role</th>
                <th>Wilayah (Kab/Kota)</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">Memuat daftar pengguna...</div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      Tidak ada pengguna yang sesuai filter.
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((u, i) => {
                  const isSelf = Number(u.id) === Number(session.id);
                  return (
                    <tr key={u.id}>
                      <td>{i + 1}</td>
                      <td>
                        <div className="cell-title">
                          {u.nama}{" "}
                          {isSelf && (
                            <span
                              className="badge badge-gray"
                              style={{ marginLeft: 6, fontSize: 10 }}
                            >
                              Anda
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <code>{u.username}</code>
                      </td>
                      <td style={{ color: "var(--gray-600)" }}>
                        {u.email || "-"}
                      </td>
                      <td>
                        <span
                          className={`badge ${ROLE_BADGE[u.role] || "badge-gray"}`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td>{u.role === "Kab/Kota" ? u.kabKota || "-" : "-"}</td>
                      <td>
                        <span
                          className={`badge ${u.status === "Aktif" ? "badge-success" : "badge-gray"}`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="num-col">
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button
                            className="btn btn-sm"
                            onClick={() => openEdit(u)}
                          >
                            Edit
                          </button>
                          <button
                            className={`btn btn-sm ${u.status === "Aktif" ? "btn-danger" : ""}`}
                            onClick={() => handleToggleStatus(u)}
                            disabled={isSelf || toggling}
                            title={
                              isSelf
                                ? "Tidak dapat menonaktifkan akun sendiri"
                                : ""
                            }
                          >
                            {u.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <Modal
          title={editing ? "Edit Data Pengguna" : "Tambah Pengguna Baru"}
          onClose={() => !saving && setShowForm(false)}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Batal
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Menyimpan..." : "Simpan Pengguna"}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <div className="form-group">
              <label>Nama Lengkap *</label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder="Contoh: Staf IFK Tomohon"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Username *</label>
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="Contoh: ifk.tomohon"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="nama@dinkes.go.id (opsional)"
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>
                {editing ? "Reset Password (Opsional)" : "Password"}
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={
                  editing
                    ? "Kosongkan jika tidak diubah"
                    : "Default: password123 jika kosong"
                }
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label>Role Akses *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                disabled={saving}
              >
                <option value="Admin">Admin</option>
                <option value="Operator">Operator</option>
                <option value="Kab/Kota">Kab/Kota</option>
                <option value="Pimpinan">Pimpinan</option>
              </select>
            </div>
            {form.role === "Kab/Kota" && (
              <div className="form-group">
                <label>Wilayah Kab/Kota *</label>
                {daftarKabKota.length > 0 ? (
                  <select
                    value={form.kabKota}
                    onChange={(e) =>
                      setForm({ ...form, kabKota: e.target.value })
                    }
                    disabled={saving}
                  >
                    <option value="">— Pilih Wilayah —</option>
                    {!daftarKabKota.includes(form.kabKota) && form.kabKota && (
                      <option value={form.kabKota}>{form.kabKota}</option>
                    )}
                    {daftarKabKota.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    value={form.kabKota}
                    onChange={(e) =>
                      setForm({ ...form, kabKota: e.target.value })
                    }
                    placeholder="Contoh: Tomohon"
                    disabled={saving}
                  />
                )}
              </div>
            )}
            <div className="form-group">
              <label>Status Akun</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                disabled={saving}
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
          </div>
        </Modal>
      )}

      {confirmAction && (
        <ConfirmDialog
          title={confirmAction.title}
          message={confirmAction.message}
          onConfirm={confirmAction.onConfirm}
          onCancel={() => !toggling && setConfirmAction(null)}
          confirmLabel={toggling ? "Memproses..." : "Ya, Lanjutkan"}
          danger
        />
      )}
    </>
  );
}
