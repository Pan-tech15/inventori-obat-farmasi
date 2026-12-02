import { useState, useEffect } from "react";
import { api } from "../../api/client";
import Modal from "../../components/Modal";

const tabConfig = [
  { key: "satuan", label: "Satuan", columns: ["Nama", "Keterangan"] },
  { key: "pabrik", label: "Pabrik", columns: ["Nama", "Alamat"] },
  {
    key: "sumberAnggaran",
    label: "Sumber Anggaran",
    columns: ["Nama", "Tahun"],
  },
  { key: "ifk", label: "IFK / Kab-Kota", columns: ["Nama IFK", "Kab/Kota"] },
  {
    key: "jenisProgram",
    label: "Jenis Program",
    columns: ["Nama", "Keterangan"],
  },
];

export default function MasterReferensi() {
  const [activeTab, setActiveTab] = useState("satuan");
  const [data, setData] = useState({
    satuan: [],
    pabrik: [],
    sumberAnggaran: [],
    ifk: [],
    jenisProgram: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ nama: "", keterangan: "" });
  const [saving, setSaving] = useState(false);

  const fetchReferensi = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const all = await api.get("/referensi");
      const grouped = {
        satuan: [],
        pabrik: [],
        sumberAnggaran: [],
        ifk: [],
        jenisProgram: [],
      };
      all.forEach((item) => {
        if (grouped[item.tipe]) {
          grouped[item.tipe].push(item);
        }
      });
      setData(grouped);
    } catch (err) {
      console.error("[MasterReferensi] Gagal memuat referensi:", err);
      setErrorMsg(err.message || "Gagal memuat data referensi.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReferensi();
  }, []);

  const current = data[activeTab] || [];
  const config = tabConfig.find((t) => t.key === activeTab);

  const openTambah = () => {
    setEditId(null);
    setForm({ nama: "", keterangan: "" });
    setShowModal(true);
  };

  const openEdit = (item) => {
    setEditId(item.id);
    setForm({
      nama: item.nama || "",
      keterangan: item.keterangan === "-" ? "" : item.keterangan || "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.nama.trim()) {
      alert(`${config.columns[0]} wajib diisi.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tipe: activeTab,
        nama: form.nama.trim(),
        keterangan: form.keterangan.trim() || "-",
      };

      if (editId) {
        await api.put(`/referensi/${editId}`, payload);
      } else {
        await api.post("/referensi", payload);
      }

      setShowModal(false);
      await fetchReferensi();
    } catch (err) {
      console.error("[MasterReferensi] Gagal menyimpan referensi:", err);
      alert(`Gagal menyimpan data:\n${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Master Referensi</h2>
          <p>Data referensi untuk mengisi pilihan pada form transaksi.</p>
        </div>
        <button className="btn btn-primary" onClick={openTambah}>
          + Tambah {config.label}
        </button>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 12 }}>
          <strong>Error:</strong> {errorMsg}
          <button
            className="btn btn-sm"
            style={{ marginLeft: 12 }}
            onClick={fetchReferensi}
          >
            Coba Lagi
          </button>
        </div>
      )}

      <div className="card">
        <div className="tabs">
          {tabConfig.map((t) => (
            <button
              key={t.key}
              className={activeTab === t.key ? "active" : ""}
              onClick={() => setActiveTab(t.key)}
            >
              {t.label} ({(data[t.key] || []).length})
            </button>
          ))}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>{config.columns[0]}</th>
                <th>{config.columns[1]}</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>
                    <div className="empty-state">Memuat data referensi...</div>
                  </td>
                </tr>
              ) : current.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <div className="empty-state">
                      Belum ada data pada kategori {config.label}.
                    </div>
                  </td>
                </tr>
              ) : (
                current.map((item, i) => (
                  <tr key={item.id}>
                    <td>{i + 1}</td>
                    <td>{item.nama}</td>
                    <td>{item.keterangan || "-"}</td>
                    <td>
                      <button
                        className="btn btn-sm"
                        onClick={() => openEdit(item)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <Modal
          title={`${editId ? "Edit" : "Tambah"} ${config.label}`}
          onClose={() => !saving && setShowModal(false)}
          footer={
            <>
              <button
                className="btn"
                onClick={() => setShowModal(false)}
                disabled={saving}
              >
                Batal
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </>
          }
        >
          <div className="form-grid">
            <div className="form-group full">
              <label>{config.columns[0]} *</label>
              <input
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                placeholder={`Masukkan ${config.columns[0].toLowerCase()}`}
                disabled={saving}
              />
            </div>
            <div className="form-group full">
              <label>{config.columns[1]}</label>
              <input
                value={form.keterangan}
                onChange={(e) =>
                  setForm({ ...form, keterangan: e.target.value })
                }
                placeholder={`Masukkan ${config.columns[1].toLowerCase()} (opsional)`}
                disabled={saving}
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
