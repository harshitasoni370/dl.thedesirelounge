function readBoolean(value) {
  if (value === true || value === 1) return true;
  if (value === false || value === 0) return false;

  const normalized = String(value ?? "").trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) return true;
  if (["false", "0", "no", "n"].includes(normalized)) return false;
  return null;
}

export function extractDeviceCheckPayload(raw) {
  if (!raw || typeof raw !== "object") return null;

  const layers = [];
  let current = raw;
  while (current && typeof current === "object" && !layers.includes(current)) {
    layers.push(current);
    if (Array.isArray(current.data)) {
      current = current.data[0] || null;
    } else if (Array.isArray(current.Data)) {
      current = current.Data[0] || null;
    } else {
      current = current.data || current.Data;
    }
  }

  const payload = Object.assign({}, ...layers);
  return {
    ...payload,
    isReturning: readBoolean(
      payload.isReturning ?? payload.IsReturning ?? payload.isReturn ?? payload.IsReturn,
    ),
    customerId: payload.customerId || payload.CustomerId || null,
    firstName: payload.firstName || payload.FirstName || "",
    lastName: payload.lastName || payload.LastName || "",
    countryCode: payload.countryCode || payload.CountryCode || null,
    mobile: payload.mobile || payload.Mobile || null,
    dob: payload.dob || payload.Dob || payload.dateOfBirth || payload.DateOfBirth || null,
  };
}

export function isReturningCustomerPayload(payload) {
  return Boolean(payload && (payload.isReturning === true || payload.customerId || payload.mobile));
}
