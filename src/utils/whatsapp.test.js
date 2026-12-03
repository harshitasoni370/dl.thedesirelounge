import test from "node:test";
import assert from "node:assert/strict";
import { notifyWhatsApp } from "./whatsapp.js";

test("navigates to the WhatsApp link in the current window", () => {
  const originalWindow = globalThis.window;
  const navigatedUrls = [];
  globalThis.window = {
    location: {
      assign: (url) => navigatedUrls.push(url),
    },
  };

  try {
    notifyWhatsApp("Table booking", "+971 50 900 2202");
    assert.deepEqual(navigatedUrls, [
      "https://wa.me/971509002202?text=Table%20booking",
    ]);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
