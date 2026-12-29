import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { pages, pageClasses } from "./pages";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import CallWaiterFab from "./components/CallWaiterFab";
import {
  CustomerPortalProvider,
  useCustomerPortal,
} from "./components/CustomerPortal";
import {
  fetchQrContext,
  selectQrContext,
  selectQrContextStatus,
  selectQrContextError,
  TABLE_OCCUPIED_ERROR,
  QR_SESSION_DEVICE_MISMATCH_ERROR,
  selectDeviceId,
  checkDevice,
  selectCheckDevice,
  selectReturningCustomer,
} from "./store/slices/qrContextSlice";
import { selectMembership } from "./store/slices/membershipSlice";
import { selectHeaderModules } from "./store/slices/modulesSlice";
import { selectCardModule } from "./store/slices/cardModuleSlice";
import { selectPackageModule } from "./store/slices/packageSlice";
import ExclusiveOffersPage from "./pages/ExclusiveOffersPage";
import FreeWifiPage from "./pages/FreeWifiPage";
import CallWaiterPage from "./pages/CallWaiterPage";
import PrivateExperiencePage from "./pages/PrivateExperiencePage";
import { URLS } from "./config/urls";
import { getImageUrl } from "./utils/imageUrl";
import { fetchWebsiteByDomainApi, fetchWifiSettingsApi } from "./utils/qrApi";
import {
  getDomainUrl,
  getWebsiteDomain,
  resolveNavigationUrl,
} from "./utils/domainUrls";
import {
  buildBackgroundCss,
  buildMediaUrl,
  getWebsiteConfigData,
  updateWebsiteBackground,
  WEBSITE_BACKGROUND_STYLE_ID,
} from "./utils/websiteMedia";
import {
  hasExitedWifiSession,
  normalizeWifiSettings,
} from "./utils/wifiSettings";
import { lockBodyScrollOnMobile } from "./utils/bodyScrollLock";
import { getLoungeNavigation } from "./config/navigation";
import {
  buildPrivateExperienceCheckoutHref,
  getModuleContentType,
  getPrivateExperienceOption,
} from "./utils/moduleRouting";
import DynamicModulePage from "./pages/DynamicModulePage";
import {
  buildMenuUrl,
  buildMomentMenuUrl,
  buildPackageMenuUrl,
  escapeHtml,
  getActiveQrData,
  getCustomMomentContext,
  getPackageCheckoutDetails,
  getRequestContext,
  hasMatchingParams,
  isQrEntry,
  isRestaurantTableEntry,
  appendReturningParams,
  initReservation,
  isReservationTrigger,
  normalizePath,
  openReservation,
  resolveParam,
} from "./utils/appHelpers";
import { useHeaderModulesEffects } from "./hooks/useHeaderModulesEffects";
import { usePageModuleEffects } from "./hooks/usePageModuleEffects";
import { submitReservation } from "./store/slices/reservationSlice";
import { fetchGuestCustomer } from "./utils/customerApi";

