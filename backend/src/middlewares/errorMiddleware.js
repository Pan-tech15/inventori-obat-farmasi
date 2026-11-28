module.exports = (err, req, res, next) => {
  console.error("\n========== [BACKEND ERROR] ==========");
  console.error(`Waktu    : ${new Date().toISOString()}`);
  console.error(`Method   : ${req.method}`);
  console.error(`URL      : ${req.originalUrl}`);
  console.error(`User     :`, req.user || "(belum terautentikasi)");
  console.error(`Pesan    : ${err.message}`);
  console.error(`Stack    :`, err.stack);
  console.error("=====================================\n");

  const status = err.status || 500;
  res.status(status).json({
    message: err.message || "Terjadi kesalahan pada server",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};
