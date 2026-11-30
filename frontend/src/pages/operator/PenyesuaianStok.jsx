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

  const handleSaved = () => setRefreshKey((k) => k + 1);

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Penyesuaian Stok</h2>
          <p>
            Stock opname berkala (bulanan) atau penyesuaian independen satu
            batch. Pilih tab sesuai kebutuhan.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="tabs">
          <button
            className={activeTab === "opname" ? "active" : ""}
            onClick={() => setActiveTab("opname")}
          >
            Stock Opname
          </button>
          <button
            className={activeTab === "manual" ? "active" : ""}
            onClick={() => setActiveTab("manual")}
          >
            Penyesuaian Manual
          </button>
          <button
            className={activeTab === "riwayat" ? "active" : ""}
            onClick={() => setActiveTab("riwayat")}
          >
            Riwayat
          </button>
        </div>
      </div>

      {activeTab === "opname" && <FormOpname onSaved={handleSaved} />}
      {activeTab === "manual" && <FormManual onSaved={handleSaved} />}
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
        // Hanya tampilkan batch normal
        const activeBatches = res.filter((b) => b.status === "normal");
        setRows(
          activeBatches.map((b) => ({
            batchId: b.id,
            namaObat: b.obat.nama,
            satuan: b.obat.satuan,
            noBatch: b.noBatch,
            stokSistem: b.stok,
            stokFisik: "", // Kosong wajib diisi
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

  // PERBAIKAN: Izinkan finalisasi parsial (minimal 1 item diisi)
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
        // PERBAIKAN: Hanya kirim baris yang diisi (filledRows), bukan semua rows
        items: filledRows.map((r) => ({
          batchId: r.batchId,
          stokFisik: Number(r.stokFisik),
          kategoriAlasan: r.kategoriAlasan,
          alasan: r.alasan,
        })),
      };

      const res = await api.post("/penyesuaian", payload);
      alert(res.message);

      // Reset form setelah berhasil
      const updatedBatches = await api.get("/batch");
      const activeBatches = updatedBatches.filter((b) => b.status === "normal");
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

  if (loading)
    return (
      <div className="card">
        <div className="empty-state">Memuat data batch...</div>
      </div>
    );

  return (
    <>
      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}
      <div className="card">
        <div className="section-title">Buat Stock Opname Baru</div>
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
            <label>Catatan</label>
            <input
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={saving}
            />
          </div>
        </div>
      </div>

      <div className="card">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 12,
          }}
        >
          <div className="section-title" style={{ marginBottom: 0 }}>
            Daftar Item ({filledCount} / {totalCount} terisi)
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Obat</th>
                <th>Batch</th>
                <th style={{ textAlign: "right" }}>Stok Sistem</th>
                <th style={{ textAlign: "right" }}>Stok Fisik *</th>
                <th style={{ textAlign: "right" }}>Selisih</th>
                <th>Kategori Alasan *</th>
                <th>Detail Alasan *</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const selisih = getSelisih(r);
                const needsReason = selisih !== null && selisih !== 0;
                return (
                  <tr key={r.batchId}>
                    <td style={{ fontSize: 12 }}>{r.namaObat}</td>
                    <td>
                      <code style={{ fontSize: 11 }}>{r.noBatch}</code>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {fmt(r.stokSistem)} {r.satuan}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <input
                        type="number"
                        value={r.stokFisik}
                        onChange={(e) =>
                          updateRow(i, "stokFisik", e.target.value)
                        }
                        placeholder="wajib"
                        min="0"
                        disabled={saving}
                        style={{
                          width: 100,
                          padding: "4px 8px",
                          textAlign: "right",
                          borderColor:
                            r.stokFisik === ""
                              ? "var(--warning)"
                              : "var(--gray-300)",
                        }}
                      />
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {selisih === null ? (
                        "-"
                      ) : (
                        <span
                          className={`badge ${selisih === 0 ? "badge-success" : selisih > 0 ? "badge-info" : "badge-warning"}`}
                        >
                          {selisih > 0 ? `+${selisih}` : selisih}
                        </span>
                      )}
                    </td>
                    <td>
                      {needsReason ? (
                        <select
                          value={r.kategoriAlasan}
                          onChange={(e) =>
                            updateRow(i, "kategoriAlasan", e.target.value)
                          }
                          disabled={saving}
                          style={{ width: "100%", padding: "4px 8px" }}
                        >
                          <option value="">— Pilih —</option>
                          {kategoriAlasan.map((k) => (
                            <option key={k.value} value={k.value}>
                              {k.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        "-"
                      )}
                    </td>
                    <td>
                      {needsReason ? (
                        <input
                          value={r.alasan}
                          onChange={(e) =>
                            updateRow(i, "alasan", e.target.value)
                          }
                          placeholder="Wajib diisi"
                          disabled={saving}
                          style={{ width: "100%", padding: "4px 8px" }}
                        />
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div
          style={{
            marginTop: 16,
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          <button
            className="btn btn-primary"
            onClick={handleSimpan}
            disabled={!canFinalize || saving}
          >
            {saving ? "Menyimpan..." : "Finalisasi & Sesuaikan Stok"}
          </button>
        </div>
        {!canFinalize && (
          <div
            style={{
              textAlign: "right",
              fontSize: 11,
              color: "var(--gray-600)",
              marginTop: 6,
            }}
          >
            {filledCount === 0 && "Minimal isi 1 item stok fisik. "}
            {filledCount > 0 &&
              filledCount !== totalCount &&
              `(${totalCount - filledCount} item dibiarkan kosong & tidak akan diubah). `}
            {hasNegative && "Stok fisik tidak boleh negatif. "}
            {!allAlasanFilled &&
              "Item selisih belum lengkap alasan/kategorinya."}
          </div>
        )}
      </div>
    </>
  );
}

// ============================================================
// TAB 2: FORM PENYESUAIAN MANUAL
// ============================================================
function FormManual({ onSaved }) {
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState({
    batchId: "",
    jenis: "kurang", // "tambah" atau "kurang"
    jumlah: 0,
    kategoriAlasan: "",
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
        setBatches(res.filter((b) => b.status === "normal"));
      } catch (err) {
        setErrorMsg("Gagal memuat data batch.");
      } finally {
        setLoading(false);
      }
    };
    fetchBatches();
  }, []);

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

      const res = await api.post("/penyesuaian", payload);
      setSaved({
        ...form,
        namaObat: selected.obat.nama,
        noBatch: selected.noBatch,
        stokSebelum: selected.stok,
        stokSetelah,
      });

      // Reset form
      setForm({
        batchId: "",
        jenis: "kurang",
        jumlah: 0,
        kategoriAlasan: "",
        alasan: "",
      });
      onSaved?.();

      // Refresh batches data
      const updatedBatches = await api.get("/batch");
      setBatches(updatedBatches.filter((b) => b.status === "normal"));
    } catch (err) {
      console.error("[FormManual] Gagal simpan:", err);
      setErrorMsg(err.message || "Gagal menyimpan penyesuaian.");
    } finally {
      setSaving(false);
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
      {saved && (
        <div className="info-banner success">
          <strong>✓ Penyesuaian disimpan.</strong> {saved.namaObat} batch{" "}
          <code>{saved.noBatch}</code>: stok{" "}
          {saved.jenis === "tambah" ? "bertambah" : "berkurang"} {saved.jumlah}{" "}
          unit, dari <strong>{fmt(saved.stokSebelum)}</strong> menjadi{" "}
          <strong>{fmt(saved.stokSetelah)}</strong>.
        </div>
      )}
      {errorMsg && <div className="info-banner danger">{errorMsg}</div>}

      <div className="info-banner info" style={{ fontSize: 12 }}>
        <strong>Kapan menggunakan form ini:</strong> untuk koreksi satu batch
        dengan penyebab yang sudah diketahui. Untuk verifikasi menyeluruh
        seluruh batch, gunakan tab <strong>Stock Opname</strong>.
      </div>

      <div className="card">
        <div className="section-title">Form Penyesuaian Stok</div>
        <div className="form-grid">
          <div className="form-group">
            <label>Batch *</label>
            <select
              value={form.batchId}
              onChange={(e) => setForm({ ...form, batchId: e.target.value })}
              disabled={saving}
            >
              <option value="">— Pilih Batch —</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.obat.nama} — {b.noBatch} (stok {fmt(b.stok)}{" "}
                  {b.obat.satuan})
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Jenis *</label>
            <select
              value={form.jenis}
              onChange={(e) => setForm({ ...form, jenis: e.target.value })}
              disabled={saving}
            >
              <option value="tambah">Tambah Stok</option>
              <option value="kurang">Kurangi Stok</option>
            </select>
          </div>
          <div className="form-group">
            <label>Jumlah *</label>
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
            <label>Detail Alasan *</label>
            <textarea
              rows={2}
              value={form.alasan}
              onChange={(e) => setForm({ ...form, alasan: e.target.value })}
              placeholder="Contoh: 5 tablet pecah saat penyimpanan di rak B-02"
              disabled={saving}
            />
          </div>
        </div>

        {selected && (
          <div
            style={{
              marginTop: 16,
              padding: 12,
              background: "var(--gray-50)",
              borderRadius: 8,
              fontSize: 13,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: "var(--gray-600)" }}>
                Stok Saat Ini
              </div>
              <strong>
                {fmt(selected.stok)} {selected.obat.satuan}
              </strong>
            </div>
            <div>
              <div style={{ fontSize: 11, color: "var(--gray-600)" }}>
                Stok Setelah
              </div>
              <strong
                style={{
                  color: stokSetelah < 0 ? "var(--danger)" : "var(--success)",
                }}
              >
                {fmt(stokSetelah)} {selected.obat.satuan}
              </strong>
            </div>
          </div>
        )}

        <div
          style={{
            marginTop: 16,
            display: "flex",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          <button
            className="btn btn-primary"
            onClick={handleSimpan}
            disabled={!valid || saving}
          >
            {saving ? "Menyimpan..." : "Simpan Penyesuaian"}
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
        setData(res);
      } catch (err) {
        console.error("[RiwayatGabungan] Gagal fetch:", err);
        setErrorMsg("Gagal memuat riwayat.");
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
          <option value="">Semua Tipe</option>
          <option value="opname">Stock Opname</option>
          <option value="manual">Penyesuaian Manual</option>
        </select>
        <span className="spacer" />
        <span style={{ fontSize: 12, color: "var(--gray-600)" }}>
          {filtered.length} dokumen
        </span>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nomor</th>
              <th>Tipe</th>
              <th>Tanggal</th>
              <th>Catatan</th>
              <th style={{ textAlign: "center" }}>Item Disesuaikan</th>
              <th>Petugas</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">Memuat data...</div>
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">Belum ada riwayat.</div>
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
                        {d.tipe === "opname" ? "Opname" : "Manual"}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>{d.tanggal}</td>
                    <td style={{ fontSize: 12 }}>{d.catatan || "-"}</td>
                    <td style={{ textAlign: "center" }}>
                      {itemsAdjusted} item
                    </td>
                    <td style={{ fontSize: 12 }}>{d.petugas?.nama || "-"}</td>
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
