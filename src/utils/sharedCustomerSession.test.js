import test from "node:test";
import assert from "node:assert/strict";
import {
  clearSharedCustomerSession,
  readSharedCustomerSession,
  writeSharedCustomerSession,
} from "./sharedCustomerSession.js";

test("shares sign-in and logout state between paired subdomains", () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const cookies = new Map();
  const fakeDocument = {};
  Object.defineProperty(fakeDocument, "cookie", {
    get() {
      const hostname = globalThis.window.location.hostname;
      return [...cookies.values()]
        .filter((cookie) =>
          hostname === cookie.domain || hostname.endsWith(`.${cookie.domain}`)
        )
        .map((cookie) => `${cookie.name}=${cookie.value}`)
        .join("; ");
    },
    set(value) {
      const [pair, ...attributes] = value.split("; ");
      const separator = pair.indexOf("=");
      const name = pair.slice(0, separator);
      const cookieValue = pair.slice(separator + 1);
      const domainAttribute = attributes.find((attribute) => attribute.startsWith("Domain="));
      const domain = domainAttribute?.slice("Domain=".length).replace(/^\./, "") ||
        globalThis.window.location.hostname;
      const key = `${name}|${domain}`;
      if (attributes.includes("Max-Age=0")) {
        cookies.delete(key);
        return;
      }
      cookies.set(key, { name, value: cookieValue, domain });
    },
  });
  globalThis.document = fakeDocument;
  globalThis.window = {
    location: {
      hostname: "app.thedesirelounge.com",
      origin: "https://app.thedesirelounge.com",
      protocol: "https:",
    },
  };

  try {
    const profile = { customerId: "customer-1", name: "Test Customer" };
    assert.equal(
      writeSharedCustomerSession(
        "company-1",
        { token: "customer-token", profile },
        "https://dl.thedesirelounge.com",
      ),
      true,
    );

    globalThis.window.location.hostname = "dl.thedesirelounge.com";
    globalThis.window.location.origin = "https://dl.thedesirelounge.com";
    assert.deepEqual(
      readSharedCustomerSession("company-1", "https://app.thedesirelounge.com"),
      { companyId: "company-1", token: "customer-token", profile },
    );

    clearSharedCustomerSession("company-1", "customer-token");
    globalThis.window.location.hostname = "app.thedesirelounge.com";
    globalThis.window.location.origin = "https://app.thedesirelounge.com";
    assert.equal(
      readSharedCustomerSession("company-1", "https://dl.thedesirelounge.com")?.loggedOut,
      true,
    );
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});

test("shares sign-in across local development ports even when configured app URLs differ", () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;
  const cookies = new Map();
  const fakeDocument = {};
  Object.defineProperty(fakeDocument, "cookie", {
    get() {
      return [...cookies.values()]
        .filter((cookie) => cookie.domain === globalThis.window.location.hostname)
        .map((cookie) => `${cookie.name}=${cookie.value}`)
        .join("; ");
    },
    set(value) {
      const [pair, ...attributes] = value.split("; ");
      const separator = pair.indexOf("=");
      const name = pair.slice(0, separator);
      const cookieValue = pair.slice(separator + 1);
      const domainAttribute = attributes.find((attribute) => attribute.startsWith("Domain="));
      const domain = domainAttribute?.slice("Domain=".length).replace(/^\./, "") ||
        globalThis.window.location.hostname;
      const key = `${name}|${domain}`;
      if (attributes.includes("Max-Age=0")) {
        cookies.delete(key);
        return;
      }
      cookies.set(key, { name, value: cookieValue, domain });
    },
  });
  globalThis.document = fakeDocument;
  globalThis.window = {
    location: {
      hostname: "127.0.0.1",
      origin: "http://127.0.0.1:5174",
      protocol: "http:",
    },
  };

  try {
    assert.equal(
      writeSharedCustomerSession(
        "company-1",
        { token: "customer-token", profile: { customerId: "customer-1" } },
        "https://app.thedesirelounge.com",
      ),
      true,
    );
    globalThis.window.location.origin = "http://127.0.0.1:5173";
    assert.equal(
      readSharedCustomerSession("company-1", "https://app.thedesirelounge.com")?.token,
      "customer-token",
    );
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
  }
});
