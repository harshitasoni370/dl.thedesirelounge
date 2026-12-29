const QR_ENTRY_PARAMS = new Set([
  "type",
  "location",
  "name",
  "resturant",
  "restaurant",
  "tablecode",
  "tableid",
  "tablename",
  "tablenumber",
  "tableno",
  "sessionid",
  "tablesessionid",
  "tid",
  "sid",
  "tn",
]);
const QR_ORIGIN_PARAMS = new Set(["type", "location", "name", "resturant", "restaurant", "tablecode"]);
const TABLE_ENTRY_PARAMS = new Set([
  "tablecode",
  "tableid",
  "tablename",
  "tablenumber",
  "tableno",
  "tid",
  "tn",
]);

export function isQrEntry(search) {
  const params = new URLSearchParams(search);
  return Array.from(params.entries()).some(([key, value]) => QR_ENTRY_PARAMS.has(key.toLowerCase()) && Boolean(value));
}

export function isRestaurantTableEntry(search, qrContext = null, selectedTableId = "") {
  const params = new URLSearchParams(search);
  const hasTableParam = Array.from(params.entries()).some(
    ([key, value]) =>
      TABLE_ENTRY_PARAMS.has(key.toLowerCase()) && Boolean(String(value || "").trim()),
  );
  if (hasTableParam) return true;
  if (String(selectedTableId || "").trim()) return true;

  const data = qrContext?.data;
  if (!data || typeof data !== "object") return false;

  return [
    data.tableId,
    data.tableCode,
    data.tableNumber,
    data.tableNo,
    data.tableName,
  ].some((value) => Boolean(String(value || "").trim()));

}

export function appendQrOriginParams(search, targetParams) {
  if (!isQrEntry(search)) return;

  new URLSearchParams(search).forEach((value, key) => {
    if (QR_ORIGIN_PARAMS.has(key.toLowerCase()) && value) targetParams.set(key, value);
  });
}
