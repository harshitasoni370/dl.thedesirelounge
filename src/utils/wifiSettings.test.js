import test from "node:test";
import assert from "node:assert/strict";
import {
  createWifiQrPayload,
  hasActiveWifiSession,
  hasExitedWifiSession,
  normalizeWifiSettings,
} from "./wifiSettings.js";

test("normalizes the Wi-Fi API response for display and QR generation", () => {
  const settings = normalizeWifiSettings({
    success: true,
    error: false,
    data: [{
      ssid: "Guest Network",
      wifi_password: "Test@1234",
      security_type: "WPA",
    }],
  });

  assert.deepEqual(settings, {
    ssid: "Guest Network",
    password: "Test@1234",
    securityType: "WPA",
    instructions: "",
    enabled: true,
  });
  assert.equal(
    createWifiQrPayload(settings),
    "WIFI:T:WPA;S:Guest Network;P:Test@1234;;",
  );
});

test("rejects incomplete Wi-Fi API responses", () => {
  assert.throws(
    () => normalizeWifiSettings({ success: true, error: false, data: [] }),
    /no network details/,
  );
});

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
  assert.equal(hasExitedWifiSession({ sessionStatus: "bill-settled" }), true);
  assert.equal(hasExitedWifiSession({ IsClosed: true }), true);
  assert.equal(hasExitedWifiSession({ sessionStatus: "occupied" }), false);
  assert.equal(hasExitedWifiSession(null), false);
  assert.equal(hasExitedWifiSession({}), false);
});

test("recognizes active Wi-Fi sessions but not checked-out sessions", () => {
  assert.equal(hasActiveWifiSession({ sessionStatus: "ACTIVE" }), true);
  assert.equal(hasActiveWifiSession({ IsActive: true }), true);
  assert.equal(hasActiveWifiSession({ sessionStatus: "checked-in" }), true);
  assert.equal(hasActiveWifiSession({ data: { sessionStatus: "in progress" } }), true);
  assert.equal(hasActiveWifiSession({ sessionStatus: "CHECKED_OUT" }), false);
  assert.equal(hasActiveWifiSession({}), false);
});
