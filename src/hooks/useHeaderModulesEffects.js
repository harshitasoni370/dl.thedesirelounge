import { useEffect } from "react";
import { fetchHeaderModules } from "../store/slices/modulesSlice";
import { fetchCardModule } from "../store/slices/cardModuleSlice";
import { fetchPackageModuleItems } from "../store/slices/packageSlice";
import { MODULE_IDS, URLS } from "../config/urls";
import { buildMenuUrl, getModuleIdByName, resolveParam } from "../utils/appHelpers";
import { getImageUrl } from "../utils/imageUrl";
import { resolveNavigationUrl } from "../utils/domainUrls";
import {
  getSocialConnectModules,
  isSocialHeader,
} from "../utils/moduleHeaderKind";
import {
  buildModulePageHref,
  getModuleContentType,
  getStaticModulePath,
  getStaticModulePathForModule,
  getCorporateBookingModuleId,
  getModuleIdByStaticPath,
  isMenuModuleName,
  isLoyaltyRewardsModuleName,
  isLiveSportsModuleName,
  isEventsModuleName,
  isReservationModuleName,
  isCateringModuleName,
} from "../utils/moduleRouting";

const HEADER_MODULES_REFRESH_INTERVAL_MS = 15_000;

export function useHeaderModulesEffects({
  path,
  searchWithDevice,
  qrContext,
  dispatch,
  headerModulesState,
  websiteConfigStatus,
  websiteInfo,
  rootRef,
  renderedHeaderModulesRef,
  headerModulesRefreshPositionRef,
  menuAppUrl,
  liveSportsUrl,
  eventsUrl,
  websiteHomeUrl,
}) {
  useEffect(() => {
    const companyId =
      resolveParam(searchWithDevice, "companyId") || websiteInfo?.companyId;
    const branchId =
      resolveParam(searchWithDevice, "branchId") || websiteInfo?.branchId;
    if (!companyId || !branchId) return;
    const fetchModules = () => {
      const scrollY = window.scrollY;
      const documentHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
      );
      headerModulesRefreshPositionRef.current = {
        scrollY,
        wasAtBottom: documentHeight - (scrollY + window.innerHeight) <= 8,
      };
      const params = new URLSearchParams(
        searchWithDevice.startsWith("?") ? searchWithDevice.slice(1) : searchWithDevice,
      );
      params.set("companyId", companyId);
      params.set("branchId", branchId);
      return dispatch(fetchHeaderModules({ search: params.toString(), qrContext }));
    };
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") fetchModules();
    };

    fetchModules();
    const intervalId = window.setInterval(
      refreshIfVisible,
      HEADER_MODULES_REFRESH_INTERVAL_MS,
    );
    window.addEventListener("focus", refreshIfVisible);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshIfVisible);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [
    path,
    searchWithDevice,
    qrContext,
    dispatch,
    websiteInfo?.companyId,
    websiteInfo?.branchId,
  ]);

  useEffect(() => {
    let overrides = null;
    const cardModulePaths = [
      "/playstation",
      "/board-games",
      "/make-it-your-moment",
      "/corporate-bookings",
    ];
    if (cardModulePaths.includes(path)) {
      if (headerModulesState.status === "failed") {
        console.error("Unable to load header modules", headerModulesState.error);
        return undefined;
      }
      if (headerModulesState.status !== "succeeded") return undefined;
      const moduleId = getModuleIdByStaticPath(headerModulesState.items, path);
      if (!moduleId) {
        console.error(`Active module for ${path} was not found in header modules.`);
        return undefined;
      }
      overrides = { moduleId };
    }
    if (
      !overrides ||
      websiteConfigStatus !== "succeeded" ||
      !websiteInfo?.companyId ||
      !websiteInfo?.branchId
    ) return undefined;
    dispatch(fetchCardModule({ search: searchWithDevice, qrContext, overrides }));
    return undefined;
  }, [path, searchWithDevice, qrContext, websiteConfigStatus, websiteInfo?.companyId, websiteInfo?.branchId, headerModulesState, dispatch]);

  useEffect(() => {
    const urlModuleId = new URLSearchParams(searchWithDevice).get("moduleId");
    let overrides = null;
    if (path === "/exclusive-offers") {
      overrides = { moduleId: urlModuleId || MODULE_IDS.exclusiveOffers };
    } else if (path === "/corporate-bookings") {
      const configuredModuleId = getCorporateBookingModuleId(headerModulesState.items);
      overrides = {
        moduleId:
          urlModuleId ||
          configuredModuleId ||
          (["succeeded", "failed"].includes(headerModulesState.status)
            ? MODULE_IDS.corporatePackages || MODULE_IDS.packages
            : ""),
      };
    }

    if (
      !overrides ||
      websiteConfigStatus !== "succeeded" ||
      !websiteInfo?.companyId ||
      !websiteInfo?.branchId
    ) return undefined;
    dispatch(fetchPackageModuleItems({ search: searchWithDevice, qrContext, overrides }));
    return undefined;
  }, [
    path,
    searchWithDevice,
    qrContext,
    websiteConfigStatus,
    websiteInfo?.companyId,
    websiteInfo?.branchId,
    headerModulesState,
    dispatch,
  ]);

  useEffect(() => {
    if (path !== "/") {
      renderedHeaderModulesRef.current = null;
      return undefined;
    }

    const root = rootRef.current;
    if (!root) return undefined;

    const { items: headers, status, error } = headerModulesState;
    if (status === "loading" || status === "idle") return undefined;
    if (status === "failed") {
      console.error("Unable to load header modules", error);
      return undefined;
    }

    const headerModulesSignature = JSON.stringify(headers);
    if (
      renderedHeaderModulesRef.current?.root === root &&
      renderedHeaderModulesRef.current.signature === headerModulesSignature
    ) {
      headerModulesRefreshPositionRef.current = null;
      return undefined;
    }
    const refreshPosition = headerModulesRefreshPositionRef.current;
    const scrollY = refreshPosition?.scrollY ?? window.scrollY;
    const wasAtBottom = refreshPosition
      ? refreshPosition.wasAtBottom
      : Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) -
          (scrollY + window.innerHeight) <=
        8;

    const isDashboard = root.classList.contains("home-dashboard");
    const sectionConfigs = {
      MAIN_SECTION: { selector: "#services", kind: "service" },
      ORDER_ONLINE: { selector: "#order-online", kind: "service" },
      DINING: { kind: "service" },
    };
    if (!isDashboard) {
      root
        .querySelectorAll("#services, #order-online, #connect-social, [data-module-header-section]")
        .forEach((section) => {
          section.hidden = true;
        });
    }

    const normalizeName = (value) =>
      String(value || "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim().toLowerCase();
    const isActive = (value) => String(value || "").toUpperCase() === "ACTIVE";
    const moduleAliases = { "noon food": "noon" };
    if (isDashboard) {
      root
        .querySelectorAll('[data-module-header-section], section[id^="module-header-"]')
        .forEach((section) => section.remove());
      ["#discover", "#celebrate", "#services", "#order-online", "#connect-social"].forEach(
        (selector) => {
          const section = root.querySelector(selector);
          if (section) section.hidden = true;
        },
      );
      root
        .querySelectorAll(
          "#discover .dashboard-card, #celebrate .dashboard-card, #services .dashboard-card, .dashboard-partners a, .dashboard-social a",
        )
        .forEach((module) => {
          module.hidden = true;
        });
    }
    const setSectionModuleDestination = (link, url) => {
      if (!url) return;
      delete link.dataset.reservationCheckout;
      link.href = url;
      link.dataset.moduleDestination = "true";
      if (/^https?:\/\//i.test(url)) {
        link.target = "_self";
        link.rel = "noopener noreferrer";
      } else {
        link.removeAttribute("target");
        link.removeAttribute("rel");
      }
    };
    const setReservationDestination = (link) => {
      link.href = "#reserve";
      link.removeAttribute("target");
      link.removeAttribute("rel");
      delete link.dataset.moduleDestination;
      link.dataset.reservationCheckout = "true";
    };
    const resolveModuleDestination = (module, existingHref = "") => {
      const moduleName = module.moduleName || "";
      const isLiveSportsModule = isLiveSportsModuleName(moduleName);
      const isEventsModule = isEventsModuleName(moduleName);
      const isReservationModule = isReservationModuleName(moduleName);
      const isCateringModule = isCateringModuleName(moduleName);

      if (isMenuModuleName(moduleName) && !module.url) {
        return {
          href: buildMenuUrl(searchWithDevice, qrContext, "/categories", undefined, menuAppUrl),
          direct: true,
        };
      }
      if (!module.url && getStaticModulePath(moduleName) === "/free-wifi") {
        return { href: `/free-wifi${searchWithDevice}` };
      }
      if (getStaticModulePathForModule(module)) {
        return { href: buildModulePageHref(module, searchWithDevice) };
      }
      if (isReservationModule) {
        return { href: "#reserve", reservation: true };
      }
      if (isLiveSportsModule) {
        return { href: liveSportsUrl, preserveContext: true };
      }
      if (isEventsModule) {
        return { href: eventsUrl, preserveContext: true };
      }
      if (module.url) {
        return {
          href: resolveNavigationUrl(module.url, websiteInfo, URLS.environment),
          external: true,
        };
      }

      const hasModulePage =
        getStaticModulePath(moduleName) ||
        getModuleContentType(module.moduleType) !== "detail" ||
        !existingHref;
      if (!hasModulePage) return { href: existingHref };
      return {
        href: isCateringModule
          ? `${websiteHomeUrl.replace(/\/+$/, "")}/catering`
          : buildModulePageHref(module, searchWithDevice),
      };
    };
    const applyModuleDestination = (link, destination) => {
      if (!destination) return;
      if (destination.reservation) {
        setReservationDestination(link);
        return;
      }
      if (!destination.href) return;
      if (destination.external) {
        setSectionModuleDestination(link, destination.href);
        return;
      }

      link.href = destination.href;
      link.removeAttribute("target");
      link.removeAttribute("rel");
      delete link.dataset.reservationCheckout;
      if (destination.preserveContext) {
        delete link.dataset.moduleDestination;
      } else if (destination.direct) {
        link.dataset.moduleDestination = "true";
      } else {
        delete link.dataset.moduleDestination;
      }
    };
    const setDashboardFallbackIcon = (icon) => {
      const svgNamespace = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(svgNamespace, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      [
        [3, 3],
        [13, 3],
        [3, 13],
        [13, 13],
      ].forEach(([x, y]) => {
        const tile = document.createElementNS(svgNamespace, "rect");
        tile.setAttribute("x", x);
        tile.setAttribute("y", y);
        tile.setAttribute("width", "8");
        tile.setAttribute("height", "8");
        tile.setAttribute("rx", "1.5");
        svg.append(tile);
      });
      icon.replaceChildren(svg);
    };
    const renderDashboardCard = (module, card) => {
      const moduleName = module.moduleName || "";
      const existingHref = card.getAttribute("href") || "";
      applyModuleDestination(
        card,
        resolveModuleDestination(module, existingHref),
      );

      card.classList.add("lounge-card", "dashboard-card");
      card.hidden =
        isLoyaltyRewardsModuleName(moduleName) ||
        (Boolean(module.status) && module.status.toUpperCase() !== "ACTIVE");
      if (module.uidModuleId) {
        card.dataset.uidModuleId = module.uidModuleId;
        card.dataset.moduleId = module.uidModuleId;
      }
      if (module.moduleType) card.dataset.moduleType = module.moduleType;

      let icon = card.querySelector(":scope > .dashboard-card__icon");
      if (!icon) {
        icon = document.createElement("span");
        icon.className = "dashboard-card__icon";
        icon.setAttribute("aria-hidden", "true");
        card.prepend(icon);
      }
      if (module.icon) {
        const image = document.createElement("img");
        image.src = getImageUrl(module.icon);
        image.alt = "";
        image.loading = "lazy";
        image.addEventListener("error", () => {
          console.error(`Unable to load module icon: ${image.src}`);
          if (icon.contains(image)) setDashboardFallbackIcon(icon);
        }, { once: true });
        icon.replaceChildren(image);
      } else if (!icon.childElementCount) {
        setDashboardFallbackIcon(icon);
      }

      let title = card.querySelector(":scope > strong");
      if (!title) {
        title = document.createElement("strong");
        card.append(title);
      }
      title.textContent = moduleName;

      let subtitle = card.querySelector(":scope > small");
      if (!subtitle) {
        subtitle = document.createElement("small");
        card.append(subtitle);
      }
      subtitle.textContent = module.subtitle || "";
      subtitle.hidden = !module.subtitle;

      if (!card.querySelector(":scope > .dashboard-card__go")) {
        const go = document.createElement("span");
        go.className = "dashboard-card__go";
        go.setAttribute("aria-hidden", "true");
        go.textContent = "›";
        card.append(go);
      }
    };
    const renderDashboardSocialModules = (modules, headerName) => {
      const section = root.querySelector("#connect-social");
      const grid = section?.querySelector(".dashboard-social");
      if (!section || !grid) return;

      grid.querySelectorAll("[data-dynamic-social-module]").forEach((link) => link.remove());
      const usedLinks = new Set();
      modules.forEach((module) => {
        const name = normalizeName(module.moduleName);
        const matchingLink = [...grid.querySelectorAll("a")].find(
          (link) =>
            !usedLinks.has(link) &&
            normalizeName(link.querySelector("strong")?.textContent) === name,
        );
        const link = matchingLink || document.createElement("a");
        if (!matchingLink) {
          link.dataset.dynamicSocialModule = "true";
          const icon = document.createElement("span");
          icon.className = "dashboard-social__icon";
          icon.textContent = module.moduleName?.trim().charAt(0).toUpperCase() || "";
          const title = document.createElement("strong");
          title.textContent = module.moduleName || "";
          link.append(icon, title);
          grid.append(link);
        }
        usedLinks.add(link);
        const title = link.querySelector(":scope > strong");
        if (title && module.moduleName) title.textContent = module.moduleName;
        const icon = link.querySelector(":scope > .dashboard-social__icon");
        if (icon && module.icon) {
          const image = document.createElement("img");
          image.src = getImageUrl(module.icon);
          image.alt = "";
          image.loading = "lazy";
          image.addEventListener("error", () => {
            console.error(`Unable to load social module icon: ${image.src}`);
            if (icon.contains(image)) {
              icon.textContent = module.moduleName?.trim().charAt(0).toUpperCase() || "";
            }
          }, { once: true });
          icon.replaceChildren(image);
        }
        const destination = module.url
          ? { href: module.url, external: true }
          : resolveModuleDestination(module);
        applyModuleDestination(link, destination);
        link.hidden =
          isLoyaltyRewardsModuleName(module.moduleName) || !isActive(module.status);
        if (module.uidModuleId) link.dataset.uidModuleId = module.uidModuleId;
        if (module.moduleType) link.dataset.moduleType = module.moduleType;
      });
      const heading = section.querySelector(".dashboard-section__title h2");
      if (heading) heading.textContent = headerName || "Stay Connected";
    };
    const renderDashboardHeaderSection = (header) => {
      const modules = (header.modules || []).filter(
        (module) =>
          isActive(module.status) && !isLoyaltyRewardsModuleName(module.moduleName),
      );
      if (!isActive(header.status) || modules.length === 0) return;

      const section = document.createElement("section");
      section.className = "dashboard-section";
      section.id = `module-header-${header.headerCode.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`;
      section.dataset.moduleHeaderSection = "true";
      section.dataset.headerCode = header.headerCode;

      const heading = document.createElement("h2");
      heading.className = "dashboard-section__title";
      heading.textContent = header.headerName || header.headerCode;

      const grid = document.createElement("div");
      grid.className = "dashboard-grid";
      modules.forEach((module) => {
        const card = document.createElement("a");
        card.className = "lounge-card dashboard-card";
        card.href = "#";
        renderDashboardCard(module, card);
        grid.append(card);
      });

      section.append(heading, grid);
      const socialSection = root.querySelector("#connect-social");
      const main = root.querySelector("#main");
      if (socialSection) {
        socialSection.before(section);
      } else {
        main?.append(section);
      }
    };
    const orderedHeaders = [
      ...headers.filter((header) => header.headerCode === "MAIN_SECTION"),
      ...headers.filter(
        (header) =>
          header.headerCode !== "MAIN_SECTION" && !isSocialHeader(header),
      ),
      ...headers.filter(isSocialHeader),
    ];
    const makeSection = (header, kind) => {
      const section = document.createElement("section");
      section.className = kind === "social"
        ? "lounge-panel"
        : "lounge-panel lounge-panel--borderless";
      section.id = `module-header-${header.headerCode.toLowerCase().replace(/[^a-z0-9-]+/g, "-")}`;
      section.dataset.moduleHeaderSection = "true";
      section.dataset.headerCode = header.headerCode;

      const heading = document.createElement("div");
      heading.className = "lounge-panel__head";
      const leftRule = document.createElement("span");
      leftRule.className = "lounge-panel__rule";
      leftRule.setAttribute("aria-hidden", "true");
      const title = document.createElement("h2");
      const rightRule = leftRule.cloneNode();
      heading.append(leftRule, title, rightRule);
      section.append(heading);

      const content = document.createElement("div");
      content.className = kind === "social" ? "lounge-social" : "lounge-services";
      if (kind !== "social") {
        const grid = document.createElement("div");
        grid.className = "lounge-services__grid";
        content.append(grid);
      }
      section.append(content);
      root.querySelector("#main")?.append(section);
      return section;
    };

    orderedHeaders.forEach((header) => {
      if (!header.headerCode) return;
      const headerCode = header.headerCode.toUpperCase();
      if (headerCode === "PRIMARY_NAVIGATION") return;
      if (isDashboard && isSocialHeader(header)) return;
      if (isDashboard) {
        renderDashboardHeaderSection(header);
        return;
      }
      const config = isSocialHeader(header)
        ? { selector: "#connect-social", kind: "social" }
        : sectionConfigs[header.headerCode] || { kind: "service" };
      let section = config.selector ? root.querySelector(config.selector) : null;
      if (!section) {
        section = [...root.querySelectorAll("[data-header-code]")].find(
          (candidate) => candidate.dataset.headerCode === header.headerCode,
        );
      }
      if (!section) section = makeSection(header, config.kind);
      section.hidden = !isActive(header.status);

      let heading = section.querySelector(":scope > .lounge-panel__head");
      if (!heading) {
        heading = document.createElement("div");
        heading.className = "lounge-panel__head";
        const leftRule = document.createElement("span");
        leftRule.className = "lounge-panel__rule";
        leftRule.setAttribute("aria-hidden", "true");
        const title = document.createElement("h2");
        const rightRule = leftRule.cloneNode();
        heading.append(leftRule, title, rightRule);
        section.insertBefore(heading, section.firstChild);
      }
      const headingTitle = heading.querySelector("h2");
      if (headingTitle) headingTitle.textContent = header.headerName;
      root.querySelector("#main")?.append(section);

      const kind = config.kind;
      const grid = kind === "social"
        ? section.querySelector(":scope .lounge-social")
        : section.querySelector(":scope .lounge-services__grid");
      if (!grid) {
        section.hidden = true;
        return;
      }

      const templates = new Map();
      [...grid.children].forEach((card) => {
        const title = card.querySelector(kind === "social" ? ":scope > strong" : ":scope > h2");
        const key = normalizeName(title?.textContent);
        if (key) templates.set(key, card);
      });

      grid.replaceChildren();
      const usedTemplates = new Set();
      (header.modules || []).forEach((module) => {
        const moduleName = module.moduleName || "";
        const key = normalizeName(moduleName);
        const templateKey = moduleAliases[key] || key;
        const template = templates.get(key) || templates.get(templateKey);
        let card = template && !usedTemplates.has(template)
          ? template
          : template?.cloneNode(true) || document.createElement("div");
        const existingHref = card.tagName === "A" ? card.getAttribute("href") : "";
        const destination =
          kind === "social" && module.url
            ? { href: module.url, external: true }
            : resolveModuleDestination(
                module,
                existingHref === "#" ? "" : existingHref,
              );
        if (destination?.href && card.tagName !== "A") {
          const link = document.createElement("a");
          link.className = card.className;
          link.replaceChildren(...card.childNodes);
          card = link;
        }
        applyModuleDestination(card, destination);
        if (template) usedTemplates.add(template);
        card.classList.add(kind === "social" ? "lounge-social__item" : "lounge-card");
        card.hidden =
          isLoyaltyRewardsModuleName(moduleName) || !isActive(module.status);
        if (module.uidModuleId) {
          card.dataset.uidModuleId = module.uidModuleId;
          card.dataset.moduleId = module.uidModuleId;
        }
        if (module.moduleType) card.dataset.moduleType = module.moduleType;

        let title = card.querySelector(kind === "social" ? ":scope > strong" : ":scope > h2");
        if (!title) {
          title = document.createElement(kind === "social" ? "strong" : "h2");
          card.append(title);
        }
        title.textContent = moduleName;

        const subtitleSelector = kind === "social"
          ? ":scope > span:not(.lounge-social__icon)"
          : ":scope > p";
        let subtitle = card.querySelector(subtitleSelector);
        if (!subtitle) {
          subtitle = document.createElement(kind === "social" ? "span" : "p");
          card.append(subtitle);
        }
        subtitle.textContent = module.subtitle || "";
        subtitle.hidden = !module.subtitle;

        if (module.icon || !template) {
          const iconClass = kind === "social" ? "lounge-social__icon" : "lounge-card__icon";
          let icon = card.querySelector(`:scope > .${iconClass}`);
          if (!icon) {
            icon = document.createElement("span");
            icon.className = iconClass;
            icon.setAttribute("aria-hidden", "true");
            card.prepend(icon);
          }
          if (module.icon) {
            const image = document.createElement("img");
            image.src = getImageUrl(module.icon);
            image.alt = "";
            image.loading = "lazy";
            icon.replaceChildren(image);
          } else {
            icon.textContent = moduleName.trim().charAt(0).toUpperCase();
          }
        }
        grid.append(card);
      });
      section.hidden =
        !isActive(header.status) ||
        ![...grid.children].some((card) => !card.hidden);
    });

    if (isDashboard) {
      const socialHeaderName = headers.find(
        (header) =>
          String(header.headerCode || "").toUpperCase() === "SOCIAL_CONNECT" &&
          isActive(header.status) &&
          header.headerName?.trim(),
      )?.headerName;
      renderDashboardSocialModules(
        getSocialConnectModules(headers),
        socialHeaderName,
      );
      ["#discover", "#celebrate", "#services"].forEach((selector) => {
        const section = root.querySelector(selector);
        if (!section) return;
        const hasVisibleModules = [...section.querySelectorAll(".dashboard-card")].some(
          (card) => !card.hidden,
        );
        section.hidden = !hasVisibleModules;
      });
      const partnerSection = root.querySelector("#order-online");
      const partnerLinks = root.querySelectorAll(".dashboard-partners a");
      if (partnerSection) {
        partnerSection.hidden = ![...partnerLinks].some((link) => !link.hidden);
      }
      const socialSection = root.querySelector("#connect-social");
      const socialLinks = root.querySelectorAll(".dashboard-social a");
      if (socialSection) {
        socialSection.hidden = ![...socialLinks].some((link) => !link.hidden);
      }
    }

    renderedHeaderModulesRef.current = {
      root,
      signature: headerModulesSignature,
    };
    const updatedDocumentHeight = Math.max(
      document.documentElement.scrollHeight,
      document.body.scrollHeight,
    );
    const preservedScrollY = wasAtBottom
      ? Math.max(0, updatedDocumentHeight - window.innerHeight)
      : scrollY;
    if (Math.abs(window.scrollY - preservedScrollY) > 1) {
      window.scrollTo({ top: preservedScrollY, behavior: "instant" });
    }
    headerModulesRefreshPositionRef.current = null;

    return undefined;
  }, [
    path,
    searchWithDevice,
    headerModulesState,
    menuAppUrl,
    liveSportsUrl,
    eventsUrl,
    websiteHomeUrl,
    websiteInfo?.domain,
    websiteInfo?.domainsJson,
  ]);
}
