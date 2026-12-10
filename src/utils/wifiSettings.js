function normalizeSecurityType(value) {
  const securityType = String(value || "").trim().toLowerCase();
  if (["nopass", "open", "none"].includes(securityType)) return "nopass";
  if (["wpa", "wpa2", "wpa3"].includes(securityType)) return "WPA";
  if (securityType === "wep") return "WEP";
  return "";
}

export function normalizeWifiSettings(response) {
  if (!response || typeof response !== "object" || Array.isArray(response)) {
    throw new Error("The Wi-Fi settings API returned an invalid response.");
  }
  if (response.error === true || response.success === false) {
    throw new Error("The Wi-Fi settings API could not load network details.");
  }

  const records = response.data ?? response.Data;
  const settings = Array.isArray(records) ? records[0] : records;
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new Error("The Wi-Fi settings API returned no network details.");
  }

  const ssid = settings.ssid ?? settings.SSID;
  const password = settings.wifi_password ?? settings.wifiPassword ?? settings.password ?? "";
  const securityType = normalizeSecurityType(
    settings.security_type ?? settings.securityType,
  );

  if (typeof ssid !== "string" || !ssid.trim() || !securityType) {
    throw new Error("The Wi-Fi settings API returned incomplete network details.");
  }
  if (securityType !== "nopass" && (typeof password !== "string" || !password)) {
    throw new Error("The Wi-Fi settings API returned no network password.");
  }

  return {
    ssid: ssid.trim(),
    password: String(password),
    securityType,
    instructions: settings.instructions ?? settings.wifi_instructions ?? "",
    enabled: true,
  };
}

function escapeWifiValue(value) {
  return String(value).replace(/([\\;,:"])/g, "\\$1");
}

export function hasExitedWifiSession(session = {}) {
  if (!session || typeof session !== "object") return false;

  const isExited = session.isExited ?? session.IsExited;
  const isCheckedOut = session.isCheckedOut ?? session.IsCheckedOut;
  const isClosed = session.isClosed ?? session.IsClosed;
  const isSettled = session.isSettled ?? session.IsSettled;
  const status = String(session.sessionStatus ?? session.SessionStatus ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const isTrue = (value) =>
    value === true || value === 1 || String(value).trim().toLowerCase() === "true";

  return (
    isTrue(isExited) ||
    isTrue(isCheckedOut) ||
    isTrue(isClosed) ||
    isTrue(isSettled) ||
    ["exited", "checked_out", "checkedout", "closed", "settled", "bill_settled", "completed", "ended"].includes(status)
  );
}

export function hasActiveWifiSession(session = {}) {
  const visited = new Set();
  let current = session;
  const isTrue = (value) =>
    value === true || value === 1 || String(value).trim().toLowerCase() === "true";

  while (current && typeof current === "object" && !visited.has(current)) {
    visited.add(current);
    if (hasExitedWifiSession(current)) return false;

    const activeFlag = current.isActive ?? current.IsActive ??
      current.isSessionActive ?? current.IsSessionActive;
    if (isTrue(activeFlag)) return true;

    const status = String(current.sessionStatus ?? current.SessionStatus ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    if (["active", "occupied", "in_session", "checked_in", "in_progress"].includes(status)) {
      return true;
    }

    const nested = current.data ?? current.Data;
    current = Array.isArray(nested) ? nested[0] : nested;
  }

  return false;
}

export function createWifiQrPayload({ ssid, password = "", securityType }) {
  if (typeof ssid !== "string" || !ssid.trim()) return "";

  const type = normalizeSecurityType(securityType);
  if (!type) return "";
  if (type !== "nopass" && (typeof password !== "string" || !password.length)) return "";

  const passwordPart = type === "nopass" ? "" : `;P:${escapeWifiValue(password)}`;
  return `WIFI:T:${type};S:${escapeWifiValue(ssid)}${passwordPart};;`;
}
