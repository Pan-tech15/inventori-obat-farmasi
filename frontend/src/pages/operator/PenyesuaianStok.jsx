import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../../api/client";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

const bulanList = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const kategoriAlasan = [
  { value: "Rusak", label: "Rusak (pecah, retak, penyimpanan)" },
  { value: "Kedaluwarsa", label: "Kedaluwarsa" },
  { value: "Selisih Hitung", label: "Selisih Hitung" },
  { value: "Salah Input", label: "Salah Input Penerimaan/Pengeluaran" },
  { value: "Retur", label: "Retur dari IFK" },
  { value: "Lainnya", label: "Lainnya" },
];

export default function PenyesuaianStok() {
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") || "opname",
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const initialBatchId = searchParams.get("batchId") || "";
  const initialKategori = searchParams.get("kategori") || "";

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  const handleSaved = () => setRefreshKey((k) => k + 1);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Stock Opname &amp; Penyesuaian Stok</h2>
          <p>
            Lakukan verifikasi stok fisik berkala (bulanan) atau penyesuaian
            koreksi batch secara mandiri.
          </p>
        </div>
      </div>

      <div className="card" style={{ padding: "14px 20px" }}>
        <div className="segmented-group">
          <button
            type="button"
            className={`segmented-btn ${activeTab === "opname" ? "active" : ""}`}
            onClick={() => setActiveTab("opname")}
          >
            Stock Opname Berkala
          </button>
          <button
            type="button"
            className={`segmented-btn ${activeTab === "manual" ? "active" : ""}`}
            onClick={() => setActiveTab("manual")}
          >
            Penyesuaian Manual Batch
          </button>
          <button
            type="button"
            className={`segmented-btn ${activeTab === "riwayat" ? "active" : ""}`}
            onClick={() => setActiveTab("riwayat")}
          >
            Riwayat Penyesuaian
          </button>
        </div>
      </div>

      {activeTab === "opname" && <FormOpname onSaved={handleSaved} />}
      {activeTab === "manual" && (
        <FormManual
          onSaved={handleSaved}
          initialBatchId={initialBatchId}
          initialKategori={initialKategori}
        />
      )}
      {activeTab === "riwayat" && <RiwayatGabungan key={refreshKey} />}
    </>
  );
}

