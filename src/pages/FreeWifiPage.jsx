import { QRCodeSVG } from "qrcode.react";
import { createWifiQrPayload } from "../utils/wifiSettings";

export default function FreeWifiPage({
  siteName,
  logoUrl,
  wifiSettings,
  accessStatus,
  accessError,
  isReturningCustomer,
  isVisitExited = false,
  onRetry,
  homeHref = "/",
  reservationHref = `${homeHref}#reserve`,
}) {
  const qrPayload = wifiSettings?.enabled ? createWifiQrPayload(wifiSettings) : "";

  return (
    <div className="lounge-page offer-page free-wifi-page">
      <div className="lounge-bg" aria-hidden="true">
        <div
          className="lounge-bg__image"
          style={{ backgroundImage: "url('/assets/images/index-hero-bg.webp')" }}
        />
        <div className="lounge-bg__overlay" />
      </div>

      <div className="lounge-shell bg-games-shell">
        <header className="lounge-header">
          <a className="logo lounge-header__logo" href={homeHref} aria-label={`${siteName || "Digital Lounge"} home`}>
            {logoUrl && <img className="logo__mark" src={logoUrl} alt="" width="48" height="48" />}
            <span className="logo__copy">
              <span className="logo__text">{siteName || "DESIRE"}</span>
              <span className="logo__tag">{siteName ? "DIGITAL LOUNGE" : "SHEESHA LOUNGE"}</span>
            </span>
          </a>
          <a className="bg-games-back" href={homeHref} aria-label="Back to Digital Lounge">
            <span aria-hidden="true">‹</span>
            <span>Lounge</span>
          </a>
        </header>

        <main id="main" className="lounge-main bg-games-main">
          <article className="offer-sheet">
            <section className="offer-sheet__panel free-wifi-panel" aria-labelledby="wifi-title">
              <header className="offer-sheet__banner">
                <span className="lounge-panel__rule" aria-hidden="true" />
                <h1 id="wifi-title">Free Wi-Fi</h1>
                <span className="lounge-panel__rule" aria-hidden="true" />
              </header>

              <p className="offer-sheet__tagline">Stay connected while you relax.</p>

              {accessStatus === "idle" || accessStatus === "loading" ? (
                <p className="free-wifi-message" role="status">Checking your guest access…</p>
              ) : accessStatus === "failed" && !wifiSettings?.enabled ? (
                <div>
                  <p className="free-wifi-message" role="alert">
                    {accessError || "We couldn’t verify your guest access. Please try again or ask our team for help."}
                  </p>
                  <button
                    className="offer-sheet__cta"
                    type="button"
                    onClick={onRetry}
                  >
                    Try again
                  </button>
                </div>
              ) : accessStatus === "succeeded" && !isReturningCustomer ? (
                <p className="free-wifi-message" role="status">
                  Opening the reservation page…
                </p>
              ) : !wifiSettings?.enabled ? (
                <p className="free-wifi-message" role="status">
                  Wi-Fi details are not configured. Please ask our team for help.
                </p>
              ) : (
                <>
                  {accessStatus === "failed" ? (
                    <>
                      <p className="free-wifi-message" role="alert">
                        We couldn’t verify your visit. The network name is below; the password and QR code are available after checkout.
                      </p>
                      <a className="offer-sheet__cta" href={reservationHref}>
                        New guest? Make a reservation
                      </a>
                      <button
                        className="offer-sheet__cta"
                        type="button"
                        onClick={onRetry}
                      >
                        Retry verification
                      </button>
                    </>
                  ) : (
                    <p className="free-wifi-message">
                      Connect to the guest network using the details below or scan the Wi-Fi QR code.
                    </p>
                  )}
                  <dl className="free-wifi-credentials">
                    <div className="free-wifi-credential">
                      <dt>Network name</dt>
                      <dd>{wifiSettings.ssid}</dd>
                    </div>
                    {isVisitExited && wifiSettings.securityType !== "nopass" && (
                      <div className="free-wifi-credential">
                        <dt>Password</dt>
                        <dd>{wifiSettings.password}</dd>
                      </div>
                    )}
                  </dl>
                  {isVisitExited ? (
                    <>
                      {wifiSettings.instructions && (
                        <p className="free-wifi-message free-wifi-message--instructions">{wifiSettings.instructions}</p>
                      )}
                      {qrPayload ? (
                        <div className="free-wifi-qr">
                          <QRCodeSVG
                            value={qrPayload}
                            size={220}
                            bgColor="#ffffff"
                            fgColor="#111111"
                            level="M"
                            includeMargin
                            title="Guest Wi-Fi connection QR code"
                          />
                        </div>
                      ) : (
                        <p className="free-wifi-message" role="alert">
                          A direct-connection QR code is unavailable for this Wi-Fi configuration.
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="free-wifi-message" role="status">
                      The Wi-Fi password and QR code will appear after checkout.
                    </p>
                  )}
                </>
              )}

              <a className="offer-sheet__cta" href={homeHref}>
                Back to Digital Lounge
              </a>
              <p className="offer-sheet__brand">{siteName || "Digital Lounge"} · Guest Wi-Fi</p>
            </section>
          </article>
        </main>
      </div>
    </div>
  );
}
