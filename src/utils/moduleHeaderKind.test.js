import test from "node:test";
import assert from "node:assert/strict";
import { getSocialConnectModules, isSocialHeader } from "./moduleHeaderKind.js";

test("recognizes social headers when their names or codes vary", () => {
  assert.equal(isSocialHeader({ headerCode: "STAY_CONNECTED", headerName: "Stay Connected" }), true);
  assert.equal(isSocialHeader({ headerCode: "SOCIAL_CONNECT", headerName: "Social Connect" }), true);
  assert.equal(isSocialHeader({ headerCode: "SOCIAL_CONNECTED", headerName: "Social Connected" }), true);
  assert.equal(isSocialHeader({ headerName: "Connect With Us" }), true);
});

test("does not classify unrelated headers as social", () => {
  assert.equal(isSocialHeader({ headerCode: "ORDER_ONLINE", headerName: "Order Online" }), false);
  assert.equal(isSocialHeader({ headerName: "Contact Us" }), false);
});

test("collects dynamic links only from active SOCIAL_CONNECT with arbitrary module names", () => {
  const instagram = { moduleName: "Instagram", url: "https://instagram.com/example" };
  const custom = { moduleName: "Our Community", url: "https://example.com/community" };
  assert.deepEqual(
    getSocialConnectModules([
      { headerCode: "STAY_CONNECTED", headerName: "Stay Connected", status: "ACTIVE", modules: [custom] },
      { headerCode: "SOCIAL_CONNECT", headerName: "Social Connect", status: "ACTIVE", modules: [instagram, custom] },
      { headerName: "Order Online", status: "ACTIVE", modules: [{ moduleName: "Delivery" }] },
      { headerName: "Connect with us", status: "INACTIVE", modules: [{ moduleName: "Hidden" }] },
    ]),
    [instagram, custom],
  );
  assert.deepEqual(
    getSocialConnectModules([
      { headerCode: "SOCIAL_CONNECT", status: "INACTIVE", modules: [instagram] },
      { headerCode: "STAY_CONNECTED", status: "ACTIVE", modules: [custom] },
    ]),
    [],
  );
});
