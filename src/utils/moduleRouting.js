function normalizeName(value) {
  return String(value || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[^a-z0-9]+/gi, " ")
    .trim()
    .toLowerCase();
}

export function getModuleContentType(value) {
  const type = String(value || "").trim().toLowerCase();
  if (type.includes("package")) return "package";
  if (type.includes("card")) return "card";
  return "detail";
}

const STATIC_MODULE_PATHS = {
  "playstation": "/playstation",
  "play station": "/playstation",
  "playstations": "/playstation",
  "board games": "/board-games",
  "make it your moment": "/make-it-your-moment",
  "free wifi": "/free-wifi",
  "free wi fi": "/free-wifi",
  "wi fi": "/free-wifi",
  "wifi": "/free-wifi",
  "birthday": "/birthday-celebrations",
  "birthday celebration": "/birthday-celebrations",
  "birthday celebrations": "/birthday-celebrations",
  "birthday packages": "/birthday-celebrations",
  "corporate": "/corporate-bookings",
  "corporate booking": "/corporate-bookings",
  "corporate bookings": "/corporate-bookings",
  "exclusive offer": "/exclusive-offers",
  "exclusive offers": "/exclusive-offers",
  "privilege membership": "/privilege-membership",
  "loyalty & rewards": "/loyalty-program",
  "loyalty rewards": "/loyalty-program",
  "loyalty program": "/loyalty-program",
  "layotly program": "/loyalty-program",
  "loyalty rewards": "/loyalty-program",
  "sunday brunch": "/sunday-brunch",
};

function slugify(value) {
  return normalizeName(value).replace(/\s+/g, "-") || "module";
}

const PRIVATE_EXPERIENCE_MODULE_NAMES = new Set([
  "private experience",
  "private experiences",
  "private experience enquiry",
  "private experience enquiries",
  "private experience booking",
]);

const PRIVATE_EXPERIENCE_OPTIONS = [
  {
    eventType: "Wedding / Reception",
    path: "/private-experience/wedding-reception",
    aliases: ["wedding", "wedding reception", "reception"],
    matches: /\b(wedding|reception)\b/,
  },
  {
    eventType: "Birthday / Anniversary",
    path: "/private-experience/birthday-anniversary",
    aliases: ["birthday", "birthday anniversary", "birthday celebration", "birthday celebrations", "anniversary"],
    matches: /\b(birthday|anniversary)\b/,
  },
  {
    eventType: "Catering",
    path: "/private-experience/catering",
    aliases: ["catering"],
    matches: /\bcatering\b/,
  },
  {
    eventType: "Private Gathering",
    path: "/private-experience/private-gathering",
    aliases: [
      "private gathering",
      "private event",
      "private events",
      "private function",
      "private party",
    ],
    matches: /\bprivate\b.*\b(gathering|event|events|function|functions|party|parties|dinner|celebration|celebrations)\b/,
  },
];

export function isPrivateExperienceModuleName(value) {
  return PRIVATE_EXPERIENCE_MODULE_NAMES.has(normalizeName(value));
}

export function isLoyaltyRewardsModuleName(value) {
  return /\b(loyalty|rewards?)\b/.test(normalizeName(value));
}

export function isMenuModuleName(value) {
  return /\bmenus?\b/.test(normalizeName(value));
}

export function isLiveSportsModuleName(value) {
  const name = normalizeName(value);
  return /\blive\b/.test(name) && /\bsports?\b/.test(name);
}

export function isEventsModuleName(value) {
  const name = normalizeName(value);
  return /\bevents?\b/.test(name) &&
    !/\b(corporate|birthday|anniversary|private)\b/.test(name);
}

export function isReservationModuleName(value) {
  const name = normalizeName(value);
  return (
    (/\b(reserve|reservations?|bookings?)\b/.test(name) && /\b(table|dining)\b/.test(name)) ||
    /\bbook\b.*\btable\b/.test(name)
  );
}

export function isCateringModuleName(value) {
  return /\bcatering\b/.test(normalizeName(value));
}

export function getPrivateExperienceOption(value) {
  const normalizedValue = normalizeName(value);
  return PRIVATE_EXPERIENCE_OPTIONS.find(
    (option) =>
      normalizeName(option.eventType) === normalizedValue ||
      option.aliases.includes(normalizedValue) ||
      option.matches.test(normalizedValue) ||
      option.path === String(value || "").trim().replace(/\/+$/, "").toLowerCase(),
  ) || null;
}

