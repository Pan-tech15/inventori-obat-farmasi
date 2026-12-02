import { useState, useEffect, useMemo } from "react";
import { api } from "../../api/client";
import { exportCSV, exportPDFViaPrint } from "../../utils/export";
import LegendaTabel from "../../components/LegendaTabel";

const fmt = (n) => Number(n || 0).toLocaleString("id-ID");

const STATUS_PENERIMAAN = {
  selesai: { label: "Selesai", cls: "badge-success" },
  discrepancy: { label: "Ada Ketidaksesuaian", cls: "badge-warning" },
  parsial: { label: "Diterima Sebagian", cls: "badge-info" },
  pending: { label: "Menunggu Verifikasi", cls: "badge-gray" },
};

const TABS = [
  { key: "penerimaan", label: "Penerimaan" },
  { key: "sbbk", label: "SBBK" },
  { key: "opname", label: "Stock Opname" },
  { key: "adjustment", label: "Penyesuaian Stok" },
];

export default function MonitoringTransaksi() {
  const [tab, setTab] = useState("penerimaan");
  const [search, setSearch] = useState("");

  const [penerimaanList, setPenerimaanList] = useState([]);
  const [sbbkList, setSbbkList] = useState([]);
  const [penyesuaianList, setPenyesuaianList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      setErrorMsg("");
      try {
        const [resPenerimaan, resSbbk, resPenyesuaian] = await Promise.all([
          api.get("/penerimaan"),
          api.get("/sbbk"),
          api.get("/penyesuaian"),
        ]);
        setPenerimaanList(Array.isArray(resPenerimaan) ? resPenerimaan : []);
        setSbbkList(Array.isArray(resSbbk) ? resSbbk : []);
        setPenyesuaianList(Array.isArray(resPenyesuaian) ? resPenyesuaian : []);
      } catch (err) {
        console.error("[MonitoringTransaksi] Gagal memuat data:", err);
        setErrorMsg(err.message || "Gagal memuat data monitoring transaksi.");
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, []);

  // Flatten opname items
  const opnameItems = useMemo(() => {
    return penyesuaianList
      .filter((p) => p.tipe === "opname")
      .flatMap((so) =>
        (so.items || []).map((it) => ({
          id: `${so.id}-${it.id}`,
          nomor: so.nomor,
          tanggal: String(so.tanggal || "-").slice(0, 10),
          catatan: so.catatan || "-",
          namaObat: it.batch?.obat?.nama || "-",
          noBatch: it.batch?.noBatch || "-",
          stokSistem: Number(it.stokSistem || 0),
          stokFisik: Number(it.stokFisik || 0),
          selisih: Number(it.selisih || 0),
          kategoriAlasan: it.kategoriAlasan || "-",
          alasan: it.alasan || "-",
        })),
      );
  }, [penyesuaianList]);

  // Flatten manual adjustment items
  const adjustmentItems = useMemo(() => {
    return penyesuaianList
      .filter((p) => p.tipe === "manual")
      .flatMap((doc) =>
        (doc.items || []).map((it) => ({
          id: `${doc.id}-${it.id}`,
          tanggal: String(doc.tanggal || "-").slice(0, 10),
          referensi: doc.nomor,
          namaObat: it.batch?.obat?.nama || "-",
          noBatch: it.batch?.noBatch || "-",
          selisih: Number(it.selisih || 0),
          kategoriAlasan: it.kategoriAlasan || "-",
          alasan: it.alasan || doc.catatan || "-",
        })),
      );
  }, [penyesuaianList]);

  const handleExportCSV = () => {
    const q = search.toLowerCase();
    if (tab === "penerimaan") {
      const rows = penerimaanList.filter(
        (r) =>
          !q ||
          (r.noSPB || "").toLowerCase().includes(q) ||
          (r.noSBBK || "").toLowerCase().includes(q) ||
          (r.asal || "").toLowerCase().includes(q),
      );
      exportCSV(
        `Monitoring_Penerimaan_${new Date().toLocaleDateString("en-CA")}.csv`,
        [
          "Tanggal",
          "No SPB",
          "No SBBK",
          "Asal",
          "Sumber Anggaran",
          "Item",
          "Status",
          "Catatan",
        ],
        rows.map((r) => [
          String(r.tanggal || "").slice(0, 10),
          r.noSPB || "-",
          r.noSBBK || "-",
          r.asal || "-",
          r.sumberAnggaran || "-",
          r.items?.length || 0,
          r.status,
          r.catatan || "-",
        ]),
      );
    } else if (tab === "sbbk") {
      const rows = sbbkList.filter(
        (r) =>
          !q ||
          (r.nomor || "").toLowerCase().includes(q) ||
          (r.ifk || "").toLowerCase().includes(q),
      );
      exportCSV(
        `Monitoring_SBBK_${new Date().toLocaleDateString("en-CA")}.csv`,
        ["Nomor", "Tanggal", "IFK", "Item", "Status", "Cetak Ulang"],
        rows.map((r) => [
          r.nomor,
          String(r.tanggal || "").slice(0, 10),
          r.ifk,
          r.items?.length || 0,
          r.status,
          r.cetakUlangKe || 0,
        ]),
      );
    } else if (tab === "opname") {
      const rows = opnameItems.filter(
        (r) =>
          !q ||
          r.nomor.toLowerCase().includes(q) ||
          r.namaObat.toLowerCase().includes(q) ||
          r.noBatch.toLowerCase().includes(q),
      );
      exportCSV(
        `Monitoring_Variance_${new Date().toLocaleDateString("en-CA")}.csv`,
        [
          "No Opname",
          "Tanggal",
          "Obat",
          "Batch",
          "Stok Sistem",
          "Stok Fisik",
          "Selisih",
          "Kategori",
          "Alasan",
        ],
        rows.map((r) => [
          r.nomor,
          r.tanggal,
          r.namaObat,
          r.noBatch,
          r.stokSistem,
          r.stokFisik,
          r.selisih,
          r.kategoriAlasan,
          r.alasan,
        ]),
      );
    } else {
      const rows = adjustmentItems.filter(
        (r) =>
          !q ||
          r.namaObat.toLowerCase().includes(q) ||
          r.noBatch.toLowerCase().includes(q) ||
          r.alasan.toLowerCase().includes(q),
      );
      exportCSV(
        `Monitoring_Adjustment_${new Date().toLocaleDateString("en-CA")}.csv`,
        [
          "Tanggal",
          "Obat",
          "Batch",
          "Jenis",
          "Jumlah",
          "Kategori",
          "Alasan",
          "Referensi",
        ],
        rows.map((r) => [
          r.tanggal,
          r.namaObat,
          r.noBatch,
          r.selisih >= 0 ? "Tambah" : "Kurang",
          Math.abs(r.selisih),
          r.kategoriAlasan,
          r.alasan,
          r.referensi,
        ]),
      );
    }
  };

  if (loading) {
    return (
      <div className="card">
        <div className="empty-state">Memuat data monitoring transaksi...</div>
      </div>
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h2>Monitoring Transaksi</h2>
          <p>
            Pantau penerimaan, SBBK, stock opname, dan penyesuaian stok.
            Read-only — data hanya untuk dipantau, tidak dapat diubah.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }} className="no-print">
          <button className="btn" onClick={exportPDFViaPrint}>
            Cetak PDF
          </button>
          <button className="btn btn-primary" onClick={handleExportCSV}>
            Ekspor Excel
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="info-banner danger" style={{ marginBottom: 16 }}>
          <strong>Error:</strong> {errorMsg}
        </div>
      )}

      <div className="card">
        <div className="tabs no-print">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={tab === t.key ? "active" : ""}
              onClick={() => {
                setTab(t.key);
                setSearch("");
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="filter-bar no-print">
          <input
            placeholder="Cari..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 280 }}
          />
        </div>

        {tab === "penerimaan" && (
          <TabPenerimaan data={penerimaanList} search={search} />
        )}
        {tab === "sbbk" && <TabSBBK data={sbbkList} search={search} />}
        {tab === "opname" && <TabOpname data={opnameItems} search={search} />}
        {tab === "adjustment" && (
          <TabAdjustment data={adjustmentItems} search={search} />
        )}
      </div>
    </>
  );
}

