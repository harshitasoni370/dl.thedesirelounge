function parseDomains(websiteInfo) {
  const domainsJson = websiteInfo?.domainsJson;
  if (!domainsJson) return [];

  let domains;
  try {
    domains = typeof domainsJson === "string" ? JSON.parse(domainsJson) : domainsJson;
  } catch (error) {
    console.error("Website domainsJson is not valid JSON:", error);
    return [];
  }

  if (!Array.isArray(domains)) {
    console.error("Website domainsJson must be a JSON array.");
    return [];
  }

  return domains;
}

function getHostname(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function getTenantKey(hostname) {
  return hostname
    .replace(/^(?:app|dl|www)[.-]/i, "")
    .replace(/\.cylsysuat\.com$/i, "")
    .split(".")[0];
}

function getDomainHost(entry) {
  return getHostname(entry?.domain || entry?.url);
}

function isUatHost(hostname) {
  return hostname.includes("uat");
}

export function getApiEnvironment(apiBaseUrl) {
  const hostname = new URL(apiBaseUrl).hostname.toLowerCase();
  return hostname.includes("uat") ? "uat" : "production";
}

function findDomainForSite(domains, appType, websiteInfo, environment) {
  const websiteHost = getHostname(websiteInfo?.domain) ||
    (typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "");
  const tenantKey = getTenantKey(websiteHost);
  if (!tenantKey) return null;

  const matchingDomains = domains
    .filter((entry) => {
      if (typeof entry?.appType !== "string" || entry.appType.toUpperCase() !== appType.toUpperCase()) {
        return false;
      }
      return getTenantKey(getDomainHost(entry)) === tenantKey;
    });

  const preferUat = String(environment).toLowerCase() === "uat";
  return matchingDomains.find(
    (entry) => isUatHost(getDomainHost(entry)) === preferUat,
  ) || matchingDomains[0] || null;
}

export function getDefaultMenuAppUrl(hostname, configuredWebsiteDomain) {
  const host = String(hostname || "").toLowerCase();
  const tenantDomain = host.replace(/^(dl-|dl\.|www\.)/i, "");
  const isLocalHost =
    !tenantDomain ||
    tenantDomain === "localhost" ||
    tenantDomain === "::1" ||
    /^127\./.test(tenantDomain) ||
    tenantDomain.endsWith(".localhost");

  if (isLocalHost) {
    const configuredHost = String(configuredWebsiteDomain || "").toLowerCase();
    if (
      configuredHost &&
      configuredHost !== "localhost" &&
      configuredHost !== "::1" &&
      !configuredHost.startsWith("127.") &&
      !configuredHost.endsWith(".localhost")
    ) {
      return getDefaultMenuAppUrl(configuredHost);
    }
    return "";
  }
  if (/^dl-/i.test(host)) return `https://app-${tenantDomain}`;
  return `https://app.${tenantDomain}`;
}

export function getWebsiteDomain() {
  const hostname = typeof window !== "undefined" ? window.location.hostname : "";
  const isLocalHost =
    hostname === "localhost" ||
    hostname === "::1" ||
    hostname.startsWith("127.") ||
    hostname.endsWith(".localhost");
  const localDomainOverride = import.meta.env.VITE_WEBSITE_DOMAIN?.trim();

  return isLocalHost ? (localDomainOverride || "") : hostname;
}

export function getDomainUrl(websiteInfo, appType, fallbackUrl, environment = "production") {
  const domain = findDomainForSite(
    parseDomains(websiteInfo),
    appType,
    websiteInfo,
    environment,
  );
  if (!domain) return fallbackUrl;

  const candidate = domain.url || (domain.domain ? `https://${domain.domain}` : "");
  try {
    const url = new URL(candidate);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
      throw new Error("Domain URL must use HTTP(S) and cannot include credentials.");
    }
    return url.toString().replace(/\/+$/, "");
  } catch (error) {
    console.error(`Website domain URL for ${appType} is invalid:`, error);
    return fallbackUrl;
  }
}

export function resolveNavigationUrl(value, websiteInfo, environment = "production") {
  if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return value;

  let url;
  try {
    url = new URL(value);
  } catch (error) {
    console.error("Navigation URL is invalid:", error);
    return value;
  }
  if (url.username || url.password) return value;

  const currentHostname =
    getHostname(websiteInfo?.domain) ||
    (typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "");
  if (!currentHostname || getTenantKey(url.hostname) !== getTenantKey(currentHostname)) {
    return value;
  }

  const appType = /^app[.-]/i.test(url.hostname)
    ? "APP"
    : /^dl[.-]/i.test(url.hostname)
      ? "DL"
      : "WEBSITE";
  const resolvedDomain = getDomainUrl(websiteInfo, appType, url.origin, environment);

  try {
    const target = new URL(resolvedDomain);
    if (target.origin === url.origin) return value;
    url.protocol = target.protocol;
    url.host = target.host;
    return url.toString();
  } catch (error) {
    console.error(`Resolved navigation domain for ${appType} is invalid:`, error);
    return value;
  }
}
