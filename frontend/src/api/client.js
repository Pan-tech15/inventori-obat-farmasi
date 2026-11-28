const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Utility: Ambil token dari session
const getToken = () => {
  try {
    const session = JSON.parse(localStorage.getItem("session") || "null");
    return session?.token || null;
  } catch {
    return null;
  }
};

// Utility: Logging terpusat
const logApiError = (context, error, extra = {}) => {
  console.group(`%c[API ERROR] ${context}`, "color:#dc2626;font-weight:bold");
  console.error("Pesan   :", error.message);
  console.error("Detail  :", extra);
  console.error("Stack   :", error.stack);
  console.groupEnd();
};

// Utility: Wrapper fetch dengan logging
const request = async (method, endpoint, body = null, options = {}) => {
  const url = `${BASE_URL}${endpoint}`;
  const token = getToken();

  const headers = {
    "Content-Type": "application/json",
    ...(token && { Authorization: `Bearer ${token}` }),
    ...(options.headers || {}),
  };

  const config = {
    method,
    headers,
    ...(body && { body: JSON.stringify(body) }),
  };

  const startedAt = Date.now();
  console.log(`%c→ [${method}] ${endpoint}`, "color:#6b7280", body || "");

  try {
    const res = await fetch(url, config);
    const duration = Date.now() - startedAt;

    let data = null;
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      data = await res.json();
    } else {
      data = await res.text();
    }

    if (!res.ok) {
      const apiError = new Error(
        data?.message || `HTTP ${res.status} pada ${method} ${endpoint}`,
      );
      apiError.status = res.status;
      apiError.response = data;
      throw apiError;
    }

    console.log(
      `%c← [${res.status}] ${endpoint} (${duration}ms)`,
      "color:#10b981",
      data,
    );
    return data;
  } catch (err) {
    // Error jaringan (mis. backend mati)
    if (err.name === "TypeError" && err.message.includes("fetch")) {
      const networkError = new Error(
        "Tidak dapat terhubung ke server. Pastikan backend berjalan di http://localhost:5000",
      );
      logApiError(`${method} ${endpoint}`, networkError, {
        url,
        kemungkinanPenyebab: "Backend belum start atau port salah",
      });
      throw networkError;
    }

    logApiError(`${method} ${endpoint}`, err, {
      url,
      status: err.status || "network",
      body,
      response: err.response,
    });
    throw err;
  }
};

export const api = {
  get: (endpoint, options) => request("GET", endpoint, null, options),
  post: (endpoint, body, options) => request("POST", endpoint, body, options),
  put: (endpoint, body, options) => request("PUT", endpoint, body, options),
  delete: (endpoint, options) => request("DELETE", endpoint, null, options),
};
