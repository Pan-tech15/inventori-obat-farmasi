import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function FormSBBK() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { id } = useParams(); // id draft jika mode edit

  const permintaanIdFromUrl = searchParams.get("permintaan");
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [showTerbitConfirm, setShowTerbitConfirm] = useState(false);
  const [terbitLoading, setTerbitLoading] = useState(false);

  const [permintaan, setPermintaan] = useState(null);
  const [daftarPermintaan, setDaftarPermintaan] = useState([]); // Untuk dropdown
  const [batches, setBatches] = useState([]);
  const [tanggal, setTanggal] = useState(
    new Date().toLocaleDateString("en-CA"),
  );
  const [allocations, setAllocations] = useState([]);

  // Fetch data awal
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        // 1. Ambil semua batch (selalu dibutuhkan)
        const semuaBatch = await api.get("/batch");
        setBatches(semuaBatch);

        if (isEdit) {
          // Mode Edit Draft: Fetch SBBK draft
          const sbbk = await api.get(`/sbbk/${id}`);
          setPermintaan(sbbk.permintaan);
          setTanggal(sbbk.tanggal);

          const alokasiExisting = sbbk.items.map((it) => ({
            batchId: it.batchId,
            obatId: it.obatId,
            jumlah: it.jumlah,
            namaObat: it.obat.nama,
            satuan: it.obat.satuan,
            noBatch: it.batch.noBatch,
            expiry: it.batch.expiry,
            stokMax: it.batch.stok,
          }));
          setAllocations(alokasiExisting);
        } else if (permintaanIdFromUrl) {
          // Mode Baru (dari URL): Fetch permintaan tertentu
          const prm = await api.get(`/permintaan/${permintaanIdFromUrl}`);
          setPermintaan(prm);
          generateAutoAllocate(prm.items, semuaBatch);
        } else {
          // Mode Baru (menu utama): Fetch semua permintaan untuk dropdown
          const list = await api.get("/permintaan");
          // Tampilkan yang pending, diproses, dan selesai (untuk revisi)
          setDaftarPermintaan(
            list.filter((p) =>
              ["pending", "diproses", "selesai"].includes(p.status),
            ),
          );
        }
      } catch (err) {
        console.error("[FormSBBK] Gagal inisialisasi:", err);
        setErrorMsg(err.message || "Gagal memuat data.");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [id, isEdit, permintaanIdFromUrl]);

  // Logika Auto-Allocate FEFO
  const generateAutoAllocate = (prmItems, allBatches) => {
    const result = [];
    prmItems.forEach((item) => {
      let sisa = item.jumlahDiminta;
      // Ambil batch yang sesuai obat, belum expired, stok > 0, urutkan FEFO (expiry terdekat)
      const batchesObat = allBatches
        .filter(
          (b) =>
            b.obatId === item.obatId && b.status !== "expired" && b.stok > 0,
        )
        .sort((a, b) => new Date(a.expiry) - new Date(b.expiry));

      for (const batch of batchesObat) {
        if (sisa <= 0) break;
        const ambil = Math.min(batch.stok, sisa);
        result.push({
          batchId: batch.id,
          obatId: batch.obatId,
          jumlah: ambil,
          namaObat: batch.obat.nama,
          satuan: batch.obat.satuan,
          noBatch: batch.noBatch,
          expiry: batch.expiry,
          stokMax: batch.stok,
        });
        sisa -= ambil;
      }
    });
    setAllocations(result);
  };

  // Handler saat memilih permintaan dari dropdown
  const handlePilihPermintaan = (e) => {
    const selectedId = e.target.value;
    if (!selectedId) {
      setPermintaan(null);
      setAllocations([]);
      return;
    }

    const selected = daftarPermintaan.find((p) => p.id === Number(selectedId));
    if (!selected) return;

    if (selected.status === "selesai") {
      const confirmRevisi = window.confirm(
        `PERHATIAN REVISI:\n\nPermintaan ${selected.nomorSurat} sudah berstatus SELESAI (SBBK sebelumnya telah terbit).\n\nApakah Anda yakin ingin membuat SBBK Baru (Revisi) untuk permintaan ini? Pastikan Anda sudah mengoreksi stok yang salah melalui menu Penyesuaian Stok.`,
      );
      if (!confirmRevisi) {
        e.target.value = ""; // Reset dropdown
        return;
      }
    }

    setPermintaan(selected);
    generateAutoAllocate(selected.items, batches);
  };

  // Validasi: Total alokasi per obat harus sama dengan jumlah diminta
  const getValidation = () => {
    if (!permintaan) return { valid: false, msg: "Permintaan belum dipilih" };

    for (const prmItem of permintaan.items) {
      const totalAlokasi = allocations
        .filter((a) => a.obatId === prmItem.obatId)
        .reduce((sum, a) => sum + Number(a.jumlah), 0);

      if (totalAlokasi !== prmItem.jumlahDiminta) {
        return {
          valid: false,
          msg: `Alokasi obat "${prmItem.obat.nama}" tidak sesuai. Diminta ${prmItem.jumlahDiminta}, dialokasikan ${totalAlokasi}.`,
        };
      }
    }
    return { valid: true, msg: "" };
  };

  const validation = getValidation();

  // Update jumlah pada baris alokasi
  const updateAlokasi = (index, value) => {
    const newAllocations = [...allocations];
    newAllocations[index].jumlah = Number(value);
    setAllocations(newAllocations);
  };

  const handleSimpanDraft = async () => {
    if (!validation.valid) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const payload = {
        permintaanId: permintaan.id,
        tanggal,
        items: allocations.map((a) => ({
          batchId: a.batchId,
          obatId: a.obatId,
          jumlah: Number(a.jumlah),
        })),
      };

      if (isEdit) {
        await api.put(`/sbbk/${id}`, payload);
      } else {
        await api.post("/sbbk", payload);
      }

      alert("Draft SBBK berhasil disimpan.");
      navigate("/operator/sbbk");
    } catch (err) {
      console.error("[FormSBBK] Gagal simpan draft:", err);
      setErrorMsg(err.message || "Gagal menyimpan draft SBBK.");
    } finally {
      setSaving(false);
    }
  };

  const handleTerbitkan = async () => {
    if (!validation.valid) return;
    setTerbitLoading(true);
    setErrorMsg("");
    try {
      const payload = {
        permintaanId: permintaan.id,
        tanggal,
        items: allocations.map((a) => ({
          batchId: a.batchId,
          obatId: a.obatId,
          jumlah: Number(a.jumlah),
        })),
      };

      let targetId = id;

      // Jika belum pernah disimpan sebagai draft, simpan dulu
      if (!isEdit) {
        const draftRes = await api.post("/sbbk", payload);
        targetId = draftRes.data.id;
      } else {
        // Jika sedang edit draft, pastikan perubahan terakhir tersimpan
        await api.put(`/sbbk/${id}`, payload);
      }

      // Eksekusi terbitkan
      await api.post(`/sbbk/${targetId}/terbit`);

      alert("SBBK berhasil diterbitkan! Stok telah dipotong.");
      navigate("/operator/sbbk");
    } catch (err) {
      console.error("[FormSBBK] Gagal terbitkan:", err);
      setErrorMsg(err.message || "Gagal menerbitkan SBBK.");
      setShowTerbitConfirm(false);
    } finally {
      setTerbitLoading(false);
    }
  };

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data...</div>
      </div>
    );

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{isEdit ? "Edit Draft SBBK" : "Buat SBBK"}</h2>
          <p>Pilih permintaan, lalu alokasikan stok obat.</p>
        </div>
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          Kembali
        </button>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      {/* Dropdown Pilih Permintaan (Hanya muncul jika tidak membawa ID dari URL) */}
      {!isEdit && !permintaanIdFromUrl && (
        <div className="card">
          <div className="form-group">
            <label>Pilih Permintaan *</label>
            <select
              value={permintaan?.id || ""}
              onChange={handlePilihPermintaan}
              style={{ padding: 10, fontSize: 14 }}
            >
              <option value="">— Pilih Permintaan —</option>
              {daftarPermintaan.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.status.toUpperCase()}] {p.nomorSurat} - {p.kabKota}
                </option>
              ))}
            </select>
            <div
              style={{ fontSize: 12, color: "var(--gray-600)", marginTop: 6 }}
            >
              Daftar permintaan yang belum selesai dan sudah selesai (untuk
              revisi).
            </div>
          </div>
        </div>
      )}

      {permintaan && (
        <>
          <div className="card">
            <div className="form-grid">
              <div className="form-group">
                <label>Nomor Permintaan</label>
                <input value={permintaan.nomorSurat} disabled />
              </div>
              <div className="form-group">
                <label>IFK Tujuan</label>
                <input value={permintaan.kabKota} disabled />
              </div>
              <div className="form-group">
                <label>Tanggal SBBK</label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  disabled={saving || terbitLoading}
                />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="section-title">Alokasi Batch (FEFO)</div>
            <div
              className="info-banner info"
              style={{ marginBottom: 12, fontSize: 12 }}
            >
              Sistem otomatis memilih batch dengan expiry terdekat (FEFO). Anda
              dapat mengubah jumlah per batch. Total alokasi per obat harus sama
              dengan jumlah diminta.
            </div>

            <div
              className={`info-banner ${validation.valid ? "success" : "warning"}`}
              style={{ marginBottom: 12 }}
            >
              {validation.valid
                ? "✓ Alokasi valid. SBBK siap disimpan atau diterbitkan."
                : validation.msg}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Obat</th>
                    <th>Batch (FEFO)</th>
                    <th>Expiry</th>
                    <th style={{ textAlign: "right" }}>Stok Batch</th>
                    <th style={{ textAlign: "right" }}>Jumlah Kirim</th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((a, idx) => {
                    const over = Number(a.jumlah) > a.stokMax;
                    return (
                      <tr key={idx}>
                        <td style={{ fontSize: 12 }}>{a.namaObat}</td>
                        <td>
                          <code>{a.noBatch}</code>
                        </td>
                        <td>{a.expiry}</td>
                        <td style={{ textAlign: "right" }}>
                          {fmt(a.stokMax)} {a.satuan}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <input
                            type="number"
                            min={1}
                            max={a.stokMax}
                            value={a.jumlah}
                            onChange={(e) => updateAlokasi(idx, e.target.value)}
                            disabled={saving || terbitLoading}
                            style={{
                              width: 100,
                              padding: "4px 8px",
                              textAlign: "right",
                              borderColor: over
                                ? "var(--danger)"
                                : "var(--gray-300)",
                            }}
                          />
                          {over && (
                            <div
                              style={{ fontSize: 10, color: "var(--danger)" }}
                            >
                              Melebihi stok!
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: 12,
              justifyContent: "flex-end",
              marginBottom: 24,
            }}
          >
            <button
              className="btn"
              onClick={() => navigate("/operator/sbbk")}
              disabled={saving || terbitLoading}
            >
              Batal
            </button>
            <button
              className="btn"
              onClick={handleSimpanDraft}
              disabled={!validation.valid || saving || terbitLoading}
            >
              {saving ? "Menyimpan..." : "Simpan Draft"}
            </button>
            <button
              className="btn btn-primary"
              onClick={() => setShowTerbitConfirm(true)}
              disabled={!validation.valid || saving || terbitLoading}
            >
              Terbitkan SBBK
            </button>
          </div>
        </>
      )}

      {showTerbitConfirm && (
        <div
          className="modal-overlay"
          onClick={() => !terbitLoading && setShowTerbitConfirm(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Konfirmasi Penerbitan SBBK</h3>
              <button
                onClick={() => setShowTerbitConfirm(false)}
                disabled={terbitLoading}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ lineHeight: 1.6 }}>
                Terbitkan SBBK untuk permintaan{" "}
                <strong>{permintaan?.nomorSurat}</strong> dari{" "}
                <strong>{permintaan?.kabKota}</strong>?
              </p>
              <div className="info-banner warning" style={{ marginTop: 12 }}>
                <strong>Perhatian:</strong> Stok akan dipotong secara permanen.
                SBBK yang sudah terbit{" "}
                <strong>tidak dapat diubah atau dihapus</strong>. Pastikan
                jumlah alokasi sudah benar.
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn"
                onClick={() => setShowTerbitConfirm(false)}
                disabled={terbitLoading}
              >
                Batal
              </button>
              <button
                className="btn btn-danger"
                onClick={handleTerbitkan}
                disabled={terbitLoading}
              >
                {terbitLoading ? "Memproses..." : "Ya, Terbitkan & Potong Stok"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
