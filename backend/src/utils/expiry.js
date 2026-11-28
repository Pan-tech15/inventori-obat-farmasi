// Helper expiry seragam: 180 hari (merah), 240 hari (kuning), > 240 (hijau)
const getExpiryInfo = (batch) => {
  const d = Math.ceil((new Date(batch.expiry) - new Date()) / 86400000);
  if (d < 0) {
    return {
      status: "expired",
      days: d,
      label: `Kedaluwarsa ${Math.abs(d)} hari lalu`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 180) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "danger",
      badgeClass: "badge-danger",
    };
  }
  if (d <= 240) {
    return {
      status: "normal",
      days: d,
      label: `${d} hari lagi`,
      color: "warning",
      badgeClass: "badge-warning",
    };
  }
  return {
    status: "normal",
    days: d,
    label: `${d} hari lagi`,
    color: "safe",
    badgeClass: "badge-success",
  };
};

module.exports = { getExpiryInfo };
