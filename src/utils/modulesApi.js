import { apiRequest } from "./apiClient";
import { API } from "../config/urls";
import { getModuleUrl, normalizeModuleUrl } from "./moduleUrl";
import { normalizeActiveStatus } from "./moduleStatus";

function unwrapHeaders(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  for (const key of ["headers", "items", "data", "result", "records"]) {
    const value = payload[key];
    if (Array.isArray(value)) return value;
    if (value && typeof value === "object") {
      const nested = unwrapHeaders(value);
      if (nested.length) return nested;
    }
  }
  return [];
}

function asText(value, fallback = "") {
  if (Array.isArray(value)) return value.join(", ");
  return value === null || value === undefined ? fallback : String(value);
}

function getModuleSubtitle(module) {
  const subtitle = [
    module.moduleSubtitle,
    module.strModuleSubtitle,
    module.strModuleDescription,
    module.strModuleDesc,
    module.moduleDescription,
    module.moduleDesc,
    module.strSubtitle,
    module.subtitle,
    module.strDescription,
    module.description,
    module.strModuleShortDescription,
    module.strShortDescription,
    module.shortDescription,
  ].find((value) => asText(value).trim());

  return asText(subtitle).trim();
}

function getModuleList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (/^\s*[\[{]/.test(value)) {
      console.error("Header module list configuration is not valid JSON:", error);
      return [];
    }
    return [value];
  }
}

function getMediaPath(value) {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  return asText(value.imageUrl || value.image || value.url || value.path).trim();
}

function getNormalizedModuleUrl(module, moduleName) {
  const value = getModuleUrl(module);
  if (!value) return "";

  try {
    return normalizeModuleUrl(value);
  } catch (error) {
    console.warn(`Ignoring invalid URL for header module "${moduleName}":`, error);
    return "";
  }
}

export function normalizeHeaderModules(payload) {
  return unwrapHeaders(payload).map((header) => {
    const modules = Array.isArray(header.modules)
      ? header.modules
          .map((mod, index) => {
            const moduleName = asText(mod.moduleName || mod.strModuleName || mod.name);
            const requestedOrder = Number(
              mod.displayOrder ??
                mod.DisplayOrder ??
                mod.sortOrder ??
                mod.SortOrder ??
                index,
            );
            return {
              uidModuleId: asText(
                mod.uidModuleId || mod.uidHeaderModuleId || mod.moduleId || mod.id,
              ),
              moduleName,
              moduleType: asText(mod.moduleType || mod.strModuleType || mod.type),
              displayOrder: Number.isFinite(requestedOrder) ? requestedOrder : index,
              subtitle: getModuleSubtitle(mod),
              url: getNormalizedModuleUrl(mod, moduleName),
              bannerImage: asText(
                mod.bannerImageUrl ||
                  mod.bannerImage ||
                  mod.strBannerImage ||
                  mod.strBannerImagePath ||
                  mod.coverImage ||
                  mod.coverImageUrl,
              ).trim(),
              galleryImages: getModuleList(
                mod.galleryImages || mod.gallery || mod.imageGallery,
              )
                .map(getMediaPath)
                .filter(Boolean),
              highlights: getModuleList(
                mod.serviceHighlights || mod.highlights || mod.features,
              )
                .map((item) =>
                  typeof item === "string"
                    ? item.trim()
                    : asText(item?.label || item?.name || item?.title).trim(),
                )
                .filter(Boolean),
              icon: asText(
                mod.logo ||
                  mod.logoUrl ||
                  mod.strLogo ||
                  mod.strLogoUrl ||
                  mod.icon ||
                  mod.imageUrl ||
                  mod.image ||
                  mod.strImagePath ||
                  mod.thumbnail,
              ),
              status: normalizeActiveStatus(mod),
            };
          })
          .sort((left, right) => left.displayOrder - right.displayOrder)
      : [];
    return {
      uidHeaderId: asText(header.uidHeaderId || header.headerId || header.id),
      headerName: asText(header.headerName || header.name),
      headerCode: asText(header.headerCode || header.code),
      status: normalizeActiveStatus(header),
      modules,
    };
  });
}

export async function fetchHeaderModules(context = {}, { signal } = {}) {
  const payload = await apiRequest(API.upstream.headerModules, {
    params: { companyId: context.companyId, branchId: context.branchId },
    signal,
    cache: "no-store",
  });

  return normalizeHeaderModules(payload);
}
