import { Link } from "react-router-dom";

const FALLBACK_LOGO_URL = "/assets/images/logo.webp";

export default function LoungePageHeader({
  siteName,
  logoUrl,
  homeHref = "/",
  actions,
  accountControls,
  branchName = "",
  contentOnly = false,
  isHome = false,
}) {
  const normalizedName = String(siteName || "").trim().replace(/^the\s+/i, "").replace(/\s+/g, " ");
  const [brandName, ...brandDescription] = normalizedName.split(" ").filter(Boolean);
  const logoTitle = brandName ? `The ${brandName}` : "Digital Lounge";
  const logoTag = brandDescription.join(" ") || (brandName ? "DIGITAL LOUNGE" : "Guest Services");

  const handleLogoError = (event) => {
    const image = event.currentTarget;
    if (image.dataset.fallbackApplied === "true") {
      image.hidden = true;
      return;
    }
    image.dataset.fallbackApplied = "true";
    image.src = FALLBACK_LOGO_URL;
  };

  const content = (
    <>
      <Link
        className="logo lounge-header__logo"
        to={homeHref}
        aria-label={`${logoTitle} ${logoTag} home`}
      >
        <img
          className="logo__mark"
          src={logoUrl || FALLBACK_LOGO_URL}
          alt=""
          width="48"
          height="48"
          onError={handleLogoError}
        />
        <span className="logo__copy">
          <span className="logo__text">{logoTitle}</span>
          <span className="logo__tag">{logoTag}</span>
        </span>
      </Link>
      {actions || (isHome ? (
        <span className="dashboard-location">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
          </svg>
          {branchName}
        </span>
      ) : (
        <div className="lounge-header__actions">
          <Link className="bg-games-back" to={homeHref} aria-label="Back to Digital Lounge">
            <span aria-hidden="true">‹</span>
            <span>Lounge</span>
          </Link>
        </div>
      ))}
      <div className="customer-account-host">{accountControls}</div>
    </>
  );

  return contentOnly ? content : <header className="lounge-header">{content}</header>;
}
