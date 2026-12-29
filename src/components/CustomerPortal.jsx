import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import LoungePageHeader from "./LoungePageHeader";
import {
  extractCustomerToken,
  getCustomerRequestError,
  getCustomerSessionKey,
  getCustomerTokenExpiry,
  normalizeCustomerProfile,
} from "../utils/customerAuth.js";
import {
  fetchCustomerProfile,
  logoutCustomer,
  sendCustomerOtp,
  verifyCustomerOtp,
} from "../utils/customerApi.js";
import {
  clearSharedCustomerSession,
  getNextSignInTimestamp,
  getSafeTimeoutDelay,
  isSessionRevoked,
  readSharedCustomerSession,
  writeSharedCustomerSession,
} from "../utils/sharedCustomerSession.js";
import { fetchTables } from "../utils/waiterApi";
import { URLS } from "../config/urls";
import "../styles/customer-portal.css";

const CustomerPortalContext = createContext(null);

function readStoredSession(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    return stored && typeof stored === "object" ? stored : null;
  } catch {
    return null;
  }
}

function saveStoredSession(key, session) {
  try {
    localStorage.setItem(key, JSON.stringify(session));
  } catch (error) {
    console.error("Unable to persist the customer session in this browser:", error);
  }
}

function removeStoredSession(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {
    console.error("Unable to clear the customer session from this browser:", error);
  }
}

function saveCustomerSession(key, session, companyId) {
  // A session that was ended by a newer logout (on either site) must never be
  // saved again, otherwise a stale tab could sign the customer back in.
  if (session?.token && isSessionRevoked(companyId, session)) {
    removeStoredSession(key);
    return false;
  }
  saveStoredSession(key, session);
  if (session?.token) writeSharedCustomerSession(companyId, session);
  return true;
}

function clearCustomerSession(key, companyId, expectedToken) {
  removeStoredSession(key);
  clearSharedCustomerSession(companyId, expectedToken);
}

// Only a real "your sign-in is no longer valid" answer ends the session. A 403
// from a firewall/CORS/proxy, a timeout or a server error must NOT log the
// customer out of both sites.
function isExpiredCustomerSession(error) {
  const status = Number(error?.status || 0);
  const detail = `${error?.message || ""} ${error?.body || ""}`;
  const invalidSession =
    /(?:token|session|sign.?in|log.?in).{0,40}(?:expired|invalid|revoked|no longer valid)|(?:expired|invalid|revoked).{0,40}(?:token|session|sign.?in|log.?in)/i.test(
      detail,
    );
  return invalidSession && (status === 401 || status === 403 || status === 0);
}

function normalizeTableLabel(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^table/, "");
}

export function useCustomerPortal() {
  const context = useContext(CustomerPortalContext);
  if (!context) throw new Error("useCustomerPortal must be used within CustomerPortalProvider.");
  return context;
}

