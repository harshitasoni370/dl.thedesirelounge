// Customer sign-in shared between the Digital Lounge website (dl.*) and the
// menu app (app.*) through ONE cookie that is visible to every sub-domain of
// the site's registrable domain (for example `.thedesirelounge.com`).
//
// Rules this module guarantees:
//   * Sign-in on either site is visible on the other site.
//   * Logout on either site is visible on the other site (a "logged out"
//     marker is stored in the same cookie).
//   * The newest action always wins: an old, stale session can never bring a
//     logged-out customer back, and an old session can never replace a newer
//     sign-in.
//   * Nothing here ends a session early. A session ends only when the customer
//     logs out or the token itself expires.

const COOKIE_PREFIX = "ff_customer_session_v1_";
const SIGNED_IN_FALLBACK_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const LOGGED_OUT_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
// Browsers silently drop cookies larger than ~4096 bytes, so stay well under.
const MAX_COOKIE_VALUE_LENGTH = 3800;
// setTimeout fires immediately when the delay is above this (about 24.8 days).
export const MAX_TIMER_DELAY_MS = 2_147_483_647;

let cachedCookieDomain = { host: "", value: undefined };

function getCookieName(companyId) {
  const safeCompanyId = String(companyId || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  return `${COOKIE_PREFIX}${safeCompanyId}`;
}

function isHostOnlyHostname(hostname) {
  return (
    !hostname ||
    !hostname.includes(".") ||
    hostname.includes(":") ||
    hostname.endsWith(".localhost") ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)
  );
}

function getSecureAttribute() {
  return window.location.protocol === "https:" ? "; Secure" : "";
}

function readAllCookies() {
  return String(document.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const separator = part.indexOf("=");
      return separator === -1
        ? [part, ""]
        : [part.slice(0, separator), part.slice(separator + 1)];
    });
}

function readCookieValues(name) {
  return readAllCookies().filter(([cookieName]) => cookieName === name).map(([, value]) => value);
}

function probeCookieDomain(domain) {
  const probeName = `ff_domain_probe_${Math.random().toString(36).slice(2)}`;
  const secure = getSecureAttribute();
  try {
    document.cookie = `${probeName}=1; Path=/; Domain=${domain}; SameSite=Lax${secure}`;
    const accepted = readCookieValues(probeName).length > 0;
    document.cookie = `${probeName}=; Path=/; Domain=${domain}; Max-Age=0; SameSite=Lax${secure}`;
    return accepted;
  } catch {
    return false;
  }
}

// The cookie domain is worked out from the current hostname alone, so both
// sites always agree on it. The shortest domain the browser accepts is the
// registrable domain, which handles `.com`, `.co.uk`, `.cylsysuat.com`, etc.
// without a public-suffix list. `undefined` means a host-only cookie
// (localhost, IP addresses, or domains that cannot be shared).
function resolveCookieDomain() {
  const hostname = window.location.hostname.toLowerCase();
  if (cachedCookieDomain.host === hostname) return cachedCookieDomain.value;

  let value;
  if (!isHostOnlyHostname(hostname)) {
    const labels = hostname.split(".");
    for (let start = labels.length - 2; start >= 0; start -= 1) {
      const candidate = labels.slice(start).join(".");
      if (probeCookieDomain(candidate)) {
        value = candidate;
        break;
      }
    }
  }
  cachedCookieDomain = { host: hostname, value };
  return value;
}

