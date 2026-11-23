const DEFAULT_TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(message, { status = 0, url = "", body = "" } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.url = url;
    this.body = body;
  }
}

function buildQuery(params, includeEmptyParams = []) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      (value !== "" || includeEmptyParams.includes(key))
    ) {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

function withTimeout(signal, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("Request timed out")), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function readJson(response, url) {
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();
  const looksLikeHtml = /^\s*<(!doctype|html)/i.test(text);
  const displayUrl = url.split("?")[0];

  if (!response.ok) {
    let responseMessage = text.slice(0, 300);
    try {
      const payload = JSON.parse(text);
      if (payload && typeof payload === "object") {
        const detail = [payload.message, payload.title, payload.error].find(
          (value) => typeof value === "string" && value.trim(),
        );
        if (detail) responseMessage = detail.slice(0, 300);
      }
    } catch {
      if (looksLikeHtml) responseMessage = "The API returned an HTML error page.";
    }

    const message = response.status === 415
      ? "The Custom Moments API requires a request body, but browsers cannot send a body with GET. The backend must accept query parameters."
      : `Request failed (HTTP ${response.status})${responseMessage ? `: ${responseMessage}` : "."}`;
    throw new ApiError(
      `${message} URL: ${displayUrl}`,
      { status: response.status, url, body: text.slice(0, 300) },
    );
  }

  if (!text && contentType.includes("json")) return null;
  if (!text) {
    throw new ApiError(
      `The API returned an empty response (HTTP ${response.status}) without a JSON payload. URL: ${displayUrl}`,
      { status: response.status, url },
    );
  }

  try {
    return JSON.parse(text);
  } catch {
    const message = looksLikeHtml
      ? `The API returned HTML instead of JSON (HTTP ${response.status}). Check the configured upstream URL. URL: ${displayUrl}`
      : `The API returned a non-JSON response (HTTP ${response.status}, Content-Type: ${contentType || "missing"}). URL: ${displayUrl}`;
    throw new ApiError(message, { status: response.status, url, body: text.slice(0, 200) });
  }
}

async function rawRequest(url, { method = "GET", params, headers, body, signal, timeoutMs, includeEmptyParams, cache }) {
  const fullUrl = `${url}${buildQuery(params, includeEmptyParams)}`;
  const { signal: timedSignal, clear } = withTimeout(signal, timeoutMs || DEFAULT_TIMEOUT_MS);
  try {
    const response = await fetch(fullUrl, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: timedSignal,
      credentials: "omit",
      cache,
    });
    if (response.status === 204) return null;
    return await readJson(response, fullUrl);
  } finally {
    clear();
  }
}

export function apiRequest(url, options = {}) {
  return rawRequest(url, options);
}