function TabPenerimaan({ data, search }) {
  const q = search.toLowerCase();
  const rows = data.filter(
    (r) =>
      !q ||
      (r.noSPB || "").toLowerCase().includes(q) ||
      (r.noSBBK || "").toLowerCase().includes(q) ||
      (r.asal || "").toLowerCase().includes(q),
  );

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>No SPB</th>
            <th>No SBBK</th>
            <th>Asal</th>
            <th>Sumber Anggaran</th>
            <th style={{ textAlign: "right" }}>Item</th>
            <th>Status</th>
            <th>Catatan</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={8}>
                <div className="empty-state">Tidak ada penerimaan.</div>
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const st = STATUS_PENERIMAAN[r.status] || {
                label: r.status,
                cls: "badge-gray",
              };
              return (
                <tr key={r.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {String(r.tanggal || "").slice(0, 10)}
                  </td>
                  <td>
                    <code>{r.noSPB || "-"}</code>
                  </td>
                  <td>
                    <code>{r.noSBBK || "-"}</code>
                  </td>
                  <td>{r.asal || "-"}</td>
                  <td>{r.sumberAnggaran || "-"}</td>
                  <td style={{ textAlign: "right" }}>{r.items?.length || 0}</td>
                  <td>
                    <span className={`badge ${st.cls}`}>{st.label}</span>
                  </td>
                  <td style={{ fontSize: 12, color: "var(--gray-600)" }}>
                    {r.catatan || "-"}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

function TabSBBK({ data, search }) {
  const q = search.toLowerCase();
  const rows = data.filter(
    (r) =>
      !q ||
      (r.nomor || "").toLowerCase().includes(q) ||
      (r.ifk || "").toLowerCase().includes(q),
  );

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nomor</th>
            <th>Tanggal</th>
            <th>IFK</th>
            <th style={{ textAlign: "right" }}>Item</th>
            <th>Status</th>
            <th style={{ textAlign: "right" }}>Cetak Ulang</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={6}>
                <div className="empty-state">Tidak ada SBBK.</div>
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const itemCount = r.items?.length || 0;
              const isDraft = r.status === "draft";
              return (
                <tr key={r.id} style={isDraft ? { background: "#fffaeb" } : {}}>
                  <td>
                    <code>{r.nomor}</code>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {String(r.tanggal || "").slice(0, 10)}
                  </td>
                  <td>{r.ifk}</td>
                  <td style={{ textAlign: "right" }}>{itemCount}</td>
                  <td>
                    <span
                      className={`badge ${isDraft ? "badge-warning" : "badge-success"}`}
                    >
                      {isDraft ? "Draft" : "Terbit"}
                    </span>
                  </td>
                  <td style={{ textAlign: "right" }}>{r.cetakUlangKe || 0}×</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

function TabOpname({ data, search }) {
  const q = search.toLowerCase();
  const rows = data.filter(
    (r) =>
      !q ||
      r.nomor.toLowerCase().includes(q) ||
      r.namaObat.toLowerCase().includes(q) ||
      r.noBatch.toLowerCase().includes(q),
  );

  const totalVariance = rows.reduce((s, r) => s + r.selisih, 0);
  const itemBerselisih = rows.filter((r) => r.selisih !== 0).length;

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">Item Diperiksa</div>
          <div className="value">{fmt(rows.length)}</div>
        </div>
        <div className="stat-card">
          <div className="label">Item Berselisih</div>
          <div
            className="value"
            style={{
              color: itemBerselisih > 0 ? "var(--warning)" : "var(--success)",
            }}
          >
            {fmt(itemBerselisih)}
          </div>
        </div>
        <div className="stat-card">
          <div className="label">Total Variance</div>
          <div
            className="value"
            style={{
              color: totalVariance === 0 ? "var(--success)" : "var(--warning)",
            }}
          >
            {totalVariance > 0 ? `+${totalVariance}` : totalVariance}
          </div>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>No Opname</th>
              <th>Tanggal</th>
              <th>Obat</th>
              <th>Batch</th>
              <th style={{ textAlign: "right" }}>Stok Sistem</th>
              <th style={{ textAlign: "right" }}>Stok Fisik</th>
              <th style={{ textAlign: "right" }}>Selisih</th>
              <th>Kategori Alasan</th>
              <th>Alasan</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={9}>
                  <div className="empty-state">Tidak ada variance opname.</div>
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <code>{r.nomor}</code>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{r.tanggal}</td>
                  <td>{r.namaObat}</td>
                  <td>
                    <code>{r.noBatch}</code>
                  </td>
                  <td style={{ textAlign: "right" }}>{fmt(r.stokSistem)}</td>
                  <td style={{ textAlign: "right" }}>{fmt(r.stokFisik)}</td>
                  <td style={{ textAlign: "right" }}>
                    <span
                      className={`badge ${r.selisih === 0 ? "badge-success" : r.selisih > 0 ? "badge-info" : "badge-warning"}`}
                    >
                      {r.selisih > 0 ? `+${r.selisih}` : r.selisih}
                    </span>
                  </td>
                  <td style={{ fontSize: 12 }}>{r.kategoriAlasan}</td>
                  <td style={{ fontSize: 12 }}>{r.alasan}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <LegendaTabel
        items={[
          {
            symbol: "+",
            color: "plus",
            label: "stok fisik lebih dari sistem (surplus)",
          },
          {
            symbol: "−",
            color: "minus",
            label: "stok fisik kurang dari sistem (defisit)",
          },
        ]}
      />
    </>
  );
}

function TabAdjustment({ data, search }) {
  const q = search.toLowerCase();
  const rows = data.filter(
    (r) =>
      !q ||
      r.namaObat.toLowerCase().includes(q) ||
      r.noBatch.toLowerCase().includes(q) ||
      r.alasan.toLowerCase().includes(q),
  );

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Obat</th>
            <th>Batch</th>
            <th>Jenis</th>
            <th style={{ textAlign: "right" }}>Jumlah</th>
            <th>Kategori</th>
            <th>Alasan</th>
            <th>Referensi</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={8}>
                <div className="empty-state">Tidak ada penyesuaian stok.</div>
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: "nowrap" }}>{r.tanggal}</td>
                <td>{r.namaObat}</td>
                <td>
                  <code>{r.noBatch}</code>
                </td>
                <td>
                  <span
                    className={`badge ${r.selisih >= 0 ? "badge-success" : "badge-warning"}`}
                  >
                    {r.selisih >= 0 ? "Tambah" : "Kurang"}
                  </span>
                </td>
                <td style={{ textAlign: "right" }}>
                  {fmt(Math.abs(r.selisih))}
                </td>
                <td style={{ fontSize: 12 }}>{r.kategoriAlasan}</td>
                <td style={{ fontSize: 12 }}>{r.alasan}</td>
                <td>
                  <code>{r.referensi}</code>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
