import test from "node:test";
import assert from "node:assert/strict";
import { createWifiQrPayload, hasExitedWifiSession } from "./wifiSettings.js";

test("creates a directly connectable Wi-Fi QR payload and escapes reserved characters", () => {
  assert.equal(
    createWifiQrPayload({ ssid: "Cafe; Guest", password: 'a,b:c"d\\e', securityType: "WPA" }),
    'WIFI:T:WPA;S:Cafe\\; Guest;P:a\\,b\\:c\\"d\\\\e;;',
  );
});

test("creates a password-free QR payload for an open network", () => {
  assert.equal(
    createWifiQrPayload({ ssid: "Guest", securityType: "nopass" }),
    "WIFI:T:nopass;S:Guest;;",
  );
});

test("recognizes an explicit checkout signal and fails closed for active or unknown sessions", () => {
  assert.equal(hasExitedWifiSession({ sessionStatus: "CHECKED_OUT" }), true);
  assert.equal(hasExitedWifiSession({ IsExited: true }), true);
  assert.equal(hasExitedWifiSession({ isCheckedOut: "true" }), true);
  assert.equal(hasExitedWifiSession({ sessionStatus: "occupied" }), false);
  assert.equal(hasExitedWifiSession(null), false);
  assert.equal(hasExitedWifiSession({}), false);
});