// Older builds wrote the cookie with other Domain scopes (or host-only). A
// leftover copy would shadow the real one, so expire every other scope.
function expireOtherCookieScopes(name, keepDomain) {
  const hostname = window.location.hostname.toLowerCase();
  const secure = getSecureAttribute();
  const scopes = [undefined];
  if (!isHostOnlyHostname(hostname)) {
    const labels = hostname.split(".");
    for (let start = 0; start <= labels.length - 2; start += 1) {
      scopes.push(labels.slice(start).join("."));
    }
  }
  scopes.forEach((scope) => {
    if (scope === keepDomain) return;
    const domainAttribute = scope ? `; Domain=${scope}` : "";
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${domainAttribute}${secure}`;
  });
}

function encodeRecord(record) {
  return encodeURIComponent(JSON.stringify(record));
}

function writeCookie(companyId, encoded, maxAge) {
  const name = getCookieName(companyId);
  const domain = resolveCookieDomain();
  const domainAttribute = domain ? `; Domain=${domain}` : "";
  document.cookie = `${name}=${encoded}; Path=/; SameSite=Lax; Max-Age=${maxAge}${domainAttribute}${getSecureAttribute()}`;
  expireOtherCookieScopes(name, domain);
  if (!readCookieValues(name).includes(encoded)) {
    console.error("The browser did not save the shared customer sign-in cookie.");
    return false;
  }
  return true;
}

// "Version" of a stored record = when the sign-in (or the logout) happened.
function getRecordVersion(record) {
  return Number(record?.loggedOut ? record.loggedOutAt : record?.signedInAt) || 0;
}

function parseRecord(encoded, companyId) {
  try {
    const record = JSON.parse(decodeURIComponent(encoded));
    if (!record || typeof record !== "object") return null;
    if (String(record.companyId || "").toLowerCase() !== String(companyId).toLowerCase()) return null;
    return record;
  } catch (error) {
    console.error("Could not read the shared customer sign-in.", error);
    return null;
  }
}

export function readSharedCustomerSession(companyId) {
  if (!companyId) return null;
  const records = readCookieValues(getCookieName(companyId))
    .map((encoded) => parseRecord(encoded, companyId))
    .filter(Boolean)
    .filter((record) => record.loggedOut || record.token);
  if (!records.length) return null;

  // If more than one copy exists, the most recent action wins. On a tie the
  // logout marker wins, so a customer is never kept signed in by mistake.
  records.sort((a, b) => {
    const difference = getRecordVersion(b) - getRecordVersion(a);
    if (difference) return difference;
    return Number(Boolean(b.loggedOut)) - Number(Boolean(a.loggedOut));
  });
  const session = records[0];
  if (session.loggedOut) return session;
  if (session.expiresAt && Number(session.expiresAt) <= Date.now()) {
    return { companyId, token: "", loggedOut: true };
  }
  return session;
}

// A sign-in timestamp that is always newer than anything already stored, so a
// fresh login can never be rejected as "older than the last logout".
export function getNextSignInTimestamp(companyId) {
  const current = companyId ? readSharedCustomerSession(companyId) : null;
  return Math.max(Date.now(), getRecordVersion(current) + 1);
}

// True when this session was ended by a newer logout on either site.
export function isSessionRevoked(companyId, session) {
  const current = companyId ? readSharedCustomerSession(companyId) : null;
  if (!current?.loggedOut) return false;
  return !((Number(session?.signedInAt) || 0) > (Number(current.loggedOutAt) || 0));
}

export function writeSharedCustomerSession(companyId, session) {
  if (!companyId || !session?.token) return false;
  const expiresAt = Number(session.expiresAt) || 0;
  if (expiresAt && expiresAt <= Date.now()) {
    clearSharedCustomerSession(companyId, session.token);
    return false;
  }

  const signedInAt = Number(session.signedInAt) || 0;
  const current = readSharedCustomerSession(companyId);
  if (current?.loggedOut) {
    if (!(signedInAt && signedInAt > (Number(current.loggedOutAt) || 0))) return false;
  } else if (current && signedInAt < (Number(current.signedInAt) || 0)) {
    return false;
  }

  const record = { ...session, companyId, ...(signedInAt ? { signedInAt } : {}) };
  delete record.loggedOut;
  delete record.loggedOutAt;
  let encoded = encodeRecord(record);
  if (encoded.length > MAX_COOKIE_VALUE_LENGTH) {
    // The profile is optional; every site reloads it from the API using the token.
    encoded = encodeRecord({ ...record, profile: undefined });
  }
  if (encoded.length > MAX_COOKIE_VALUE_LENGTH) {
    console.error("The customer sign-in is too large to share between sites.");
    return false;
  }

  const maxAge = expiresAt
    ? Math.max(1, Math.floor((expiresAt - Date.now()) / 1000))
    : SIGNED_IN_FALLBACK_MAX_AGE_SECONDS;
  return writeCookie(companyId, encoded, maxAge);
}

export function clearSharedCustomerSession(companyId, expectedToken) {
  if (!companyId) return;
  const current = readSharedCustomerSession(companyId);
  if (expectedToken && current?.token && current.token !== expectedToken) return;
  const loggedOutAt = Math.max(Date.now(), getRecordVersion(current) + 1);
  writeCookie(
    companyId,
    encodeRecord({ companyId, token: "", loggedOut: true, loggedOutAt }),
    LOGGED_OUT_MAX_AGE_SECONDS,
  );
}

export function getSafeTimeoutDelay(milliseconds) {
  return Math.min(Math.max(Number(milliseconds) || 0, 0), MAX_TIMER_DELAY_MS);
}