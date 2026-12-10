function getResponseLayers(response) {
  const layers = [];
  const queue = [response];
  const visited = new Set();
  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);
    layers.push(current);
    for (const key of ["data", "Data", "result", "Result", "customer", "Customer", "profile", "Profile"]) {
      if (current[key] && typeof current[key] === "object") queue.push(current[key]);
    }
  }
  return layers;
}

export function getApiError(response, fallback) {
  const failed = getResponseLayers(response).find(
    (layer) =>
      layer.success === false ||
      layer.Success === false ||
      layer.status === false ||
      layer.Status === false ||
      layer.error === true ||
      layer.Error === true ||
      (typeof layer.error === "string" && layer.error.trim()) ||
      (typeof layer.Error === "string" && layer.Error.trim()),
  );
  if (!failed) return "";
  const message = String(
    failed.message ||
    failed.Message ||
    failed.errorMessage ||
    failed.ErrorMessage ||
    (typeof failed.error === "string" ? failed.error : "") ||
    (typeof failed.Error === "string" ? failed.Error : ""),
  ).toLowerCase();

  if (/already registered|duplicate|already exists/.test(message)) {
    return "This mobile number is already registered. Select Existing User to sign in.";
  }
  if (/invalid|incorrect|expired/.test(message) && /otp|verification|code/.test(message)) {
    return "That verification code is incorrect or expired. Request a new code and try again.";
  }
  if (/not found|no account|does not exist/.test(message) && /customer|account|mobile|phone/.test(message)) {
    return "We couldn't find an account for this number. Select New User to register.";
  }
  if (/too many|rate limit|try again later/.test(message)) {
    return "Too many attempts. Please wait a moment before trying again.";
  }
  return fallback;
}

export function getCustomerRequestError(error, fallback) {
  const status = Number(error?.status || 0);
  let detail = String(error?.message || "");
  if (typeof error?.body === "string" && error.body.trim()) {
    try {
      const payload = JSON.parse(error.body);
      detail = String(payload.message || payload.Message || payload.error || detail);
    } catch {
      detail = error.body;
    }
  }
  const normalized = detail.toLowerCase();

  if (status === 401 || status === 403) {
    return "Your saved sign-in has expired. Please sign in again.";
  }
  if (/already registered|duplicate|already exists/.test(normalized)) {
    return "This mobile number is already registered. Select Existing User to sign in.";
  }
  if (/invalid|incorrect|expired/.test(normalized) && /otp|verification|code/.test(normalized)) {
    return "That verification code is incorrect or expired. Request a new code and try again.";
  }
  if (/not found|no account|does not exist/.test(normalized) && /customer|account|mobile|phone/.test(normalized)) {
    return "We couldn't find an account for this number. Select New User to register.";
  }
  if (/too many|rate limit|try again later/.test(normalized)) {
    return "Too many attempts. Please wait a moment before trying again.";
  }
  if (status === 0 || /network error|failed to fetch|timed out|request timed out/i.test(normalized)) {
    return "We couldn't connect. Check your internet connection and try again.";
  }
  return fallback;
}

export function extractCustomerToken(response) {
  const tokenKeys = ["customerToken", "CustomerToken", "accessToken", "AccessToken", "token", "Token"];
  for (const layer of getResponseLayers(response)) {
    for (const key of tokenKeys) {
      if (typeof layer[key] === "string" && layer[key].trim()) return layer[key].trim();
    }
  }
  return "";
}

export function getCustomerTokenExpiry(token) {
  const payload = String(token || "").split(".")[1];
  if (!payload) return 0;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const expiry = Number(JSON.parse(decoded).exp);
    return Number.isFinite(expiry) && expiry > 0 ? expiry * 1000 : 0;
  } catch {
    return 0;
  }
}

export function normalizeCustomerProfile(response, fallback = {}) {
  const layers = getResponseLayers(response);
  const read = (...keys) => {
    for (const layer of layers) {
      for (const key of keys) {
        const value = layer[key];
        if (value !== undefined && value !== null && String(value).trim()) return String(value).trim();
      }
    }
    return "";
  };
  const firstName = read("firstName", "FirstName", "name", "Name") || fallback.firstName || "";
  const lastName = read("lastName", "LastName") || fallback.lastName || "";
  return {
    customerId: read("customerId", "CustomerId", "uidCustomerId", "UidCustomerId") || fallback.customerId || "",
    firstName,
    lastName,
    name: [firstName, lastName].filter(Boolean).join(" ") || fallback.name || "",
    countryCode: read("countryCode", "CountryCode") || fallback.countryCode || "",
    mobile: read("mobile", "Mobile", "phone", "Phone") || fallback.mobile || "",
    email: read("email", "Email") || fallback.email || "",
    dob: read("dob", "Dob", "dateOfBirth", "DateOfBirth") || fallback.dob || "",
    tableId: fallback.tableId || "",
  };
}

export function getCustomerSessionKey(companyId) {
  return `desire_customer_session:${String(companyId || "default")}`;
}

export function buildCustomerOtpPayload({
  companyId,
  countryCode,
  mobile,
  email,
  isRegistration,
  firstName,
  dob,
  tableId,
}) {
  return {
    companyId,
    countryCode,
    mobile,
    Email: email || "",
    isRegistration,
    ...(isRegistration ? { firstName, dob, ...(tableId ? { tableId } : {}) } : {}),
  };
}

export function buildCustomerVerifyPayload({ companyId, countryCode, mobile, otp }) {
  return { companyId, countryCode, mobile, otp };
}