export function CustomerPortalProvider({
  children,
  companyId,
  branchId,
  defaultCountryCode = "+971",
  siteName = "",
  logoUrl = "",
  menuAppUrl = URLS.app.menuApp,
  branchName = "",
  sessionTableId = "",
  sessionTableName = "",
  sessionTableLocked = false,
  diningSessionEnded = false,
  loginCheckoutUrl = "",
}) {
  const [customer, setCustomer] = useState(null);
  const [token, setToken] = useState("");
  const [authCompanyId, setAuthCompanyId] = useState("");
  const [selectedTableId, setSelectedTableId] = useState("");
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [accountMount, setAccountMount] = useState(null);
  const [templateHeaderMount, setTemplateHeaderMount] = useState(null);
  const [tables, setTables] = useState([]);
  const [tableStatus, setTableStatus] = useState("idle");
  const [tableError, setTableError] = useState("");
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("details");
  const profileRefreshToken = useRef("");
  const location = useLocation();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: "",
    countryCode: defaultCountryCode,
    mobile: "",
    email: "",
    dob: "",
    tableId: "",
    otp: "",
  });
  const sessionKey = getCustomerSessionKey(companyId);
  const selectedTable = tables.find((table) => table.id === selectedTableId) ||
    (sessionTableName ? { id: sessionTableId, name: sessionTableName } : null);
  const isTableLocked = sessionTableLocked && !diningSessionEnded;

  useLayoutEffect(() => {
    let mount = null;
    let createdMount = false;
    const attachAccount = () => {
      const templateMount = document.querySelector(
        '[data-page-renderer="template"] .lounge-header__mount',
      );
      if (templateMount) {
        mount = null;
        createdMount = false;
        setAccountMount(null);
        setTemplateHeaderMount(templateMount);
        return;
      }
      setTemplateHeaderMount(null);
      if (mount?.isConnected) return;
      const header = document.querySelector(".lounge-header");
      if (!header) return;
      mount = header.querySelector(".customer-account-host");
      if (!mount) {
        mount = document.createElement("div");
        mount.className = "customer-account-host";
        header.append(mount);
        createdMount = true;
      }
      setAccountMount(mount);
    };
    const observer = new MutationObserver(attachAccount);
    observer.observe(document.getElementById("root") || document.body, {
      childList: true,
      subtree: true,
    });
    attachAccount();
    return () => {
      observer.disconnect();
      if (createdMount) mount?.remove();
      setAccountMount(null);
      setTemplateHeaderMount(null);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (defaultCountryCode) {
      setForm((current) =>
        current.countryCode === "+971" ? { ...current, countryCode: defaultCountryCode } : current,
      );
    }
  }, [defaultCountryCode]);

  useEffect(() => {
    if (!companyId) {
      setAuthCompanyId("");
      return undefined;
    }
    setAuthCompanyId("");
    const shared = readSharedCustomerSession(companyId);
    const localStored = readStoredSession(sessionKey);
    if (shared?.loggedOut) {
      removeStoredSession(sessionKey);
      setCustomer(null);
      setToken("");
      setSelectedTableId("");
      setForm((current) => ({ ...current, tableId: "" }));
      setAuthError("");
      setAuthCompanyId(companyId);
      return undefined;
    }
    const stored = shared?.token ? shared : localStored;
    if (!stored?.token) {
      setCustomer(null);
      setToken("");
      setSelectedTableId(stored?.tableId || sessionTableId || "");
      setAuthError("");
      setAuthCompanyId(companyId);
      return undefined;
    }

    if (shared?.token) {
      saveStoredSession(sessionKey, shared);
    } else {
      writeSharedCustomerSession(companyId, stored);
    }

    const expiresAt = Number(stored.expiresAt) || getCustomerTokenExpiry(stored.token);
    if (expiresAt && expiresAt <= Date.now()) {
      clearCustomerSession(sessionKey, companyId, stored.token);
      setCustomer(null);
      setToken("");
      setSelectedTableId(sessionTableId || "");
      setAuthError("Your saved sign-in has expired. Please sign in again.");
      setAuthCompanyId(companyId);
      return undefined;
    }

    const controller = new AbortController();
    setToken(stored.token);
    setSelectedTableId(stored.tableId || sessionTableId || "");
    setCustomer(normalizeCustomerProfile(stored.profile || {}, stored.profile || {}));
    setAuthError("");
    setAuthCompanyId(companyId);
    fetchCustomerProfile(stored.token, { signal: controller.signal })
      .then((profileResponse) => {
        if (controller.signal.aborted) return;
        const profile = normalizeCustomerProfile(profileResponse, stored.profile || {});
        setCustomer(profile);
        const next = { ...stored, expiresAt, profile };
        saveCustomerSession(sessionKey, next, companyId);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (isExpiredCustomerSession(error)) {
          clearCustomerSession(sessionKey, companyId, stored.token);
          setCustomer(null);
          setToken("");
          setSelectedTableId(sessionTableId || "");
          setAuthError("Your saved sign-in has expired. Please sign in again.");
          return;
        }
        console.error("Could not validate the saved customer session:", error);
      });

    return () => controller.abort();
  }, [companyId, sessionKey, sessionTableId]);

  useEffect(() => {
    const syncSession = (event) => {
      if (event.key !== null && event.key !== sessionKey) return;
      const shared = readSharedCustomerSession(companyId);
      if (shared?.loggedOut) {
        removeStoredSession(sessionKey);
        setCustomer(null);
        setToken("");
        setSelectedTableId("");
        setForm((current) => ({ ...current, tableId: "" }));
        setAuthError("");
        return;
      }
      const localStored = readStoredSession(sessionKey);
      const stored = shared?.token ? shared : localStored;
      if (!shared?.token && localStored?.token) {
        writeSharedCustomerSession(companyId, localStored);
      }
      const expiresAt = Number(stored?.expiresAt) || getCustomerTokenExpiry(stored?.token);
      if (!stored?.token || (expiresAt && expiresAt <= Date.now())) {
        if (stored?.token) {
          clearCustomerSession(sessionKey, companyId, stored.token);
        }
        setCustomer(null);
        setToken("");
        setSelectedTableId(sessionTableId || "");
        setAuthError("");
        return;
      }
      setToken(stored.token);
      setCustomer(normalizeCustomerProfile(stored.profile || {}, stored.profile || {}));
      setSelectedTableId(stored.tableId || sessionTableId || "");
      setAuthError("");
    };
    window.addEventListener("storage", syncSession);
    return () => window.removeEventListener("storage", syncSession);
  }, [companyId, sessionKey, sessionTableId]);

  useEffect(() => {
    const syncSharedSession = () => {
      const shared = readSharedCustomerSession(companyId);
      if (!shared) return;
      if (shared.loggedOut) {
        if (token || customer) {
          removeStoredSession(sessionKey);
          setCustomer(null);
          setToken("");
          setSelectedTableId("");
          setForm((current) => ({ ...current, tableId: "" }));
          setAuthError("");
        }
        return;
      }
      if (!shared.token) return;
      const expiresAt = Number(shared.expiresAt) || getCustomerTokenExpiry(shared.token);
      if (expiresAt && expiresAt <= Date.now()) {
        clearCustomerSession(sessionKey, companyId, shared.token);
        setCustomer(null);
        setToken("");
        setSelectedTableId(sessionTableId || "");
        return;
      }
      if (
        shared.token === token &&
        shared.profile?.customerId === customer?.customerId &&
        (customer?.name || profileRefreshToken.current === shared.token)
      ) return;
      saveStoredSession(sessionKey, shared);
      setToken(shared.token);
      const profile = normalizeCustomerProfile(shared.profile || {}, shared.profile || {});
      setCustomer(profile);
      setSelectedTableId(shared.tableId || sessionTableId || "");
      setAuthError("");
      if (!profile.name && profileRefreshToken.current !== shared.token) {
        profileRefreshToken.current = shared.token;
        fetchCustomerProfile(shared.token)
          .then((profileResponse) => {
            const latest = readSharedCustomerSession(companyId);
            if (latest?.token !== shared.token) return;
            const refreshedProfile = normalizeCustomerProfile(profileResponse, profile);
            const refreshedSession = { ...shared, profile: refreshedProfile };
            saveCustomerSession(sessionKey, refreshedSession, companyId);
            setCustomer(refreshedProfile);
          })
          .catch((error) => {
            if (isExpiredCustomerSession(error)) {
              clearCustomerSession(sessionKey, companyId, shared.token);
              setCustomer(null);
              setToken("");
              setSelectedTableId(sessionTableId || "");
              setAuthError("Your saved sign-in has expired. Please sign in again.");
              return;
            }
            console.error("Could not load the customer profile after shared sign-in:", error);
          });
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") syncSharedSession();
    };
    const interval = window.setInterval(syncSharedSession, 1000);
    window.addEventListener("focus", syncSharedSession);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncSharedSession);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [companyId, customer?.customerId, sessionKey, sessionTableId, token]);

  useEffect(() => {
    if (!token) return undefined;
    const stored = readStoredSession(sessionKey);
    const expiresAt = Number(stored?.expiresAt) || getCustomerTokenExpiry(token);
    if (!expiresAt) return undefined;
    const expireSession = () => {
      clearCustomerSession(sessionKey, companyId, token);
      setCustomer(null);
      setToken("");
      setSelectedTableId(sessionTableId || "");
      setAuthError("Your saved sign-in has expired. Please sign in again.");
    };
    // Browsers fire setTimeout immediately for delays above ~24.8 days, which
    // would end long sessions at once. Wait in capped steps and re-check.
    let timeout;
    const waitForExpiry = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        expireSession();
        return;
      }
      timeout = window.setTimeout(waitForExpiry, getSafeTimeoutDelay(remaining));
    };
    waitForExpiry();
    return () => window.clearTimeout(timeout);
  }, [companyId, sessionKey, sessionTableId, token]);

  useEffect(() => {
    if (!token || getCustomerTokenExpiry(token)) return undefined;
    let activeController = null;
    const validateSession = async () => {
      if (activeController) return;
      const controller = new AbortController();
      activeController = controller;
      try {
        await fetchCustomerProfile(token, { signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (isExpiredCustomerSession(error)) {
          clearCustomerSession(sessionKey, companyId, token);
          setCustomer(null);
          setToken("");
          setSelectedTableId(sessionTableId || "");
          setAuthError("Your saved sign-in has expired. Please sign in again.");
          return;
        }
        console.error("Could not validate the customer session:", error);
      } finally {
        if (activeController === controller) activeController = null;
      }
    };
    const interval = window.setInterval(validateSession, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") validateSession();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      activeController?.abort();
    };
  }, [companyId, sessionKey, sessionTableId, token]);

  useEffect(() => {
    if (!branchId) {
      setTables([]);
      setTableStatus("failed");
      setTableError("Table list is unavailable until the restaurant branch is identified.");
      return undefined;
    }
    const controller = new AbortController();
    setTableStatus("loading");
    setTableError("");
    fetchTables({ branchId, signal: controller.signal })
      .then((items) => {
        if (controller.signal.aborted) return;
        setTables(items);
        setTableStatus("succeeded");
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Could not load restaurant tables for the customer account", error);
        setTableError("Your table list is temporarily unavailable. Please try again later.");
        setTableStatus("failed");
      });
    return () => controller.abort();
  }, [branchId]);

  useEffect(() => {
    if ((!sessionTableId && !sessionTableName) || diningSessionEnded) return;
    const tableFromName = sessionTableName
      ? tables.find((table) =>
          [table.name, table.code].some(
            (value) => value && normalizeTableLabel(value) === normalizeTableLabel(sessionTableName),
          ),
        )
      : null;
    const nextTableId = sessionTableId || tableFromName?.id || "";
    setSelectedTableId(nextTableId);
    setForm((current) => ({ ...current, tableId: nextTableId }));
    const stored = readStoredSession(sessionKey) || {};
    saveCustomerSession(
      sessionKey,
      { ...stored, tableId: nextTableId },
      companyId,
    );
  }, [companyId, diningSessionEnded, sessionKey, sessionTableId, sessionTableName, tables]);

  useEffect(() => {
    if (!diningSessionEnded) return;
    setSelectedTableId("");
    const stored = readStoredSession(sessionKey) || {};
    saveCustomerSession(
      sessionKey,
      { ...stored, tableId: "" },
      companyId,
    );
  }, [companyId, diningSessionEnded, sessionKey]);

  const updateForm = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setAuthError("");
  };

  const openLoginCheckout = () => {
    const checkoutUrl = loginCheckoutUrl || `${menuAppUrl}/checkout?step=about-you&auth=login`;
    window.location.assign(checkoutUrl);
  };

  const requestOtp = async (event) => {
    event.preventDefault();
    if (!companyId) {
      setAuthError("Restaurant details are not ready. Please try again in a moment.");
      return;
    }
    if (!form.countryCode.trim() || !form.mobile.trim()) {
      setAuthError("Enter your country code and mobile number.");
      return;
    }
    if (mode === "register" && (!form.firstName.trim() || !form.dob)) {
      setAuthError("Name and birthday are required to register.");
      return;
    }
    setBusy(true);
    setAuthError("");
    try {
      await sendCustomerOtp({
        companyId,
        countryCode: form.countryCode.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        isRegistration: mode === "register",
        firstName: form.firstName.trim(),
        dob: form.dob,
        tableId: form.tableId,
      });
      setForm((current) => ({ ...current, otp: "" }));
      setStep("otp");
    } catch (error) {
      setAuthError(
        getCustomerRequestError(
          error,
          "We couldn't send a verification code. Check your details and try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmOtp = async (event) => {
    event.preventDefault();
    if (!form.otp.trim()) {
      setAuthError("Enter the verification code.");
      return;
    }
    setBusy(true);
    setAuthError("");
    try {
      const verified = await verifyCustomerOtp({
        companyId,
        countryCode: form.countryCode.trim(),
        mobile: form.mobile.trim(),
        otp: form.otp.trim(),
      });
      const customerToken = extractCustomerToken(verified);
      if (!customerToken) {
        throw new Error("OTP was accepted, but the API did not return a customer token.");
      }

      const fallbackProfile = normalizeCustomerProfile({}, {
        firstName: form.firstName.trim(),
        countryCode: form.countryCode.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        dob: form.dob,
        tableId: form.tableId,
      });
      const profile = normalizeCustomerProfile(verified, fallbackProfile);
      const nextSession = {
        token: customerToken,
        profile,
        tableId: form.tableId || sessionTableId || "",
        expiresAt: getCustomerTokenExpiry(customerToken) || undefined,
        signedInAt: getNextSignInTimestamp(companyId),
      };
      saveCustomerSession(sessionKey, nextSession, companyId);
      setToken(customerToken);
      setCustomer(profile);
      setSelectedTableId(nextSession.tableId);
      setIsAccountMenuOpen(false);

      const requestedDestination =
        location.state?.returnTo ||
        new URLSearchParams(location.search).get("returnTo") ||
        `/${location.search}`;
      const returnTo = requestedDestination.startsWith("/") && !requestedDestination.startsWith("//")
        ? requestedDestination
        : `/${location.search}`;
      navigate(returnTo === "/login" || returnTo.startsWith("/login?") ? `/${location.search}` : returnTo, { replace: true });

      try {
        const profileResponse = await fetchCustomerProfile(customerToken);
        const refreshedProfile = normalizeCustomerProfile(profileResponse, profile);
        setCustomer(refreshedProfile);
        saveCustomerSession(
          sessionKey,
          { ...nextSession, profile: refreshedProfile },
          companyId,
        );
      } catch (error) {
        if (isExpiredCustomerSession(error)) {
          clearCustomerSession(sessionKey, companyId, customerToken);
          setCustomer(null);
          setToken("");
          setAuthError("Your saved sign-in has expired. Please sign in again.");
          return;
        }
        console.error("Customer authenticated, but profile refresh failed:", error);
      }
    } catch (error) {
      setAuthError(
        getCustomerRequestError(error, "We couldn't verify that code. Check it and try again."),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setAuthError("");
    const currentToken = token;
    clearCustomerSession(sessionKey, companyId);
    setCustomer(null);
    setToken("");
    setSelectedTableId("");
    setForm((current) => ({ ...current, tableId: "" }));
    setIsAccountMenuOpen(false);
    try {
      if (currentToken) await logoutCustomer(currentToken);
    } catch (error) {
      // The customer is already signed out on both sites; only the server-side
      // revoke failed, so do not show a misleading "could not log you out" error.
      console.error("Customer was signed out locally, but the logout request failed:", error);
    } finally {
      setBusy(false);
    }
  };

  const changeTable = (tableId) => {
    setSelectedTableId(tableId);
    const stored = readStoredSession(sessionKey) || {};
    saveCustomerSession(
      sessionKey,
      {
        ...stored,
        token,
        profile: customer,
        tableId,
        expiresAt: Number(stored.expiresAt) || getCustomerTokenExpiry(token) || undefined,
      },
      companyId,
    );
  };

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setStep("details");
    setAuthError("");
  };
  const returnToDetails = () => {
    setStep("details");
    setForm((current) => ({ ...current, otp: "" }));
    setAuthError("");
  };

  const value = {
    customer,
    token,
    companyId,
    branchId,
    isLoading: !companyId || authCompanyId !== companyId,
    selectedTableId,
    selectedTable,
    tables,
    tableStatus,
    tableError,
    isTableLocked,
    changeTable,
    auth: {
      mode,
      step,
      form,
      error: authError,
      busy,
      updateForm,
      changeMode,
      requestOtp,
      confirmOtp,
      returnToDetails,
    },
  };
  const buildMenuAppHref = (path) => {
    const appBaseUrl = new URL(menuAppUrl, window.location.origin);
    const destination = new URL(path, appBaseUrl);
    const params = new URLSearchParams(location.search);
    ["companyId", "branchId"].forEach((key) => {
      const currentValue = params.get(key);
      if (currentValue) destination.searchParams.set(key, currentValue);
    });
    if (companyId) destination.searchParams.set("companyId", companyId);
    return destination.href;
  };

  const accountControls = (
    <div className="customer-account" aria-label="Customer account">
      {branchId && (
        <label className="customer-account__table">
          <span>Table No.</span>
          <select
            aria-label="Select your table"
            value={selectedTableId}
            onChange={(event) => changeTable(event.target.value)}
            disabled={tableStatus !== "succeeded" || tables.length === 0 || isTableLocked}
            title={
              isTableLocked
                ? "Table is locked to the scanned QR code."
                : tables.length === 0 && tableStatus === "succeeded"
                  ? "No tables are available for this restaurant."
                  : tableError
            }
          >
            <option value="">{selectedTable?.name || "Select table"}</option>
            {selectedTableId && !tables.some((table) => table.id === selectedTableId) && (
              <option value={selectedTableId}>
                {selectedTable?.name || sessionTableName || "Scanned table"}
              </option>
            )}
            {tables.map((table) => (
              <option value={table.id} key={table.id}>{table.name}</option>
            ))}
          </select>
        </label>
      )}
      {customer ? (
        <>
          <div className="customer-account__profile">
            <button
              type="button"
              className="customer-account__name"
              title={customer.name || customer.mobile}
              aria-expanded={isAccountMenuOpen}
              aria-haspopup="menu"
              onClick={() => setIsAccountMenuOpen((open) => !open)}
            >
              {customer.name || customer.mobile || "Account"}
            </button>
            {isAccountMenuOpen && (
              <div className="customer-account__menu" role="menu">
                <a
                  href={buildMenuAppHref("/orders?all=true")}
                  role="menuitem"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  Order History
                </a>
                <a
                  href={buildMenuAppHref("/profile")}
                  role="menuitem"
                  onClick={() => setIsAccountMenuOpen(false)}
                >
                  Addresses
                </a>
                <button
                  type="button"
                  role="menuitem"
                  className="customer-account__logout"
                  onClick={handleLogout}
                  disabled={busy}
                >
                  {busy ? "Signing out…" : "Logout"}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <button type="button" className="customer-account__button" onClick={openLoginCheckout}>
          Login
        </button>
      )}
    </div>
  );

  return (
    <CustomerPortalContext.Provider value={value}>
      {accountMount && createPortal(accountControls, accountMount)}
      {templateHeaderMount && createPortal(
        <LoungePageHeader
          siteName={siteName}
          logoUrl={logoUrl}
          branchName={branchName}
          homeHref={`/${location.search}`}
          isHome={location.pathname === "/" || location.pathname === "/index.html"}
          contentOnly
          accountControls={accountControls}
        />,
        templateHeaderMount,
      )}
      {authError && (
        <p className="customer-account__error" role="alert">{authError}</p>
      )}
      {children}
    </CustomerPortalContext.Provider>
  );
}

export function CustomerAuthPage({ siteName, logoUrl, homeHref = "/" }) {
  const { customer, tables, tableStatus, tableError, auth } = useCustomerPortal();
  const { mode, step, form, error, busy } = auth;
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <main className="customer-auth-page lounge-page">
      <a className="skip-link" href="#customer-auth-main">Skip to content</a>
      <div className="customer-auth-page__shell">
        <header className="lounge-header customer-auth-page__header">
          <a className="customer-auth-page__brand" href={homeHref}>
            {logoUrl && !logoFailed && (
              <img src={logoUrl} alt="" width="44" height="44" onError={() => setLogoFailed(true)} />
            )}
            <span>{siteName || "Digital Lounge"}</span>
          </a>
          <a className="customer-auth-page__back" href={homeHref}>Back to lounge</a>
        </header>
        <section className="customer-auth-page__card" id="customer-auth-main" aria-labelledby="customer-auth-title">
          <p className="customer-auth-page__eyebrow">Customer account</p>
          <h1 id="customer-auth-title">
            {step === "otp" ? "Verify your mobile" : mode === "register" ? "Create your account" : "Welcome back"}
          </h1>
          {customer ? (
            <p className="customer-auth__hint">
              You’re signed in as {customer.name || customer.mobile}.
            </p>
          ) : (
            <>
              {step === "details" && (
                <div className="customer-auth__tabs" role="tablist" aria-label="Customer account type">
                  <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => auth.changeMode("login")}>
                    Existing User
                  </button>
                  <button type="button" role="tab" aria-selected={mode === "register"} onClick={() => auth.changeMode("register")}>
                    New User
                  </button>
                </div>
              )}
              <form onSubmit={step === "otp" ? auth.confirmOtp : auth.requestOtp}>
                {mode === "register" && (
                  <label>
                    Name *
                    <input autoComplete="name" value={form.firstName} onChange={(event) => auth.updateForm("firstName", event.target.value)} required />
                  </label>
                )}
                <div className="customer-auth__phone">
                  <label>
                    Country code *
                    <input inputMode="tel" value={form.countryCode} onChange={(event) => auth.updateForm("countryCode", event.target.value)} required />
                  </label>
                  <label>
                    Mobile number *
                    <input type="tel" autoComplete="tel-national" inputMode="tel" value={form.mobile} onChange={(event) => auth.updateForm("mobile", event.target.value)} required />
                  </label>
                </div>
                {step === "otp" && (
                  <>
                    <p className="customer-auth__hint">
                      Enter the verification code sent to {form.countryCode} {form.mobile}.
                    </p>
                    <label>
                      Verification code *
                      <input
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        maxLength={8}
                        value={form.otp}
                        onChange={(event) => auth.updateForm("otp", event.target.value.replace(/\D/g, ""))}
                        required
                      />
                    </label>
                  </>
                )}
                {mode === "register" && (
                  <>
                    <label>
                      Email ID (optional)
                      <input type="email" autoComplete="email" value={form.email} onChange={(event) => auth.updateForm("email", event.target.value)} />
                    </label>
                    <label>
                      Birthday *
                      <input type="date" autoComplete="bday" value={form.dob} onChange={(event) => auth.updateForm("dob", event.target.value)} required />
                    </label>
                    <label>
                      Table number (optional)
                      <select value={form.tableId} onChange={(event) => auth.updateForm("tableId", event.target.value)} disabled={tableStatus !== "succeeded"}>
                        <option value="">Select a table</option>
                        {tables.map((table) => (
                          <option value={table.id} key={table.id}>{table.name}</option>
                        ))}
                      </select>
                      {tableStatus === "failed" && <small role="alert">{tableError}</small>}
                    </label>
                  </>
                )}
                {error && <p className="customer-auth__error" role="alert">{error}</p>}
                {step === "details" && (
                  <p className="customer-auth__hint">A verification code will be sent to your mobile number.</p>
                )}
                <button className="customer-auth__submit" type="submit" disabled={busy}>
                  {busy ? (step === "otp" ? "Verifying…" : "Sending…") : step === "otp" ? "Verify" : "Send OTP"}
                </button>
                {step === "otp" && (
                  <button className="customer-auth__back" type="button" onClick={auth.returnToDetails}>
                    Change mobile number
                  </button>
                )}
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}