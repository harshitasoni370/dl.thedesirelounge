import test from "node:test";
import assert from "node:assert/strict";
import { apiRequest } from "./apiClient.js";

test("forwards the requested cache mode to fetch", async () => {
  const originalFetch = globalThis.fetch;
  let requestOptions;
  globalThis.fetch = async (_url, options) => {
    requestOptions = options;
    return new Response("[]", {
      headers: { "content-type": "application/json" },
    });
  };

  try {
    await apiRequest("https://example.test/modules", { cache: "no-store" });
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(requestOptions.cache, "no-store");
});

function mockResponse({ status = 200, contentType = null, body = "" } = {}) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: {
      get(name) {
        return name.toLowerCase() === "content-type" ? contentType : null;
      },
    },
    async text() {
      return body;
    },
  };
}

test("parses a JSON API body when the response omits Content-Type", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => mockResponse({ body: '{"isReturning":true}' });

  try {
    assert.deepEqual(await apiRequest("/api/QR/checkDevice"), { isReturning: true });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reports the status and URL for an API error without a body", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => mockResponse({ status: 502 });

  try {
    await assert.rejects(
      apiRequest("/api/QR/checkDevice"),
      (error) =>
        error.status === 502 &&
        error.url === "/api/QR/checkDevice" &&
        /HTTP 502/.test(error.message),
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("reports the content type and URL for a non-JSON API response", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => mockResponse({
    contentType: "text/plain",
    body: "Service unavailable",
  });

  try {
    await assert.rejects(
      apiRequest("/api/QR/checkDevice"),
      /non-JSON response \(HTTP 200, Content-Type: text\/plain\).*\/api\/QR\/checkDevice/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
