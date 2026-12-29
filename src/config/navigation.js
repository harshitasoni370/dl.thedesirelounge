import { URLS } from "./urls";
import {
  buildModulePageHref,
  getStaticModulePathForModule,
  isLoyaltyRewardsModuleName,
  isMenuModuleName,
  isLiveSportsModuleName,
  isEventsModuleName,
  isReservationModuleName,
  isCateringModuleName,
} from "../utils/moduleRouting";
import { resolveNavigationUrl } from "../utils/domainUrls";

export function getLoungeNavigation({
  menuAppUrl = URLS.app.menuApp,
  websiteHomeUrl = URLS.website.home,
  liveSportsUrl = URLS.website.liveSports,
  eventsUrl = URLS.website.events,
  reserveUrl = URLS.website.reserve,
  headerModules = [],
  websiteInfo,
  environment = URLS.environment,
  search = "",
} = {}) {
  const primaryNavigation = headerModules.find(
    (header) =>
      header.headerCode?.toUpperCase() === "PRIMARY_NAVIGATION" &&
      header.status?.toUpperCase() === "ACTIVE",
  );
  const staticLabels = new Set([
    "digital lounge",
    "live sports",
    "events",
    "playstation",
    "board games",
    "menu",
    "exclusive offers",
    "sunday brunch",
    "birthday celebrations",
    "corporate bookings",
    "desire privilege",
    "loyalty & rewards",
    "loyalty rewards",
    "loyalty program",
    "make it your moment",
    "today's highlights",
    "reserve a table",
    "website",
  ]);
  const getDynamicModuleHref = (module) => {
    if (isMenuModuleName(module.moduleName) && !module.url) {
      return `${menuAppUrl.replace(/\/+$/, "")}/categories`;
    }
    if (getStaticModulePathForModule(module)) {
      return buildModulePageHref(module, search);
    }
    if (isLiveSportsModuleName(module.moduleName)) return liveSportsUrl;
    if (isEventsModuleName(module.moduleName)) return eventsUrl;
    if (isReservationModuleName(module.moduleName)) return reserveUrl;
    if (module.url) {
      return resolveNavigationUrl(module.url, websiteInfo, environment);
    }
    if (isCateringModuleName(module.moduleName)) {
      return `${websiteHomeUrl.replace(/\/+$/, "")}/catering`;
    }
    return buildModulePageHref(module, search);
  };
  const dynamicLinks = (Array.isArray(primaryNavigation?.modules) ? primaryNavigation.modules : [])
    .filter(
      (module) =>
        module.status?.toUpperCase() === "ACTIVE" &&
        module.moduleName?.trim() &&
        !isLoyaltyRewardsModuleName(module.moduleName) &&
        !staticLabels.has(module.moduleName.trim().toLowerCase()),
    )
    .map((module) => ({
      label: module.moduleName.trim(),
      direct: Boolean(module.url),
      href: getDynamicModuleHref(module),
    }));

  return {
    explore: [
      { label: "Digital Lounge", href: "/" },
      { label: "Live Sports", href: liveSportsUrl },
      { label: "Events", href: eventsUrl },
      { label: "PlayStation", href: "/playstation" },
      { label: "Board Games", href: "/board-games" },
      ...dynamicLinks,
      { label: "Menu", href: `${menuAppUrl.replace(/\/+$/, "")}/categories` },
      { label: "Exclusive Offers", href: "/exclusive-offers" },
      { label: "Sunday Brunch", href: "/sunday-brunch" },
      { label: "Birthday Celebrations", href: "/birthday-celebrations" },
      { label: "Corporate Bookings", href: "/corporate-bookings" },
      { label: "Desire Privilege", href: "/privilege-membership" },
      { label: "Make It Your Moment", href: "/make-it-your-moment" },
      { label: "Today's Highlights", href: "/#highlights" },
      { label: "Reserve a Table", href: reserveUrl },
      { label: "Website", href: websiteHomeUrl },
    ],
    legal: [
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms & Conditions", href: "/terms" },
    ],
  };
}