export function buildPrivateExperienceCheckoutHref(
  module,
  search = "",
  menuAppUrl = "",
  { eventType = "" } = {},
) {
  const moduleName = String(module?.moduleName || "").trim();
  const moduleId = String(module?.uidModuleId || "").trim();
  const selectedEventType = String(eventType || moduleName).trim();
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

  params.delete("auth");
  params.set("reservationCategory", "PRIVATE_EXPERIENCE");
  params.set("bookingType", selectedEventType || "Private Experience");
  if (selectedEventType) params.set("eventType", selectedEventType);
  if (moduleId) params.set("moduleId", moduleId);
  if (moduleName) params.set("moduleName", moduleName);
  if (module?.moduleType) params.set("moduleType", module.moduleType);

  return `${String(menuAppUrl).replace(/\/+$/, "")}/checkout?${params.toString()}`;
}

export function getStaticModulePath(moduleName) {
  const name = normalizeName(moduleName);
  const exactPath = STATIC_MODULE_PATHS[name];
  if (exactPath) return exactPath;

  if (/\bplay\s*stations?\b/.test(name)) return "/playstation";
  if (/\bboard games?\b/.test(name)) return "/board-games";
  if (
    /\b(moment|moments)\b/.test(name) &&
    /\b(make|create|design|your|custom|personalized|personalised)\b/.test(name)
  ) {
    return "/make-it-your-moment";
  }
  if (/\bwi\s*fi\b/.test(name)) return "/free-wifi";
  if (
    /\b(birthday|anniversary)\b/.test(name) &&
    /\b(package|packages|booking|bookings|experience|experiences|celebration|celebrations|event|events)\b/.test(name)
  ) {
    return "/birthday-celebrations";
  }
  if (/\bcorporate\b/.test(name)) return "/corporate-bookings";
  if (/\bexclusive\b/.test(name) && /\boffers?\b/.test(name)) return "/exclusive-offers";
  if (/\b(loyalty|rewards?)\b/.test(name)) return "/loyalty-program";
  if (/\b(privilege|membership)\b/.test(name)) return "/privilege-membership";
  if (/\bsunday\b/.test(name) && /\bbrunch\b/.test(name)) return "/sunday-brunch";
  return "";
}

export function isBirthdayPackageModule(module) {
  const name = normalizeName(module?.moduleName);
  const type = normalizeName(module?.moduleType);
  const isBirthdayRelated = /\b(birthday|celebration|anniversary)\b/.test(name);
  const isPackageModule = type.includes("package");
  const hasPackageLabel =
    /\b(package|packages|booking|bookings|experience|experiences|event|events|celebration|celebrations)\b/.test(name);

  return isBirthdayRelated && (isPackageModule || hasPackageLabel);
}

export function isCorporateBookingModule(module) {
  return /\bcorporate\b/.test(normalizeName(module?.moduleName));
}

export function getBirthdayPackageModuleId(headers = []) {
  for (const header of headers) {
    for (const module of Array.isArray(header?.modules) ? header.modules : []) {
      if (
        module.status?.toUpperCase() === "ACTIVE" &&
        isBirthdayPackageModule(module) &&
        module.uidModuleId
      ) {
        return module.uidModuleId;
      }
    }
  }
  return "";
}

export function getCorporateBookingModuleId(headers = []) {
  return getModuleIdByStaticPath(headers, "/corporate-bookings");
}

export function getModuleIdByStaticPath(headers = [], path = "") {
  if (!Array.isArray(headers)) return "";
  for (const header of headers) {
    for (const module of Array.isArray(header?.modules) ? header.modules : []) {
      if (
        module.status?.toUpperCase() === "ACTIVE" &&
        getStaticModulePathForModule(module) === path &&
        module.uidModuleId
      ) {
        return module.uidModuleId;
      }
    }
  }
  return "";
}

export function getStaticModulePathForModule(module) {
  return (
    getStaticModulePath(module?.moduleName) ||
    (isBirthdayPackageModule(module)
      ? "/birthday-celebrations"
      : isCorporateBookingModule(module)
        ? "/corporate-bookings"
        : "")
  );
}

export function buildModulePageHref(module, search = "") {
  const moduleName = String(module?.moduleName || "").trim();
  const moduleId = String(module?.uidModuleId || "").trim();
  const contentType = getModuleContentType(module?.moduleType);
  const staticPath = getStaticModulePathForModule(module);
  const pathname =
    staticPath || `/module/${contentType}/${slugify(moduleName || moduleId)}`;
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

  params.delete("packageModuleId");
  params.delete("moduleId");
  if (moduleId) params.set("moduleId", moduleId);
  if (module?.moduleType) params.set("moduleType", module.moduleType);
  if (moduleName) params.set("moduleName", moduleName);
  if (module?.subtitle) params.set("moduleSubtitle", module.subtitle);

  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}`;
}
