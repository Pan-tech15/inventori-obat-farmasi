module.exports = (req, res, next) => {
  const start = Date.now();
  const { method, originalUrl } = req;

  res.on("finish", () => {
    const duration = Date.now() - start;
    const status = res.statusCode;
    const statusLabel =
      status >= 500 ? "🔴 500" : status >= 400 ? "🟠 4xx" : "🟢 2xx";
    console.log(
      `[${new Date().toISOString()}] ${statusLabel} ${method} ${originalUrl} — ${duration}ms`,
    );
  });

  next();
};
