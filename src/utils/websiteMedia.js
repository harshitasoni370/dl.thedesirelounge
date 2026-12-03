// Helpers for the background image returned by the WebsiteUrl/by-domain API (backgroundUrl).
// Pure functions so they can be unit-tested.

/**
 * Turns an API image path (can contain spaces, brackets, # or ?) into a safe absolute URL.
 * `resolve` maps a relative storage path to its full base URL (e.g. getImageUrl).
 * Returns "" when there is no usable image (null, {}, [], "", "null", ...) so the caller
 * keeps the static default.
 */
export function buildMediaUrl(imagePath, resolve = (path) => path, base = "http://localhost") {
  // Only a real string can be a path: null, {} (object) and [] (array) mean "no image".
  if (typeof imagePath !== "string") return "";
  const path = imagePath.trim().replace(/\\/g, "/");
  if (!path || ["null", "undefined", "{}", "[]"].includes(path.toLowerCase())) return "";
  const resolved = String(resolve(path) || "");
  if (!resolved) return "";
  if (/^data:/i.test(resolved)) return resolved;
  try {
    // '#' and '?' inside a file name must not be read as URL fragment/query.
    const safe = resolved.replace(/#/g, "%23").replace(/\?/g, "%3F");
    return new URL(safe, base).href;
  } catch {
    return "";
  }
}

export function getWebsiteBackgroundUrl(websiteInfo, resolve, base) {
  return buildMediaUrl(websiteInfo?.backgroundUrl, resolve, base);
}

export function getWebsiteConfigData(response) {
  const data = response?.data && typeof response.data === "object" ? response.data : response;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Website configuration API returned an invalid response.");
  }
  return data;
}

export function updateWebsiteBackground(currentInfo, response) {
  const data = getWebsiteConfigData(response);
  if (
    !currentInfo ||
    !Object.prototype.hasOwnProperty.call(data, "backgroundUrl") ||
    currentInfo.backgroundUrl === data.backgroundUrl
  ) {
    return currentInfo;
  }
  return { ...currentInfo, backgroundUrl: data.backgroundUrl };
}

// Escapes a URL for use inside a CSS url("...") string.
export function cssUrl(url) {
  return `url("${String(url).replace(/["\\\n\r]/g, (char) => encodeURIComponent(char))}")`;
}

export const WEBSITE_BACKGROUND_STYLE_ID = "website-background-style";

// One rule that wins over every page's own default background (inline styles included).
export function buildBackgroundCss(url) {
  return `.lounge-bg__image,.home-hero__bg,.home-hero__slide--primary{background-image:${cssUrl(url)} !important;}`;
}