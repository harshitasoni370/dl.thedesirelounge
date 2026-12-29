import { useEffect, useState } from "react";
import LoungePageHeader from "../components/LoungePageHeader";
import { fetchWaiterTypes } from "../utils/waiterApi";

function readErrorMessage(error, fallback) {
  return typeof error?.message === "string" && error.message.trim()
    ? error.message
    : fallback;
}

function getServiceIcon(name) {
  const service = name.toLowerCase();
  if (service.includes("waiter")) return "🔔";
  if (service.includes("manager")) return "👤";
  if (service.includes("power bank") || service.includes("charger")) return "🔋";
  if (service.includes("water")) return "💧";
  if (service.includes("tissue") || service.includes("napkin")) return "🧻";
  if (service.includes("cutlery")) return "🍴";
  if (service.includes("clean")) return "🧹";
  if (service.includes("ac") || service.includes("air")) return "❄️";
  if (service.includes("wi-fi") || service.includes("wifi")) return "📶";
  if (service.includes("bill")) return "🧾";
  if (service.includes("takeaway")) return "🥡";
  if (service.includes("deliver")) return "🛵";
  return "✦";
}

export default function CallWaiterPage({
  siteName,
  logoUrl,
  companyId,
  branchId,
  isCheckingCustomer = false,
  homeHref = "/",
  tableId = "",
  tableName = "",
  tableLocked = false,
  tables = [],
  tableStatus = "idle",
  tableError = "",
  restaurantEntry = false,
  onTableChange,
  onContinue,
}) {
  const [types, setTypes] = useState([]);
  const [typesStatus, setTypesStatus] = useState("loading");
  const [typesError, setTypesError] = useState("");
  const [typesRetry, setTypesRetry] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [note, setNote] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const venueName = siteName || "DESIRE";

  useEffect(() => {
    if (!restaurantEntry) {
      setTypesStatus("failed");
      setTypesError("Call Waiter is available only while you are at a restaurant table.");
      return undefined;
    }
    if (!companyId || !branchId) {
      setTypesStatus("failed");
      setTypesError("Venue details are missing. Please reopen this page from your table QR code.");
      return undefined;
    }

    const controller = new AbortController();
    setTypesStatus("loading");
    setTypesError("");

    fetchWaiterTypes({ companyId, branchId, signal: controller.signal })
      .then((items) => {
        setTypes(items);
        setTypesStatus("succeeded");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setTypesError(readErrorMessage(error, "Unable to load request types. Please try again."));
        setTypesStatus("failed");
      });

    return () => controller.abort();
  }, [companyId, branchId, restaurantEntry, typesRetry]);

  const toggleRequestType = (id) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
    setSubmitError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!restaurantEntry) {
      setSubmitError("Call Waiter is available only while you are at a restaurant table.");
      return;
    }
    if (isCheckingCustomer) {
      setSubmitError("Please wait while we verify your guest details.");
      return;
    }
    if (!tableId) {
      setSubmitError("Select your table before sending a service request.");
      return;
    }

    const selectedTypes = types.filter((type) => selectedIds.includes(type.id));
    const selectedReasons = selectedTypes.map((type) => type.name);
    if (!selectedReasons.length) {
      setSubmitError("Please select at least one service.");
      return;
    }

    const reservationTitle = "Call Waiter";
    const reservationDetails = {
      id: "call-waiter",
      name: "Call Waiter",
      type: "call-waiter",
      categoryName: "Call Waiter",
      category: "CALL_WAITER",
      bookingType: "Call Waiter",
      reasons: selectedReasons,
      requestTypes: selectedTypes.map(({ id, name }) => ({ id, name })),
      note: note.trim(),
      selectedItem: {
        id: "call-waiter-reason",
        name: selectedReasons.join(", "),
      },
    };
    const specialRequest = [
      "Call waiter requested.",
      `Reason(s): ${selectedReasons.join(", ")}.`,
      note.trim() ? `Additional note: ${note.trim()}` : "",
    ]
      .filter(Boolean)
      .join(" ");

    setIsSubmitting(true);
    setSubmitError("");
    try {
      await onContinue({ specialRequest, reservationTitle, reservationDetails });
      setRequestSubmitted(true);
    } catch (error) {
      setSubmitError(readErrorMessage(error, "Unable to submit the waiter request. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="lounge-page offer-page call-waiter-page">
      <a className="skip-link" href="#main">Skip to content</a>

      <div className="lounge-bg" aria-hidden="true">
        <div
          className="lounge-bg__image"
          style={{ backgroundImage: "url('/assets/images/index-hero-bg.webp')" }}
        />
        <div className="lounge-bg__overlay" />
      </div>

      <div className="lounge-shell bg-games-shell call-waiter-shell">
        <LoungePageHeader siteName={venueName} logoUrl={logoUrl} homeHref={homeHref} />

        <main id="main" className="lounge-main bg-games-main call-waiter-main">
          <section className="lounge-hero call-waiter-hero" aria-labelledby="waiter-heading">
            <p className="lounge-hero__welcome">Assistance</p>
            <h1 id="waiter-heading" className="lounge-hero__title">Call Waiter / Request Service</h1>
            <p className="lounge-hero__copy">
              Choose one or more services. Add an optional note, and our team will be with you shortly.
            </p>
          </section>

          <section className="lounge-panel call-waiter-panel" aria-labelledby="reasons-heading">
            <div className="lounge-panel__head">
              <span className="lounge-panel__rule" aria-hidden="true" />
              <h2 id="reasons-heading">How Can We Help?</h2>
              <span className="lounge-panel__rule" aria-hidden="true" />
            </div>

            <form className="call-waiter-form" onSubmit={handleSubmit}>
              <label className="call-waiter-field" htmlFor="waiter-table">
                <span>Table number *</span>
                <select
                  id="waiter-table"
                  name="tableId"
                  value={tableId}
                  onChange={(event) => onTableChange?.(event.target.value)}
                  disabled={tableLocked || (tableStatus !== "succeeded" && !tableId)}
                  required
                  title={tableLocked ? "Table is locked to the scanned QR code." : tableError}
                >
                  <option value="">Select your table</option>
                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>{table.name}</option>
                  ))}
                  {tableId && !tables.some((table) => table.id === tableId) && (
                    <option value={tableId}>{tableName || "Current table"}</option>
                  )}
                </select>
                {tableError && <small role="alert">{tableError}</small>}
              </label>
              <fieldset className="call-waiter-reasons">
                <legend className="call-waiter-reasons__label">Select one or more services *</legend>
                {typesStatus === "loading" && (
                  <p className="call-waiter-note" role="status">Loading request types…</p>
                )}
                {typesStatus === "failed" && (
                  <div className="call-waiter-error call-waiter-message call-waiter-message--error" role="alert">
                    <span>{typesError}</span>
                    <button
                      type="button"
                      className="call-waiter-retry"
                      onClick={() => setTypesRetry((attempt) => attempt + 1)}
                    >
                      Try again
                    </button>
                  </div>
                )}
                {typesStatus === "succeeded" && types.length === 0 && (
                  <p className="call-waiter-error call-waiter-message call-waiter-message--error" role="alert">
                    No waiter request types are available right now.
                  </p>
                )}
                {typesStatus === "succeeded" && types.map((type) => (
                  <button
                    className={`call-waiter-option${selectedIds.includes(type.id) ? " is-selected" : ""}`}
                    key={type.id}
                    type="button"
                    aria-pressed={selectedIds.includes(type.id)}
                    onClick={() => toggleRequestType(type.id)}
                  >
                    <span className="call-waiter-option__icon" aria-hidden="true">{getServiceIcon(type.name)}</span>
                    <span className="call-waiter-option__text">
                      <strong>{type.name}</strong>
                      {type.description && <small>{type.description}</small>}
                    </span>
                  </button>
                ))}
              </fieldset>

              <label className="call-waiter-field" htmlFor="waiter-note">
                <span>Additional note <em>(optional)</em></span>
                <textarea
                  id="waiter-note"
                  name="note"
                  rows="3"
                  maxLength="200"
                  placeholder="Anything else we should know?"
                  value={note}
                  onChange={(event) => {
                    setNote(event.target.value);
                    setSubmitError("");
                  }}
                />
              </label>

              {submitError && (
                <p className="call-waiter-error call-waiter-message call-waiter-message--error" role="alert">
                  {submitError}
                </p>
              )}
              {requestSubmitted && (
                <p className="call-waiter-note" role="status">
                  Your waiter request has been sent.
                </p>
              )}

              <button
                className="call-waiter-submit"
                type="submit"
                disabled={
                  typesStatus !== "succeeded" ||
                  types.length === 0 ||
                  isCheckingCustomer ||
                  isSubmitting ||
                  requestSubmitted
                }
              >
                <span className="call-waiter-submit__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M6 9a6 6 0 0 0 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9" />
                    <path d="M10 21a2 2 0 0 0 4 0" />
                  </svg>
                </span>
                {isCheckingCustomer
                  ? "Checking guest details…"
                  : isSubmitting
                    ? "Submitting request…"
                    : requestSubmitted
                      ? "Request submitted"
                    : "Submit request"}
              </button>
            </form>
          </section>
        </main>
      </div>
    </div>
  );
}
