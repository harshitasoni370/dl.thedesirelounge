function normalizeSecurityType(value) {
  const securityType = String(value || "").trim().toLowerCase();
  if (["nopass", "open", "none"].includes(securityType)) return "nopass";
  if (["wpa", "wpa2", "wpa3"].includes(securityType)) return "WPA";
  if (securityType === "wep") return "WEP";
  return "";
}

function escapeWifiValue(value) {
  return String(value).replace(/([\\;,:"])/g, "\\$1");
}

export function hasExitedWifiSession(session = {}) {
  if (!session || typeof session !== "object") return false;

  const isExited = session.isExited ?? session.IsExited;
  const isCheckedOut = session.isCheckedOut ?? session.IsCheckedOut;
  const status = String(session.sessionStatus ?? session.SessionStatus ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  const isTrue = (value) =>
    value === true || value === 1 || String(value).trim().toLowerCase() === "true";

  return (
    isTrue(isExited) ||
    isTrue(isCheckedOut) ||
    ["exited", "checked_out", "checkedout"].includes(status)
  );
}

export function createWifiQrPayload({ ssid, password = "", securityType }) {
  if (typeof ssid !== "string" || !ssid.trim()) return "";

  const type = normalizeSecurityType(securityType);
  if (!type) return "";
  if (type !== "nopass" && (typeof password !== "string" || !password.length)) return "";

  const passwordPart = type === "nopass" ? "" : `;P:${escapeWifiValue(password)}`;
  return `WIFI:T:${type};S:${escapeWifiValue(ssid)}${passwordPart};;`;
}