// ============================================================
// TAB 1: FORM STOCK OPNAME
// ============================================================
function FormOpname({ onSaved }) {
  const [bulan, setBulan] = useState(currentMonth);
  const [tahun, setTahun] = useState(currentYear);
  const [catatan, setCatatan] = useState(
    `Stock Opname ${bulanList[currentMonth - 1]} ${currentYear}`,
  );

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchBatches = async () => {
      setLoading(true);
      try {
        const res = await api.get("/batch");
        const activeBatches = (Array.isArray(res) ? res : []).filter(
          (b) => b.status === "normal",
        );
        setRows(
          activeBatches.map((b) => ({
            batchId: b.id,
            namaObat: b.obat.nama,
            satuan: b.obat.satuan,
            noBatch: b.noBatch,
            stokSistem: b.stok,
            stokFisik: "",
            kategoriAlasan: "",
            alasan: "",
          })),
        );
      } catch (err) {
        console.error("[FormOpname] Gagal fetch batch:", err);
        setErrorMsg("Gagal memuat data batch.");
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, []);

  const updateRow = (idx, field, value) => {
    const next = [...rows];
    next[idx] = { ...next[idx], [field]: value };
    setRows(next);
  };

  const getSelisih = (r) => {
    if (r.stokFisik === "") return null;
    return Number(r.stokFisik) - Number(r.stokSistem);
  };

  const filledRows = rows.filter((r) => r.stokFisik !== "");
  const selisihRows = filledRows.filter((r) => getSelisih(r) !== 0);
  const filledCount = filledRows.length;
  const totalCount = rows.length;
  const hasNegative = filledRows.some((r) => Number(r.stokFisik) < 0);
  const allAlasanFilled = selisihRows.every(
    (r) => r.kategoriAlasan !== "" && r.alasan.trim() !== "",
  );

  const canFinalize = filledCount > 0 && !hasNegative && allAlasanFilled;

  const handleSimpan = async () => {
    if (!canFinalize) return;
    setSaving(true);
    setErrorMsg("");

    try {
      const payload = {
        tipe: "opname",
        tanggal: new Date().toLocaleDateString("en-CA"),
        catatan,
        items: filledRows.map((r) => ({
          batchId: r.batchId,
          stokFisik: Number(r.stokFisik),
          kategoriAlasan: r.kategoriAlasan,
          alasan: r.alasan,
        })),
      };

      const res = await api.post("/penyesuaian", payload);
      alert(res.message);

      const updatedBatches = await api.get("/batch");
      const activeBatches = (
        Array.isArray(updatedBatches) ? updatedBatches : []
      ).filter((b) => b.status === "normal");
      setRows(
        activeBatches.map((b) => ({
          batchId: b.id,
          namaObat: b.obat.nama,
          satuan: b.obat.satuan,
          noBatch: b.noBatch,
          stokSistem: b.stok,
          stokFisik: "",
          kategoriAlasan: "",
          alasan: "",
        })),
      );

      onSaved?.();
    } catch (err) {
      console.error("[FormOpname] Gagal simpan:", err);
      setErrorMsg(err.message || "Gagal menyimpan opname.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat daftar batch aktif...</div>
      </div>
    );
  }

  return (
    <>
      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="card">
        <div className="card-header">
          <div>
            <h3>1. Identitas Sesi Stock Opname</h3>
            <p>Tentukan periode bulan opname dan keterangan pelaksanaan</p>
          </div>
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>Bulan</label>
            <select
              value={bulan}
              onChange={(e) => setBulan(Number(e.target.value))}
              disabled={saving}
            >
              {bulanList.map((b, i) => (
                <option key={i} value={i + 1}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Tahun</label>
            <select
              value={tahun}
              onChange={(e) => setTahun(Number(e.target.value))}
              disabled={saving}
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group full">
            <label>Catatan Pelaksanaan</label>
            <input
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={saving}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>2. Lembar Input Perhitungan Fisik</h3>
            <p>
              Isi kolom Stok Fisik untuk batch yang diperiksa; baris yang
              dibiarkan kosong tidak akan diubah
            </p>
          </div>
          <span className="badge badge-info">
            {filledCount} / {totalCount} batch terisi
          </span>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama Obat</th>
                <th>No. Batch</th>
                <th style={{ textAlign: "right" }}>Stok Sistem</th>
                <th style={{ textAlign: "right", width: 130 }}>Stok Fisik *</th>
                <th style={{ textAlign: "right" }}>Selisih</th>
                <th style={{ minWidth: 190 }}>Kategori Alasan *</th>
                <th style={{ minWidth: 210 }}>Detail Keterangan *</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const selisih = getSelisih(r);
                const needsReason = selisih !== null && selisih !== 0;
                return (
                  <tr
                    key={r.batchId}
                    style={
                      needsReason ? { background: "var(--warning-bg)" } : {}
                    }
                  >
                    <td className="cell-title">{r.namaObat}</td>
                    <td>
                      <code>{r.noBatch}</code>
                    </td>
                    <td className="num-col">
                      {fmt(r.stokSistem)}{" "}
                      <span
                        style={{ fontSize: 11.5, color: "var(--gray-500)" }}
                      >
                        {r.satuan}
                      </span>
                    </td>
                    <td className="num-col">
                      <input
                        type="number"
                        className={`table-input ${needsReason ? "warn" : ""}`}
                        value={r.stokFisik}
                        onChange={(e) =>
                          updateRow(i, "stokFisik", e.target.value)
                        }
                        placeholder="Isi angka..."
                        min="0"
                        disabled={saving}
                        style={{ textAlign: "right" }}
                      />
                    </td>
                    <td className="num-col">
                      {selisih === null ? (
                        <span style={{ color: "var(--gray-400)" }}>-</span>
                      ) : (
                        <span
                          className={`badge ${
                            selisih === 0
                              ? "badge-success"
                              : selisih > 0
                                ? "badge-info"
                                : "badge-warning"
                          }`}
                        >
                          {selisih > 0 ? `+${fmt(selisih)}` : fmt(selisih)}
                        </span>
                      )}
                    </td>
                    <td>
                      {needsReason ? (
                        <select
                          className="table-input"
                          value={r.kategoriAlasan}
                          onChange={(e) =>
                            updateRow(i, "kategoriAlasan", e.target.value)
                          }
                          disabled={saving}
                        >
                          <option value="">— Pilih Kategori —</option>
                          {kategoriAlasan.map((k) => (
                            <option key={k.value} value={k.value}>
                              {k.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          style={{ color: "var(--gray-400)", fontSize: 12 }}
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td>
                      {needsReason ? (
                        <input
                          className="table-input"
                          value={r.alasan}
                          onChange={(e) =>
                            updateRow(i, "alasan", e.target.value)
                          }
                          placeholder="Wajib diisi jika selisih"
                          disabled={saving}
                        />
                      ) : (
                        <span
                          style={{ color: "var(--gray-400)", fontSize: 12 }}
                        >
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* STICKY ACTION BAR */}
      <div className="sticky-action-bar">
        <div style={{ fontSize: 13 }}>
          <strong>Progres Opname:</strong> {filledCount} dari {totalCount} batch
          diisi ·{" "}
          <span
            style={{
              color:
                selisihRows.length > 0 ? "var(--warning)" : "var(--gray-600)",
              fontWeight: 600,
            }}
          >
            {selisihRows.length} batch berselisih
          </span>
          {!canFinalize && (
            <div
              style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 2 }}
            >
              {filledCount === 0 &&
                "Minimal isi 1 baris stok fisik untuk memfinalisasi."}
              {hasNegative && "Nilai stok fisik tidak boleh negatif."}
              {filledCount > 0 &&
                !allAlasanFilled &&
                "Lengkapi kategori & detail alasan pada baris yang berselisih."}
            </div>
          )}
        </div>

        <button
          className="btn btn-primary"
          onClick={handleSimpan}
          disabled={!canFinalize || saving}
        >
          {saving ? "Menyimpan Opname..." : "Finalisasi & Sesuaikan Stok"}
        </button>
      </div>
    </>
  );
}

// ============================================================
// TAB 2: FORM PENYESUAIAN MANUAL
// ============================================================
function FormManual({ onSaved, initialBatchId = "", initialKategori = "" }) {
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    batchId: initialBatchId,
    jenis: "kurang",
    jumlah: 0,
    kategoriAlasan: initialKategori,
    alasan: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    const fetchBatches = async () => {
      try {
        const res = await api.get("/batch");
        const list = Array.isArray(res) ? res : [];
        setBatches(list);

        if (initialBatchId) {
          const target = list.find((b) => b.id === Number(initialBatchId));
          if (target && initialKategori === "Kedaluwarsa") {
            setForm((prev) => ({
              ...prev,
              batchId: String(target.id),
              jenis: "kurang",
              jumlah: target.stok,
              kategoriAlasan: "Kedaluwarsa",
              alasan: `Pemusnahan obat kedaluwarsa batch ${target.noBatch}`,
            }));
          }
        }
      } catch (err) {
        setErrorMsg("Gagal memuat data batch.");
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, [initialBatchId, initialKategori]);

  const selected = batches.find((b) => b.id === Number(form.batchId));
  const jumlah = Number(form.jumlah) || 0;

  const stokSetelah = selected
    ? selected.stok + (form.jenis === "tambah" ? jumlah : -jumlah)
    : 0;

  const valid =
    selected &&
    jumlah > 0 &&
    form.kategoriAlasan !== "" &&
    form.alasan.trim() !== "" &&
    stokSetelah >= 0;

  const handleSimpan = async () => {
    if (!valid) return;
    setSaving(true);
    setErrorMsg("");
    try {
      const payload = {
        tipe: "manual",
        tanggal: new Date().toLocaleDateString("en-CA"),
        catatan: `Penyesuaian manual batch ${selected.noBatch}`,
        items: [
          {
            batchId: selected.id,
            stokFisik: stokSetelah,
            kategoriAlasan: form.kategoriAlasan,
            alasan: form.alasan,
          },
        ],
      };

      await api.post("/penyesuaian", payload);
      setSaved({
        ...form,
        namaObat: selected.obat.nama,
        noBatch: selected.noBatch,
        stokSebelum: selected.stok,
        stokSetelah,
      });

      setForm({
        batchId: "",
        jenis: "kurang",
        jumlah: 0,
        kategoriAlasan: "",
        alasan: "",
      });
      onSaved?.();

      const updatedBatches = await api.get("/batch");
      setBatches(Array.isArray(updatedBatches) ? updatedBatches : []);
    } catch (err) {
      console.error("[FormManual] Gagal simpan:", err);
      setErrorMsg(err.message || "Gagal menyimpan penyesuaian.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data batch...</div>
      </div>
    );
  }

  return (
    <>
      {saved && (
        <div className="info-banner success">
          <strong>✓ Penyesuaian Stok Tersimpan:</strong> {saved.namaObat} batch{" "}
          <code>{saved.noBatch}</code> ({saved.jenis === "tambah" ? "+" : "-"}
          {fmt(saved.jumlah)} unit): dari{" "}
          <strong>{fmt(saved.stokSebelum)}</strong> menjadi{" "}
          <strong>{fmt(saved.stokSetelah)}</strong>.
        </div>
      )}
      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="info-banner info">
        <strong>Panduan Penggunaan:</strong> Gunakan modul ini untuk koreksi
        spesifik per batch (misalnya barang rusak, pecah, atau pemusnahan obat
        kedaluwarsa). Untuk perhitungan seluruh gudang, gunakan tab{" "}
        <strong>Stock Opname Berkala</strong>.
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3>Formulir Koreksi Stok Batch</h3>
            <p>
              Pilih batch target dan tentukan jumlah penambahan atau pengurangan
              unit
            </p>
          </div>
        </div>

        <div className="form-grid">
          <div className="form-group">
            <label>Batch Obat *</label>
            <select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              disabled={saving}
            >
              <option value="">— Pilih Batch —</option>
              {batches
                .filter(
                  (b) =>
                    b.status === "normal" || b.id === Number(initialBatchId),
                )
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.obat.nama} — {b.noBatch} (Stok: {fmt(b.stok)}{" "}
                    {b.obat.satuan})
                  </option>
                ))}
            </select>
          </div>

          <div className="form-group">
            <label>Jenis Mutasi *</label>
            <select
              value={form.jenis}
              onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              disabled={saving}
            >
              <option value="kurang">Kurangi Stok (-)</option>
              <option value="tambah">Tambah Stok (+)</option>
            </select>
          </div>

          <div className="form-group">
            <label>Jumlah Unit *</label>
            <input
              type="number"
              min={1}
              value={form.jumlah}
              onChange={(e) => setForm({ ...form, jumlah: e.target.value })}
              disabled={saving}
            />
          </div>

          <div className="form-group">
            <label>Kategori Alasan *</label>
            <select
              value={form.kategoriAlasan}
              onChange={(e) =>
                setForm({ ...form, kategoriAlasan: e.target.value })
              }
              disabled={saving}
            >
              <option value="">— Pilih Kategori —</option>
              {kategoriAlasan.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group full">
            <label>Detail Keterangan / Berita Acara *</label>
            <textarea
              rows={2}
              value={form.alasan}
              onChange={(e) => setForm({ ...form, alasan: e.target.value })}
              placeholder="Contoh: 5 strip rusak akibat kebocoran rak penyimpanan B-02"
              disabled={saving}
            />
          </div>
        </div>

        {selected && (
          <div className="meta-grid" style={{ marginTop: 18 }}>
            <div className="meta-item">
              <div className="meta-label">Stok Tercatat Saat Ini</div>
              <div className="meta-value">
                {fmt(selected.stok)} {selected.obat.satuan}
              </div>
            </div>
            <div className="meta-item">
              <div className="meta-label">Estimasi Stok Setelah Koreksi</div>
              <div
                className="meta-value"
                style={{
                  color: stokSetelah < 0 ? "var(--danger)" : "var(--primary)",
                }}
              >
                {fmt(stokSetelah)} {selected.obat.satuan}
              </div>
            </div>
          </div>
        )}

        <div
          className="form-actions"
          style={{ marginTop: 18, marginBottom: 0 }}
        >
          <button
            className="btn btn-primary"
            onClick={handleSimpan}
            disabled={!valid || saving}
          >
            {saving ? "Menyimpan..." : "Simpan Penyesuaian Stok"}
          </button>
        </div>
      </div>
    </>
  );
}

// ============================================================
// TAB 3: RIWAYAT GABUNGAN
// ============================================================
function RiwayatGabungan({ refreshKey }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [filterTipe, setFilterTipe] = useState("");

  useEffect(() => {
    const fetchRiwayat = async () => {
      setLoading(true);
      try {
        const res = await api.get("/penyesuaian");
        setData(Array.isArray(res) ? res : []);
      } catch (err) {
        console.error("[RiwayatGabungan] Gagal fetch:", err);
        setErrorMsg("Gagal memuat riwayat penyesuaian.");
      } finally {
        setLoading(false);
      }
    };
    fetchRiwayat();
  }, [refreshKey]);

  const filtered = data.filter((d) => !filterTipe || d.tipe === filterTipe);

  return (
    <div className="card">
      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="filter-bar">
        <select
          value={filterTipe}
          onChange={(e) => setFilterTipe(e.target.value)}
        >
          <option value="">Semua Tipe Dokumen</option>
          <option value="opname">Stock Opname</option>
          <option value="manual">Penyesuaian Manual</option>
        </select>
        <span className="spacer" />
        <span className="badge badge-gray">{filtered.length} dokumen</span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nomor Dokumen</th>
              <th>Tipe</th>
              <th>Tanggal</th>
              <th>Catatan</th>
              <th style={{ textAlign: "right" }}>Item Disesuaikan</th>
              <th>Petugas</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    Memuat riwayat penyesuaian...
                  </div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    Belum ada riwayat penyesuaian stok.
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((d) => {
                const itemsAdjusted =
                  d.items?.filter((i) => i.selisih !== 0).length || 0;
                return (
                  <tr key={d.id}>
                    <td>
                      <code>{d.nomor}</code>
                    </td>
                    <td>
                      <span
                        className={`badge ${d.tipe === "opname" ? "badge-info" : "badge-warning"}`}
                      >
                        {d.tipe === "opname" ? "Stock Opname" : "Manual"}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {String(d.tanggal).slice(0, 10)}
                    </td>
                    <td style={{ fontSize: 13 }}>{d.catatan || "-"}</td>
                    <td className="num-col">{itemsAdjusted} item</td>
                    <td className="cell-title">{d.petugas?.nama || "-"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