function AppContent({ onVenueChange }) {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const qrContext = useSelector(selectQrContext);
  const qrContextStatus = useSelector(selectQrContextStatus);
  const qrContextError = useSelector(selectQrContextError);
  const qrContextBlocked = [TABLE_OCCUPIED_ERROR, QR_SESSION_DEVICE_MISMATCH_ERROR].includes(qrContextError);
  const deviceId = useSelector(selectDeviceId);
  const deviceCheck = useSelector(selectCheckDevice);
  const returningCustomer = useSelector(selectReturningCustomer);
  const membershipState = useSelector(selectMembership);
  const headerModulesState = useSelector(selectHeaderModules);
  const cardModuleState = useSelector(selectCardModule);
  const packageModuleState = useSelector(selectPackageModule);
  const customerPortal = useCustomerPortal();
  const signedInCustomer = customerPortal.customer;
  const isCustomerAuthLoading = customerPortal.isLoading;
  const rootRef = useRef(null);
  const renderedHeaderModulesRef = useRef(null);
  const headerModulesRefreshPositionRef = useRef(null);
  const themeVariablesRef = useRef([]);
  const reservationCheckoutRedirected = useRef("");
  const loginRedirected = useRef(false);
  const wifiLoginRedirected = useRef(false);
  const [wifiSettings, setWifiSettings] = useState(null);
  const [wifiSettingsStatus, setWifiSettingsStatus] = useState("idle");
  const [wifiSettingsError, setWifiSettingsError] = useState("");
  const [wifiSettingsRetry, setWifiSettingsRetry] = useState(0);
  const [websiteInfo, setWebsiteInfo] = useState(null);
  const [websiteConfigStatus, setWebsiteConfigStatus] = useState("loading");
  const [websiteConfigError, setWebsiteConfigError] = useState("");
  const [websiteConfigRetry, setWebsiteConfigRetry] = useState(0);
  const [websiteConfigDomain, setWebsiteConfigDomain] = useState("");
  const path = normalizePath(location.pathname);
  const isDynamicModulePage = path.startsWith("/module/");
  const moduleRouteType = isDynamicModulePage ? path.split("/")[2] : "";
  const moduleQuery = new URLSearchParams(location.search);
  const moduleContentType = ["card", "package"].includes(moduleRouteType)
    ? moduleRouteType
    : getModuleContentType(moduleQuery.get("moduleType"));
  const dynamicModuleId =
    moduleQuery.get("packageModuleId") ||
    moduleQuery.get("moduleId") ||
    "";
  const dynamicModuleName = moduleQuery.get("moduleName") || "";
  const dynamicModuleSubtitle = moduleQuery.get("moduleSubtitle") || "";
  const isReserveTableModulePage =
    isDynamicModulePage &&
    (
      dynamicModuleName.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ") === "reserve a table" ||
      path.endsWith("/reserve-a-table")
    );
  const menuAppUrl = useMemo(
    () => getDomainUrl(websiteInfo, "APP", URLS.app.menuApp, URLS.environment),
    [websiteInfo, URLS.environment],
  );
  const websiteHomeUrl = useMemo(
    () => getDomainUrl(websiteInfo, "WEBSITE", URLS.website.home, URLS.environment),
    [websiteInfo, URLS.environment],
  );
  const liveSportsUrl = resolveNavigationUrl(
    import.meta.env.VITE_LIVE_SPORTS_URL || `${websiteHomeUrl}/live-sports`,
    websiteInfo,
    URLS.environment,
  );
  const eventsUrl = resolveNavigationUrl(
    import.meta.env.VITE_EVENTS_URL || `${websiteHomeUrl}/events`,
    websiteInfo,
    URLS.environment,
  );
  const websiteDomain = getWebsiteDomain();
  const hasWebsiteConfig = websiteConfigDomain === websiteDomain;
  const siteName = websiteInfo?.siteName?.trim();
  const logoUrl = websiteInfo?.logoUrl ? getImageUrl(websiteInfo.logoUrl) : "";
  // by-domain API backgroundUrl is used on every page (static image when it is empty/null/{}).
  const backgroundUrl = useMemo(
    () => buildMediaUrl(websiteInfo?.backgroundUrl, getImageUrl, window.location.origin),
    [websiteInfo],
  );
  const escapedSiteName = escapeHtml(siteName || "");
  const tenantPhone = String(websiteInfo?.phone || "").replace(/\D/g, "");
  const countryDigits = String(websiteInfo?.countryCode || "").replace(/\D/g, "");
  const whatsappPhone = tenantPhone
    ? `${countryDigits}${tenantPhone.replace(new RegExp(`^${countryDigits}`), "").replace(/^0+/, "")}`
    : "";
  const displayPhone = [websiteInfo?.countryCode, websiteInfo?.phone].filter(Boolean).join(" ");
  const heroNameParts = siteName?.replace(/\s+/g, " ").trim().toUpperCase().split(" ") || [];
  const logoBrandParts =
    siteName?.replace(/^the\s+/i, "").replace(/\s+/g, " ").trim().toUpperCase().split(" ") || [];
  const logoMainName = escapeHtml(logoBrandParts[0] ? `The ${logoBrandParts[0]}` : "");
  const logoTagName = escapeHtml(logoBrandParts.slice(1).join(" "));
  const heroHeading = heroNameParts.length
    ? `<h1 id="hero-heading" class="lounge-hero__title hero-anim">${escapeHtml(heroNameParts[0])}${heroNameParts.length > 1 ? `<br /><span class="lounge-hero__subbrand">${escapeHtml(heroNameParts.slice(1).join(" "))}</span>` : ""}</h1>`
    : '<h1 id="hero-heading" class="lounge-hero__title hero-anim"></h1>';

  const searchWithDevice = (() => {
    const params = new URLSearchParams(location.search);
    const qrData = getActiveQrData(location.search, qrContext);
    const companyId =
      qrData.companyId || websiteInfo?.companyId || params.get("companyId") || params.get("cid");
    const branchId =
      qrData.branchId || websiteInfo?.branchId || params.get("branchId") || params.get("bid");
    params.delete("cid");
    params.delete("bid");
    if (companyId) params.set("companyId", companyId);
    if (branchId) params.set("branchId", branchId);
    if (deviceId) params.set("deviceId", deviceId);
    return `?${params.toString()}`;
  })();
  const loginCheckoutUrl = useMemo(() => {
    const checkoutParams = new URLSearchParams(searchWithDevice);
    checkoutParams.set("step", "about-you");
    checkoutParams.set("auth", "login");
    checkoutParams.delete("returnTo");
    if (path === "/free-wifi") {
      const returnParams = new URLSearchParams(searchWithDevice);
      returnParams.delete("returnTo");
      const returnQuery = returnParams.toString();
      const returnBase =
        websiteDomain === window.location.hostname
          ? window.location.origin
          : /^https?:\/\//i.test(websiteDomain)
            ? websiteDomain
            : `https://${websiteDomain}`;
      const returnUrl = new URL("/free-wifi", returnBase);
      returnUrl.search = returnQuery;
      checkoutParams.set(
        "returnTo",
        returnUrl.href,
      );
    }
    return buildMenuUrl(
      checkoutParams.toString(),
      qrContext,
      "/checkout",
      deviceId,
      menuAppUrl,
    );
  }, [deviceId, menuAppUrl, path, qrContext, searchWithDevice, websiteDomain]);
  useEffect(() => {
    if (path !== "/login") {
      loginRedirected.current = false;
      return;
    }
    if (websiteConfigStatus !== "succeeded") return;
    if (loginRedirected.current) return;
    loginRedirected.current = true;
    window.location.assign(loginCheckoutUrl);
  }, [loginCheckoutUrl, path, websiteConfigStatus]);
  const wifiCompanyId =
    resolveParam(searchWithDevice, "companyId") ||
    qrContext?.data?.companyId ||
    websiteInfo?.companyId;
  const canAccessWifi = Boolean(signedInCustomer);
  const portalRequestContext = getRequestContext(searchWithDevice, qrContext);
  const hasQrTenantContext =
    isQrEntry(location.search) ||
    Boolean(portalRequestContext.tableId || portalRequestContext.tableSessionId);
  const portalCompanyId = hasQrTenantContext
    ? portalRequestContext.companyId || websiteInfo?.companyId || resolveParam(searchWithDevice, "companyId") || ""
    : websiteInfo?.companyId || portalRequestContext.companyId || resolveParam(searchWithDevice, "companyId") || "";
  const portalBranchId =
    portalRequestContext.branchId ||
    websiteInfo?.branchId ||
    resolveParam(searchWithDevice, "branchId") ||
    "";
  const portalTableId = portalRequestContext.tableId || "";
  const portalTableName = portalRequestContext.tableNumber || "";
  const diningSessionEnded =
    hasExitedWifiSession(qrContext?.data) || hasExitedWifiSession(deviceCheck?.data);
  const sessionTableLocked = Boolean(
    (portalTableId || portalTableName) && isQrEntry(location.search) && !diningSessionEnded,
  );
  const hasTenantContext = Boolean(
    resolveParam(searchWithDevice, "companyId") && resolveParam(searchWithDevice, "branchId"),
  );
  const html = (pages[path] ?? pages["/"]).replace(
    'src="assets/images/careem.avif"',
    'src="/assets/images/careem.avif"',
  ).replaceAll("assets/images/logo.webp?v=20260821", escapeHtml(logoUrl || "/assets/images/logo.webp"))
    .replace(
      '<h1 id="hero-heading" class="lounge-hero__title hero-anim">DESIRE<br /><span class="lounge-hero__subbrand">SHEESHA LOUNGE</span></h1>',
      heroHeading,
    )
    .replaceAll("971509002202", whatsappPhone)
    .replaceAll("+971 50 900 2202", displayPhone)
    .replaceAll("DESIRE SHEESHA LOUNGE", escapedSiteName)
    .replaceAll("Desire Sheesha Lounge", escapedSiteName)
    .replaceAll("THE DESIRE LOUNGE", escapedSiteName)
    .replaceAll("The Desire Lounge", escapedSiteName)
    .replaceAll('<span class="logo__text">DESIRE</span>', `<span class="logo__text">${logoMainName}</span>`)
    .replaceAll(
      '<span class="logo__tag">SHEESHA LOUNGE</span>',
      logoTagName ? `<span class="logo__tag">${logoTagName}</span>` : "",
    )
    .replaceAll('href="https://thedesirelounge.com/events.html"', `href="${eventsUrl}"`)
    .replaceAll('href="https://thedesirelounge.com/live-sports.html"', `href="${liveSportsUrl}"`)
    .replaceAll("https://app.thedesirelounge.com", menuAppUrl)
    .replaceAll("https://thedesirelounge.com", websiteHomeUrl)
    .replace(
      /<header class="lounge-header([^"]*)">[\s\S]*?<\/header>/,
      (_markup, classNames) =>
        `<header class="lounge-header${classNames}"><div class="lounge-header__mount"></div></header>`,
    );

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const handleLogoError = (event) => {
      const image = event.target;
      if (!(image instanceof HTMLImageElement) || !image.classList.contains("logo__mark")) return;
      if (image.dataset.fallbackApplied === "true") {
        image.hidden = true;
        return;
      }
      image.dataset.fallbackApplied = "true";
      image.src = "/assets/images/logo.webp";
    };
    root.addEventListener("error", handleLogoError, true);
    return () => root.removeEventListener("error", handleLogoError, true);
  }, [html, path]);

  useEffect(() => {
    onVenueChange({
      companyId: portalCompanyId,
      branchId: portalBranchId,
      defaultCountryCode: websiteInfo?.countryCode || "+971",
      siteName: websiteInfo?.siteName || "",
      menuAppUrl,
      logoUrl,
      branchName: websiteInfo?.branchName || "",
      sessionTableId: portalTableId,
      sessionTableName: portalTableName,
      sessionTableLocked,
      diningSessionEnded,
      loginCheckoutUrl,
    });
  }, [
    diningSessionEnded,
    loginCheckoutUrl,
    menuAppUrl,
    onVenueChange,
    logoUrl,
    portalBranchId,
    portalCompanyId,
    portalTableId,
    portalTableName,
    sessionTableLocked,
    websiteInfo?.branchName,
    websiteInfo?.countryCode,
    websiteInfo?.siteName,
  ]);

  useEffect(() => {
    if (path !== "/") return undefined;

    const carousel = rootRef.current?.querySelector(".dashboard-offer");
    if (!carousel) return undefined;

    const slides = [...carousel.querySelectorAll(".dashboard-offer__slide")];
    const dots = [...carousel.querySelectorAll(".dashboard-offer__dots button")];
    const previous = carousel.querySelector("[data-offer-prev]");
    const next = carousel.querySelector("[data-offer-next]");
    if (slides.length < 2 || dots.length !== slides.length) return undefined;

    let activeIndex = Math.max(0, slides.findIndex((slide) => slide.classList.contains("is-active")));
    let timer;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const showSlide = (index) => {
      slides[activeIndex].classList.remove("is-active");
      slides[activeIndex].setAttribute("aria-hidden", "true");
      dots[activeIndex].classList.remove("is-active");
      dots[activeIndex].removeAttribute("aria-current");

      activeIndex = (index + slides.length) % slides.length;
      slides[activeIndex].classList.add("is-active");
      slides[activeIndex].setAttribute("aria-hidden", "false");
      dots[activeIndex].classList.add("is-active");
      dots[activeIndex].setAttribute("aria-current", "true");

      if (!reducedMotion) {
        window.clearInterval(timer);
        timer = window.setInterval(() => showSlide(activeIndex + 1), 6500);
      }
    };
    const onPrevious = () => showSlide(activeIndex - 1);
    const onNext = () => showSlide(activeIndex + 1);
    const onDotClick = (event) => {
      const dotIndex = dots.indexOf(event.currentTarget);
      if (dotIndex >= 0) showSlide(dotIndex);
    };

    previous?.addEventListener("click", onPrevious);
    next?.addEventListener("click", onNext);
    dots.forEach((dot) => dot.addEventListener("click", onDotClick));
    if (!reducedMotion) timer = window.setInterval(() => showSlide(activeIndex + 1), 6500);

    return () => {
      previous?.removeEventListener("click", onPrevious);
      next?.removeEventListener("click", onNext);
      dots.forEach((dot) => dot.removeEventListener("click", onDotClick));
      window.clearInterval(timer);
    };
  }, [path, websiteConfigStatus]);

  useEffect(() => {
    dispatch(fetchQrContext(location.search));
  }, [location.search]);

  useEffect(() => {
    const reloadRestoredWifiPage = (event) => {
      if (event.persisted && normalizePath(window.location.pathname) === "/free-wifi") {
        window.location.reload();
      }
    };
    window.addEventListener("pageshow", reloadRestoredWifiPage);
    return () => window.removeEventListener("pageshow", reloadRestoredWifiPage);
  }, []);

  useEffect(() => {
    if (
      path === "/free-wifi" ||
      !wifiCompanyId ||
      !deviceId ||
      deviceCheck.status !== "idle"
    ) {
      return;
    }
    dispatch(checkDevice({ deviceId, companyId: wifiCompanyId }));
  }, [deviceCheck.status, deviceId, dispatch, path, wifiCompanyId]);

  useEffect(() => {
    if (
      path !== "/free-wifi" ||
      websiteConfigStatus !== "succeeded" ||
      isCustomerAuthLoading ||
      signedInCustomer
    ) {
      wifiLoginRedirected.current = false;
      return;
    }
    if (wifiLoginRedirected.current) return;
    wifiLoginRedirected.current = true;
    window.location.assign(loginCheckoutUrl);
  }, [
    isCustomerAuthLoading,
    loginCheckoutUrl,
    path,
    signedInCustomer,
    websiteConfigStatus,
  ]);

  useEffect(() => {
    if (path !== "/free-wifi" || !canAccessWifi) {
      setWifiSettings(null);
      setWifiSettingsStatus("idle");
      setWifiSettingsError("");
      return undefined;
    }

    const controller = new AbortController();
    setWifiSettings(null);
    setWifiSettingsStatus("loading");
    setWifiSettingsError("");

    fetchWifiSettingsApi(websiteDomain, { signal: controller.signal })
      .then(normalizeWifiSettings)
      .then((settings) => {
        if (controller.signal.aborted) return;
        setWifiSettings(settings);
        setWifiSettingsStatus("succeeded");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setWifiSettingsError(error.message || "We couldn’t load the Wi-Fi details.");
        setWifiSettingsStatus("failed");
      });

    return () => controller.abort();
  }, [canAccessWifi, path, websiteDomain, wifiSettingsRetry]);

  const retryWifiSettings = () => {
    setWifiSettingsRetry((attempt) => attempt + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    setWebsiteInfo(null);
    setWebsiteConfigDomain(websiteDomain);
    setWebsiteConfigStatus("loading");
    setWebsiteConfigError("");

    fetchWebsiteByDomainApi(websiteDomain, { signal: controller.signal })
      .then((response) => {
        const data = getWebsiteConfigData(response);
        setWebsiteInfo(data);
        setWebsiteConfigStatus("succeeded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        console.error(`Unable to load website configuration for ${websiteDomain}:`, error);
        setWebsiteConfigError(error.message || "Unable to load website configuration.");
        setWebsiteConfigStatus("failed");
      });

    return () => controller.abort();
  }, [websiteDomain, websiteConfigRetry]);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let controller;

    const refreshBackground = async () => {
      if (!active || inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      controller = new AbortController();

      try {
        const response = await fetchWebsiteByDomainApi(websiteDomain, {
          signal: controller.signal,
        });
        if (!active) return;
        setWebsiteInfo((current) => updateWebsiteBackground(current, response));
      } catch (error) {
        if (active && error.name !== "AbortError") {
          console.error(`Unable to refresh website background for ${websiteDomain}:`, error);
        }
      } finally {
        inFlight = false;
        controller = null;
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") refreshBackground();
    };
    const intervalId = window.setInterval(refreshBackground, 30000);
    window.addEventListener("focus", refreshBackground);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshBackground);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      controller?.abort();
    };
  }, [websiteDomain]);

  useEffect(() => {
    const root = document.documentElement;
    themeVariablesRef.current.forEach((key) => root.style.removeProperty(key));
    themeVariablesRef.current = [];
    if (!websiteInfo?.themeJson) return;

    let theme = websiteInfo.themeJson;
    if (typeof theme === "string") {
      try {
        theme = JSON.parse(theme);
      } catch (error) {
        console.error("Website themeJson is not valid JSON:", error);
        return;
      }
    }
    if (!theme || typeof theme !== "object" || Array.isArray(theme)) {
      console.error("Website themeJson must be a JSON object.");
      return;
    }

    Object.entries(theme).forEach(([key, value]) => {
      if (!/^--[a-z0-9-]+$/i.test(key) || !["string", "number"].includes(typeof value)) return;
      root.style.setProperty(key, String(value));
      themeVariablesRef.current.push(key);
    });
  }, [websiteInfo]);

  useEffect(() => {
    document.title = siteName || "Digital Lounge";
    let favicon = document.querySelector('link[rel~="icon"]');
    if (logoUrl) {
      if (!favicon) {
        favicon = document.createElement("link");
        favicon.rel = "icon";
        document.head.appendChild(favicon);
      }
      favicon.href = logoUrl;
    } else {
      favicon?.remove();
    }
  }, [websiteInfo, siteName, logoUrl]);

  // Preload changed backgrounds before swapping them so the current image stays visible.
  useLayoutEffect(() => {
    const removeStyle = () => document.getElementById(WEBSITE_BACKGROUND_STYLE_ID)?.remove();
    if (!backgroundUrl) {
      removeStyle();
      return undefined;
    }

    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (cancelled) return;
      let style = document.getElementById(WEBSITE_BACKGROUND_STYLE_ID);
      if (!style) {
        style = document.createElement("style");
        style.id = WEBSITE_BACKGROUND_STYLE_ID;
        document.head.appendChild(style);
      }
      style.textContent = buildBackgroundCss(backgroundUrl);
    };
    probe.onerror = () =>
      console.error(`Website background image could not be loaded: ${backgroundUrl}`);
    probe.src = backgroundUrl;

    return () => {
      cancelled = true;
      probe.onerror = null;
      probe.onload = null;
    };
  }, [backgroundUrl]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root.querySelectorAll('.hero-anim').forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });

    const toggle = root.querySelector("#nav-toggle");
    const drawer = root.querySelector("#lounge-drawer");
    const backdrop = root.querySelector("#drawer-backdrop");
    const reservationModal = root.querySelector("#reserve-modal");
    const drawerPanel = drawer?.querySelector(".lounge-drawer__panel");
    if (drawerPanel) {
      const navigation = getLoungeNavigation({
        menuAppUrl,
        websiteHomeUrl,
        liveSportsUrl,
        eventsUrl,
        reserveUrl: URLS.website.reserve.replace(URLS.website.home, websiteHomeUrl),
        headerModules: headerModulesState.items,
        websiteInfo,
        search: searchWithDevice,
      });
      drawerPanel.replaceChildren();
      [
        { title: "Explore", links: navigation.explore },
        { title: "Legal", links: navigation.legal },
      ].forEach(({ title, links }) => {
        const heading = document.createElement("p");
        heading.className = "lounge-drawer__title";
        heading.textContent = title;
        drawerPanel.append(heading);
        links.forEach(({ label, href, direct }) => {
          const link = document.createElement("a");
          link.href = href;
          link.textContent = label;
          if (direct) {
            link.dataset.moduleDestination = "true";
            if (/^https?:\/\//i.test(href)) {
              link.target = "_self";
              link.rel = "noopener noreferrer";
            }
          }
          drawerPanel.append(link);
        });
      });
    }

    let unlockBodyScroll = null;

    const setOpen = (open) => {
      if (!toggle || !drawer) return;
      if (open && !unlockBodyScroll) {
        unlockBodyScroll = lockBodyScrollOnMobile();
      } else if (!open && unlockBodyScroll) {
        unlockBodyScroll();
        unlockBodyScroll = null;
      }
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      drawer.hidden = !open;
      if (backdrop) backdrop.hidden = !open;
      document.body.classList.toggle("lounge-drawer-open", open);
    };

    const onToggle = () => setOpen(toggle.getAttribute("aria-expanded") !== "true");
    const onBackdrop = () => setOpen(false);
    const setReservationOpen = (open) => {
      if (!reservationModal) return;
      reservationModal.hidden = !open;
      reservationModal.classList.toggle("is-inline", open);
      if (open) reservationModal.querySelector("input, select, textarea")?.focus();
    };
    const onReservationClose = () => {
      setReservationOpen(false);
      navigate(`${location.pathname}${searchWithDevice}`);
    };
    toggle?.addEventListener("click", onToggle);
    backdrop?.addEventListener("click", onBackdrop);
    reservationModal?.querySelectorAll("[data-reserve-close]").forEach((element) => {
      element.addEventListener("click", onReservationClose);
    });
    if (location.hash === "#reserve") setReservationOpen(true);

    const onModuleReservation = (event) => {
      const target = event.target instanceof Element
        ? event.target.closest('a[data-reservation-checkout="true"]')
        : null;
      if (!target) return;
      event.preventDefault();
      event.stopPropagation();
      openReservation(
        searchWithDevice,
        path,
        qrContext,
        setOpen,
        deviceId,
        headerModulesState.items,
        returningCustomer,
        menuAppUrl,
      );
    };
    root.addEventListener("click", onModuleReservation, true);

    const links = [...root.querySelectorAll("a")];
    const onLink = (e) => {
      const link = e.currentTarget;
      const href = link.getAttribute("href");
      if (link.dataset.moduleDestination === "true" || link.closest("#order-online, #connect-social")) {
        return;
      }
      const resolvedHref = resolveNavigationUrl(href, websiteInfo, URLS.environment);
      if (resolvedHref !== href) {
        e.preventDefault();
        window.location.assign(resolvedHref);
        return;
      }
      const isWifiLink =
        link.querySelector("h2, strong")?.textContent?.trim().toLowerCase() === "free wi-fi";
      if (isWifiLink) {
        e.preventDefault();
        navigate(`/free-wifi${searchWithDevice}`);
        return;
      }
      if (link.matches("[data-package-book]") && !link.dataset.packageDetails) {
        e.preventDefault();
        return;
      }
      if (link.matches("[data-package-book]") && link.dataset.packageDetails) {
        e.preventDefault();
        const packageDetails = JSON.parse(link.dataset.packageDetails);
        window.location.assign(buildPackageMenuUrl(searchWithDevice, qrContext, packageDetails, deviceId, returningCustomer, menuAppUrl));
        return;
      }
      const packageDetails = getPackageCheckoutDetails(href || "");
      if (packageDetails) {
        e.preventDefault();
        window.location.assign(buildPackageMenuUrl(searchWithDevice, qrContext, packageDetails, deviceId, returningCustomer, menuAppUrl));
        return;
      }
      if (isReservationTrigger(link)) {
        e.preventDefault();
        openReservation(
  searchWithDevice,
  path,
  qrContext,
  setOpen,
  deviceId,
  headerModulesState.items,
  returningCustomer,
  menuAppUrl
);
        return;
      }
      if (href === liveSportsUrl || href === eventsUrl) {
        e.preventDefault();
        const targetUrl = new URL(href, window.location.origin);
        const currentParams = new URLSearchParams(searchWithDevice);
        currentParams.forEach((value, key) => {
          if (!targetUrl.searchParams.has(key)) targetUrl.searchParams.set(key, value);
        });
        window.location.assign(targetUrl.toString());
        return;
      }
      if (href?.startsWith(menuAppUrl)) {
        e.preventDefault();
        const targetUrl = new URL(href);
        const targetPath = targetUrl.pathname;
        const merged = new URLSearchParams(targetUrl.search || "");
        const sourceParams = new URLSearchParams(searchWithDevice);
        sourceParams.forEach((value, key) => {
          if (!merged.has(key)) merged.set(key, value);
        });
        if (targetPath === "/checkout") {
          merged.delete("auth");
          targetUrl.search = merged.toString();
          window.location.replace(targetUrl.toString());
          return;
        }
        const targetSearch = merged.toString();

        if (qrContextStatus === "loading" || qrContextStatus === "idle") {
          const onContextReady = (event) => {
            window.location.replace(buildMenuUrl(targetSearch, event.detail, targetPath, deviceId, menuAppUrl));
          };
          window.addEventListener("qr-context-ready", onContextReady, { once: true });
          window.setTimeout(() => {
            window.removeEventListener("qr-context-ready", onContextReady);
            if (document.visibilityState === "visible") {
              window.location.replace(buildMenuUrl(targetSearch, qrContext, targetPath, deviceId, menuAppUrl));
            }
          }, 8000);
          return;
        }

        window.location.replace(buildMenuUrl(targetSearch, qrContext, targetPath, deviceId, menuAppUrl));
        return;
      }
      const isInternalPath = typeof href === "string" && href.startsWith("/") && !href.startsWith("//");

      if (isInternalPath) {
        e.preventDefault();
        const target = new URL(href, window.location.origin);
        const sourceParams = new URLSearchParams(searchWithDevice);
        sourceParams.forEach((value, key) => {
          if (!target.searchParams.has(key)) target.searchParams.set(key, value);
        });
        const clickedModuleId =
          link.dataset.moduleId ||
          link.closest("[data-module-id]")?.dataset?.moduleId ||
          link.closest("[data-uid-module-id]")?.dataset?.uidModuleId;
        if (clickedModuleId && !target.searchParams.has("moduleId")) {
          target.searchParams.set("moduleId", clickedModuleId);
        }
        const finalHref = `${target.pathname}${target.search}${target.hash}`;
        navigate(finalHref);
        setOpen(false);
      }
    };
    links.forEach(a => a.addEventListener("click", onLink));
    const buttons = [...root.querySelectorAll("button")];
    const onButton = (e) => {
      if (path === "/make-it-your-moment") {
        const button = e.currentTarget;
        const card = button.closest(".bg-card");
        if (card && button.matches("[data-action='book']")) {
          e.preventDefault();
          const name = card.querySelector(".bg-card__title")?.textContent?.trim() || "Custom Moment";
          const id = card.dataset.id || "custom-moment";
          const priceText = card.querySelector(".bg-card__meta li span")?.textContent || "";
          const price = priceText.match(/[\d.]+/)?.[0] || "";
          window.location.assign(buildMomentMenuUrl(
            searchWithDevice,
            qrContext,
            { id, name, price },
            getCustomMomentContext(searchWithDevice, qrContext),
            deviceId,
            returningCustomer,
            menuAppUrl,
          ));
          return;
        }
      }
      if (isReservationTrigger(e.currentTarget)) {
        e.preventDefault();
       openReservation(
  searchWithDevice,
  path,
  qrContext,
  setOpen,
  deviceId,
  headerModulesState.items,
  returningCustomer,
  menuAppUrl
);
      }
    };
    buttons.forEach((button) => button.addEventListener("click", onButton));

    // Lightweight reservation feedback for the original static form.
    const forms = [...root.querySelectorAll("form")];
    const onSubmit = (e) => {
      const form = e.currentTarget;
      if (!form.checkValidity()) return;
      if (form.id === "reserve-form" && path !== "/make-it-your-moment") {
        e.preventDefault();
        const note = form.querySelector("#reserve-note");
        if (note) note.textContent = "Reservation request received. We’ll confirm shortly.";
        form.reset();
      }
    };
    forms.forEach(f => f.addEventListener("submit", onSubmit));
    const cleanupReservation = initReservation(
      root,
      getRequestContext(searchWithDevice, qrContext),
      dispatch,
      deviceId,
      returningCustomer,
      websiteInfo,
      whatsappPhone,
    );

    return () => {
      toggle?.removeEventListener("click", onToggle);
      backdrop?.removeEventListener("click", onBackdrop);
      root.removeEventListener("click", onModuleReservation, true);
      links.forEach(a => a.removeEventListener("click", onLink));
      buttons.forEach((button) => button.removeEventListener("click", onButton));
      reservationModal?.querySelectorAll("[data-reserve-close]").forEach((element) => {
        element.removeEventListener("click", onReservationClose);
      });
      forms.forEach(f => f.removeEventListener("submit", onSubmit));
      cleanupReservation();
      setOpen(false);
      document.body.classList.remove("lounge-drawer-open");
    };
  }, [
  path,
  location.hash,
  location.search,
  qrContext,
  qrContextStatus,
  deviceId,
  returningCustomer,
  searchWithDevice,
  headerModulesState.items,
  menuAppUrl,
  liveSportsUrl,
  eventsUrl,
  websiteInfo,
  navigate,
  dispatch
]);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.slice(1);
      requestAnimationFrame(() => {
        setTimeout(
          () =>
            rootRef.current
              ?.querySelector(`#${CSS.escape(id)}`)
              ?.scrollIntoView({ behavior: "smooth", block: "start" }),
          50,
        );
      });
      return undefined;
    }

    window.scrollTo({ top: 0, behavior: "instant" });
    return undefined;
  }, [path, location.hash, location.search, searchWithDevice]);

  usePageModuleEffects({
    path,
    rootRef,
    cardModuleState,
    searchWithDevice,
    qrContext,
    deviceId,
    returningCustomer,
    menuAppUrl,
    headerModulesState,
    packageModuleState,
    membershipState,
    dispatch,
  });

  useHeaderModulesEffects({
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
  });

  useEffect(() => {
    if (!isReserveTableModulePage) {
      reservationCheckoutRedirected.current = "";
      return;
    }

    const checkoutDeviceId = resolveParam(location.search, "deviceId") || deviceId;
    if (
      qrContextBlocked ||
      qrContextStatus === "idle" ||
      qrContextStatus === "loading" ||
      websiteConfigStatus === "loading" ||
      (checkoutDeviceId === deviceId &&
        wifiCompanyId &&
        deviceCheck.status === "idle") ||
      (deviceCheck.status === "loading" &&
        checkoutDeviceId === deviceId &&
        deviceCheck.requestKey === JSON.stringify([deviceId, wifiCompanyId]))
    ) {
      return;
    }

    const redirectKey = `${location.pathname}${location.search}`;
    if (reservationCheckoutRedirected.current === redirectKey) return;
    reservationCheckoutRedirected.current = redirectKey;

    openReservation(
      searchWithDevice,
      "/",
      qrContext,
      () => {},
      checkoutDeviceId,
      headerModulesState.items,
      returningCustomer,
      menuAppUrl,
    );
  }, [
    deviceCheck.requestKey,
    deviceCheck.status,
    deviceId,
    headerModulesState.items,
    isReserveTableModulePage,
    location.pathname,
    location.search,
    menuAppUrl,
    path,
    qrContext,
    qrContextBlocked,
    qrContextStatus,
    returningCustomer,
    searchWithDevice,
    websiteConfigStatus,
    wifiCompanyId,
  ]);

  useEffect(() => {
    if (path !== "/menu") return;
    if (websiteConfigStatus !== "succeeded") return;
    if (qrContextBlocked) return;
    const hasFreshContext = qrContext?.data && hasMatchingParams(searchWithDevice, qrContext.params);
    const canRedirect = !location.search || hasFreshContext || qrContextStatus === "failed";
    if (canRedirect) window.location.replace(buildMenuUrl(searchWithDevice, qrContext, "/", deviceId, menuAppUrl));
  }, [path, searchWithDevice, location.search, qrContext, qrContextStatus, qrContextBlocked, deviceId, menuAppUrl, websiteConfigStatus]);

  if (path === "/screen-recording") {
    return <Navigate to={`/${searchWithDevice}`} replace />;
  }

  if (path === "/login") {
    if (websiteConfigStatus === "failed") {
      return (
        <div className="lounge-page lounge-page--redirect" role="alert">
          <p>Could not load venue information for {websiteDomain}.</p>
          <p>{websiteConfigError}</p>
          <button type="button" onClick={() => setWebsiteConfigRetry((attempt) => attempt + 1)}>
            Try again
          </button>
        </div>
      );
    }
    return (
      <div className="lounge-page lounge-page--redirect" role="status" aria-live="polite">
        <p className="bg-loading">Opening checkout...</p>
      </div>
    );
  }

  if (qrContextBlocked && path !== "/login") {
    return (
      <div className="lounge-page lounge-page--redirect" role="alert">
        <p>{qrContextError}</p>
      </div>
    );
  }

  if (path === "/loyalty-program") {
    return <Navigate to={`/${searchWithDevice}`} replace />;
  }

  if (path === "/free-wifi") {
    if (websiteConfigStatus === "failed") {
      return (
        <div className="lounge-page lounge-page--redirect" role="alert">
          <p>Could not load venue information for {websiteDomain}.</p>
          <p>{websiteConfigError}</p>
          <button type="button" onClick={() => setWebsiteConfigRetry((attempt) => attempt + 1)}>
            Try again
          </button>
        </div>
      );
    }
    if (isCustomerAuthLoading || !signedInCustomer) {
      return (
        <div className="lounge-page lounge-page--redirect" role="status" aria-live="polite">
          <p className="bg-loading">
            {websiteConfigStatus !== "succeeded"
              ? "Loading venue..."
              : isCustomerAuthLoading
                ? "Checking your account..."
                : "Opening checkout sign in..."}
          </p>
          {websiteConfigStatus === "succeeded" && !isCustomerAuthLoading && (
            <a className="offer-sheet__cta" href={loginCheckoutUrl}>
              Continue to sign in
            </a>
          )}
        </div>
      );
    }

    return (
      <FreeWifiPage
        siteName={siteName}
        logoUrl={logoUrl}
        wifiSettings={wifiSettings}
        wifiSettingsStatus={wifiSettingsStatus}
        wifiSettingsError={wifiSettingsError}
        onRetryWifiSettings={retryWifiSettings}
        homeHref={`/${searchWithDevice}`}
      />
    );
  }

  if (!hasWebsiteConfig || websiteConfigStatus === "loading") {
    return (
      <div className="lounge-page lounge-page--redirect" role="status" aria-live="polite">
        <p className="bg-loading">Loading venue...</p>
      </div>
    );
  }

  if (websiteConfigStatus === "failed") {
    return (
      <div className="lounge-page lounge-page--redirect" role="alert">
        <p>Could not load venue information for {websiteDomain}.</p>
        <p>{websiteConfigError}</p>
        <button type="button" onClick={() => setWebsiteConfigRetry((attempt) => attempt + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (path === "/call-waiter") {
    const requestContext = getRequestContext(searchWithDevice, qrContext);
    const isCheckingCallWaiterCustomer = Boolean(
      deviceId &&
      (requestContext.companyId || websiteInfo?.companyId) &&
      ["idle", "loading"].includes(deviceCheck.status),
    );
    return (
      <CallWaiterPage
        siteName={siteName}
        logoUrl={logoUrl}
        companyId={requestContext.companyId || websiteInfo?.companyId || ""}
        branchId={requestContext.branchId || websiteInfo?.branchId || ""}
        isCheckingCustomer={isCheckingCallWaiterCustomer}
        homeHref={`/${searchWithDevice}`}
        tableId={customerPortal.selectedTableId || requestContext.tableId}
        tableName={customerPortal.selectedTable?.name || requestContext.tableNumber || ""}
        tableLocked={Boolean(
          (requestContext.tableId || requestContext.tableNumber) && isQrEntry(location.search),
        )}
        restaurantEntry={
          isRestaurantTableEntry(location.search, qrContext) &&
          !diningSessionEnded
        }
        tables={customerPortal.tables}
        tableStatus={customerPortal.tableStatus}
        tableError={customerPortal.tableError}
        onTableChange={customerPortal.changeTable}
        onContinue={async ({ specialRequest, reservationDetails }) => {
          const companyId = requestContext.companyId || websiteInfo?.companyId || "";
          const branchId = requestContext.branchId || websiteInfo?.branchId || "";
          const tableId = customerPortal.selectedTableId || requestContext.tableId;
          if (!companyId || !branchId) {
            throw new Error("Restaurant details are missing. Please reopen this page from your table QR code.");
          }
          if (!tableId) throw new Error("Select your table before sending a service request.");

          const profile = customerPortal.customer || returningCustomer || {};
          const requestTypes = reservationDetails.requestTypes || [];
          if (!requestTypes.length) throw new Error("Select at least one service before submitting.");

          let customerId =
            customerPortal.customer?.customerId ||
            profile.customerId ||
            "";
          if (!customerId) {
            customerId = await fetchGuestCustomer({
              companyId,
              deviceId,
            });
          }

          await dispatch(submitReservation({
            payload: {
              companyId,
              branchId,
              customerId,
              guestCount: 1,
              reservationDateTime: new Date().toISOString().replace(/\.\d{3}Z$/, ""),
              reservationTitle: null,
              tableId,
              specialRequest,
              extraDetails: {
                requestType: "CALL_WAITER",
                id: requestTypes[0]?.id || "",
                name: requestTypes.map(({ name }) => name).join(", "),
              },
            },
            tableSessionId: requestContext.tableSessionId,
            deviceId,
          })).unwrap();
        }}
      />
    );
  }

  const privateExperienceOption = path.startsWith("/private-experience/")
    ? getPrivateExperienceOption(path)
    : null;
  if (privateExperienceOption) {
    const experienceModules = headerModulesState.items.flatMap(
      (header) => header.modules || [],
    ).filter((module) => module.status?.toUpperCase() === "ACTIVE");
    const configuredModule =
      experienceModules.find(
        (module) => module.uidModuleId === dynamicModuleId && dynamicModuleId,
      ) ||
      experienceModules.find(
        (module) =>
          getPrivateExperienceOption(module.moduleName)?.eventType ===
          privateExperienceOption.eventType,
      );
    const profile = customerPortal.customer || returningCustomer || {};
    const profileName = String(profile.name || profile.guestName || "").trim();
    const [firstName = "", ...lastNameParts] = profileName.split(/\s+/);
    const checkoutHref = buildPrivateExperienceCheckoutHref(
      {
        moduleName: privateExperienceOption.eventType,
        moduleType: configuredModule?.moduleType,
        uidModuleId: configuredModule?.uidModuleId || dynamicModuleId,
      },
      searchWithDevice,
      menuAppUrl,
      {
        eventType: privateExperienceOption.eventType,
      },
    );
    const [checkoutPath, checkoutQuery = ""] = checkoutHref.split("?", 2);
    const checkoutParams = new URLSearchParams(checkoutQuery);
    appendReturningParams(checkoutParams, {
      firstName: profile.firstName || firstName,
      lastName: profile.lastName || lastNameParts.join(" "),
      guestName: profile.guestName || profileName,
      countryCode: profile.countryCode || "",
      mobile: profile.mobile || "",
      dateOfBirth: profile.dateOfBirth || "",
      email: profile.email || "",
    });
    const checkoutUrl = `${checkoutPath}?${checkoutParams.toString()}`;

    return (
      <PrivateExperiencePage
        eventType={privateExperienceOption.eventType}
        description={configuredModule?.subtitle}
        bannerImage={configuredModule?.bannerImage || configuredModule?.icon}
        galleryImages={configuredModule?.galleryImages}
        highlights={configuredModule?.highlights}
        siteName={siteName}
        logoUrl={logoUrl}
        homeHref={`/${searchWithDevice}`}
        enquiryHref={checkoutUrl}
      />
    );
  }

  if (isReserveTableModulePage) {
    return (
      <div className="lounge-page lounge-page--redirect" role="status" aria-live="polite">
        <p className="bg-loading">Opening reservation checkout...</p>
      </div>
    );
  }

  if (isDynamicModulePage) {
    const isLoyaltyModule = /loyalty|reward/i.test(dynamicModuleName);
    const moduleReservationCategory =
      dynamicModuleName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_") ||
      "TABLE_RESERVATION";
    const bookDynamicModuleItem = (item, itemType) => {
      const bookingUrl = buildPackageMenuUrl(
        searchWithDevice,
        qrContext,
        {
          id: item.uidPackageId || item.uidCardId,
          name: item.name,
          type: itemType,
          price: item.price,
          category: moduleReservationCategory,
          categoryName: dynamicModuleName || "Lounge Module",
          bookingType: dynamicModuleName || "Lounge Module",
          moduleId: dynamicModuleId,
        },
        deviceId,
        returningCustomer,
        menuAppUrl,
      );
      window.location.assign(bookingUrl);
    };
    const loyaltyRegistrationHref = isLoyaltyModule
      ? buildPackageMenuUrl(
          searchWithDevice,
          qrContext,
          {
            id: dynamicModuleId,
            name: dynamicModuleName || "Loyalty Program",
            type: "membership",
            categoryName: dynamicModuleName || "Loyalty Program",
            category: "MEMBERSHIP",
            bookingType: "Membership",
            moduleId: dynamicModuleId,
          },
          deviceId,
          returningCustomer,
          menuAppUrl,
        )
      : "";

    return (
      <DynamicModulePage
        contentType={moduleContentType}
        moduleId={dynamicModuleId}
        moduleName={dynamicModuleName}
        moduleSubtitle={dynamicModuleSubtitle}
        search={searchWithDevice}
        qrContext={qrContext}
        siteName={siteName}
        logoUrl={logoUrl}
        registrationHref={loyaltyRegistrationHref}
        onBook={bookDynamicModuleItem}
      />
    );
  }

  if (path === "/exclusive-offers") {
    return (
      <ExclusiveOffersPage
        siteName={siteName}
        logoUrl={logoUrl}
        websiteInfo={websiteInfo}
        menuAppUrl={menuAppUrl}
      />
    );
  }

  if (path === "/menu") {
    return (
      <div className="lounge-page lounge-page--redirect" role="status" aria-live="polite">
        <p className="bg-loading">Opening menu...</p>
      </div>
    );
  }

  const tenantInfo = [
    websiteInfo?.branchName && `<strong>${escapeHtml(websiteInfo.branchName)}</strong>`,
    websiteInfo?.address && `<address>${escapeHtml(websiteInfo.address)}</address>`,
    displayPhone &&
      `<a href="tel:${escapeHtml(`${websiteInfo.countryCode || ""}${websiteInfo.phone || ""}`)}">${escapeHtml(displayPhone)}</a>`,
    websiteInfo?.timezone && `<span>Local timezone: ${escapeHtml(websiteInfo.timezone)}</span>`,
  ].filter(Boolean).join("");
  const pageHtml = `${html}${tenantInfo ? `<footer class="tenant-info">${tenantInfo}</footer>` : ""}`;

  return (
    <>
      <div
        ref={rootRef}
        className={pageClasses[path] || "font-body lounge-page"}
        data-website-url-id={websiteInfo?.websiteUrlId || ""}
        data-company-id={websiteInfo?.companyId || ""}
        data-branch-id={websiteInfo?.branchId || ""}
        data-branch-name={websiteInfo?.branchName || ""}
        data-timezone={websiteInfo?.timezone || ""}
        data-page-renderer="template"
        dangerouslySetInnerHTML={{ __html: pageHtml }}
      />
    </>
  );
}

export default function App() {
  const [venue, setVenue] = useState({});
  return (
    <CustomerPortalProvider {...venue}>
      <AppContent onVenueChange={setVenue} />
      <CallWaiterFab />
    </CustomerPortalProvider>
  );
}