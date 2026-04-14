const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json")
    ? await response.json()
    : { error: await response.text() };

  if (!response.ok) {
    throw new Error(payload.error || "Request failed.");
  }

  return payload;
}

export function getConnectionStatus() {
  return request("/api/connection/status");
}

export function connectApi({ providerName, apiKey, baseUrl }) {
  return request("/api/connection/connect", {
    method: "POST",
    body: JSON.stringify({ providerName, apiKey, baseUrl }),
  });
}

export function runAutomation({
  providerName,
  firstWaveCount,
  secondWaveDelayMinutes,
}) {
  return request("/api/automation/run", {
    method: "POST",
    body: JSON.stringify({ providerName, firstWaveCount, secondWaveDelayMinutes }),
  });
}

export function fetchLogs(limit = 150) {
  return request(`/api/automation/logs?limit=${limit}`);
}
