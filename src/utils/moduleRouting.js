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
  return ["menu", "menus"].includes(normalizeName(value));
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
  return STATIC_MODULE_PATHS[normalizeName(moduleName)] || "";
}

export function buildModulePageHref(module, search = "") {
  const moduleName = String(module?.moduleName || "").trim();
  const moduleId = String(module?.uidModuleId || "").trim();
  const contentType = getModuleContentType(module?.moduleType);
  const staticPath = getStaticModulePath(moduleName);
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
