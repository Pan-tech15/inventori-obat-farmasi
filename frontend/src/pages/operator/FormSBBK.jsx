import { useState, useEffect } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

export default function FormSBBK() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { id } = useParams();

  const permintaanIdFromUrl = searchParams.get("permintaan");
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const [showTerbitConfirm, setShowTerbitConfirm] = useState(false);
  const [terbitLoading, setTerbitLoading] = useState(false);

  const [permintaan, setPermintaan] = useState(null);
  const [daftarPermintaan, setDaftarPermintaan] = useState([]);
  const [batches, setBatches] = useState([]);
  const [tanggal, setTanggal] = useState(
    new Date().toLocaleDateString("en-CA"),
  );
  const [allocations, setAllocations] = useState([]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const semuaBatch = await api.get("/batch");
        setBatches(Array.isArray(semuaBatch) ? semuaBatch : []);

        if (isEdit) {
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
          const prm = await api.get(`/permintaan/${permintaanIdFromUrl}`);
          setPermintaan(prm);
          generateAutoAllocate(prm.items, semuaBatch);
        } else {
          const list = await api.get("/permintaan");
          setDaftarPermintaan(
            (Array.isArray(list) ? list : []).filter((p) =>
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

  const generateAutoAllocate = (prmItems, allBatches) => {
    const result = [];
    prmItems.forEach((item) => {
      let sisa = item.jumlahDiminta;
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
        e.target.value = "";
        return;
      }
    }

    setPermintaan(selected);
    generateAutoAllocate(selected.items, batches);
  };

  const getValidation = () => {
    if (!permintaan) return { valid: false, msg: "Permintaan belum dipilih" };

    for (const prmItem of permintaan.items) {
      const totalAlokasi = allocations
        .filter((a) => a.obatId === prmItem.obatId)
        .reduce((sum, a) => sum + Number(a.jumlah), 0);

      if (totalAlokasi !== prmItem.jumlahDiminta) {
        return {
          valid: false,
          msg: `Alokasi obat "${prmItem.obat.nama}" belum sesuai: diminta ${fmt(
            prmItem.jumlahDiminta,
          )}, dialokasikan ${fmt(totalAlokasi)}.`,
        };
      }
    }
    return { valid: true, msg: "" };
  };

  const validation = getValidation();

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
      if (!isEdit) {
        const draftRes = await api.post("/sbbk", payload);
        targetId = draftRes.data.id;
      } else {
        await api.put(`/sbbk/${id}`, payload);
      }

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

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">
          Memuat data permintaan &amp; batch FEFO...
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>{isEdit ? "Edit Draft SBBK" : "Buat SBBK Baru"}</h2>
          <p>
            Pilih surat permintaan Kab/Kota dan sesuaikan alokasi batch
            berdasarkan urutan FEFO.
          </p>
        </div>
        <button className="btn" onClick={() => navigate("/operator/sbbk")}>
          ← Kembali ke Daftar
        </button>
      </div>

      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      {!isEdit && !permintaanIdFromUrl && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Pilih Referensi Permintaan Kab/Kota</h3>
              <p>
                Menampilkan permintaan berstatus Menunggu, Diproses, atau
                Selesai (untuk revisi)
              </p>
            </div>
          </div>
          <div className="form-group">
            <label>Nomor Surat Permintaan *</label>
            <select
              value={permintaan?.id || ""}
              onChange={handlePilihPermintaan}
            >
              <option value="">— Pilih Dokumen Permintaan —</option>
              {daftarPermintaan.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.status.toUpperCase()}] {p.nomorSurat} — {p.kabKota}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {permintaan && (
        <>
          <div className="card">
            <div className="card-header">
              <div>
                <h3>1. Informasi Pengiriman SBBK</h3>
                <p>Identitas tujuan distribusi dan tanggal penerbitan surat</p>
              </div>
              <span className="badge badge-info">
                Ref: {permintaan.nomorSurat}
              </span>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label>Nomor Surat Permintaan</label>
                <input value={permintaan.nomorSurat} disabled />
              </div>
              <div className="form-group">
                <label>IFK Tujuan Distribusi</label>
                <input value={permintaan.kabKota} disabled />
              </div>
              <div className="form-group">
                <label>Tanggal SBBK *</label>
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
            <div className="card-header">
              <div>
                <h3>2. Alokasi Batch Obat (FEFO)</h3>
                <p>
                  Batch dengan tanggal kedaluwarsa terdekat diprioritaskan
                  otomatis oleh sistem
                </p>
              </div>
            </div>

            <div
              className={`info-banner ${validation.valid ? "success" : "warning"}`}
            >
              {validation.valid
                ? "✓ Alokasi valid: seluruh kuantitas alokasi batch cocok dengan jumlah permintaan."
                : `Perhatian: ${validation.msg}`}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nama Obat</th>
                    <th>No. Batch (FEFO)</th>
                    <th>Tanggal Expiry</th>
                    <th style={{ textAlign: "right" }}>Stok Tersedia</th>
                    <th style={{ textAlign: "right", width: 150 }}>
                      Jumlah Kirim
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allocations.map((a, idx) => {
                    const over = Number(a.jumlah) > a.stokMax;
                    return (
                      <tr key={idx}>
                        <td className="cell-title">{a.namaObat}</td>
                        <td>
                          <code>{a.noBatch}</code>
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {String(a.expiry).slice(0, 10)}
                        </td>
                        <td className="num-col">
                          {fmt(a.stokMax)}{" "}
                          <span
                            style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                          >
                            {a.satuan}
                          </span>
                        </td>
                        <td className="num-col">
                          <input
                            type="number"
                            min={1}
                            max={a.stokMax}
                            className={`table-input ${over ? "warn" : ""}`}
                            value={a.jumlah}
                            onChange={(e) => updateAlokasi(idx, e.target.value)}
                            disabled={saving || terbitLoading}
                            style={{
                              textAlign: "right",
                              borderColor: over ? "var(--danger)" : undefined,
                            }}
                          />
                          {over && (
                            <div
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                color: "var(--danger)",
                                marginTop: 2,
                              }}
                            >
                              Melebihi stok batch!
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

          <div className="form-actions">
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
              {saving ? "Menyimpan Draft..." : "Simpan sebagai Draft"}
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
                Apakah Anda yakin ingin menerbitkan SBBK untuk permintaan{" "}
                <strong>{permintaan?.nomorSurat}</strong> tujuan{" "}
                <strong>{permintaan?.kabKota}</strong>?
              </p>
              <div
                className="info-banner warning"
                style={{ marginTop: 14, marginBottom: 0 }}
              >
                <strong>Tindakan Permanen:</strong> Stok batch akan langsung
                dipotong dan dicatat pada Kartu Stok. Dokumen SBBK yang sudah
                terbit <strong>tidak dapat diubah atau dihapus</strong>.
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
                {terbitLoading
                  ? "Menerbitkan..."
                  : "Ya, Terbitkan & Potong Stok"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
