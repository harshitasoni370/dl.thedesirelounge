import LoungePageHeader from "../components/LoungePageHeader";
import { getImageUrl } from "../utils/imageUrl";

const DEFAULT_HIGHLIGHTS = [
  "Share your event details and preferences.",
  "Discuss available services with the team.",
  "Confirm arrangements after enquiry review.",
];

export default function PrivateExperiencePage({
  eventType,
  description,
  bannerImage,
  galleryImages = [],
  highlights = [],
  siteName,
  logoUrl,
  homeHref = "/",
  enquiryHref,
}) {
  const image = bannerImage
    ? getImageUrl(bannerImage)
    : "/assets/images/index-hero-bg.webp";
  const serviceHighlights = highlights.length ? highlights : DEFAULT_HIGHLIGHTS;

  return (
    <div className="lounge-page offer-page private-experience-page">
      <div className="lounge-bg" aria-hidden="true">
        <div className="lounge-bg__image" style={{ backgroundImage: `url("${image}")` }} />
        <div className="lounge-bg__overlay" />
      </div>
      <div className="lounge-shell bg-games-shell">
        <LoungePageHeader siteName={siteName} logoUrl={logoUrl} homeHref={homeHref} />

        <main id="main" className="lounge-main bg-games-main private-experience-main">
          <section className="private-experience-hero" aria-labelledby="private-experience-title">
            <img className="private-experience-hero__image" src={image} alt="" />
            <div className="private-experience-hero__content">
              <p className="lounge-hero__welcome">Celebrate &amp; Connect</p>
              <h1 id="private-experience-title">{eventType}</h1>
              <p>{description || `Tell us about your ${eventType.toLowerCase()} and our team will follow up to discuss your requirements and available services.`}</p>
              <a className="offer-sheet__cta private-experience-cta" href={enquiryHref}>
                Enquire Now
              </a>
            </div>
          </section>

          <section className="lounge-panel private-experience-panel" aria-labelledby="private-experience-highlights">
            <div className="lounge-panel__head">
              <span className="lounge-panel__rule" aria-hidden="true" />
              <h2 id="private-experience-highlights">Service Highlights</h2>
              <span className="lounge-panel__rule" aria-hidden="true" />
            </div>
            <ul className="private-experience-highlights">
              {serviceHighlights.map((highlight, index) => (
                <li key={`${highlight}-${index}`}>{highlight}</li>
              ))}
            </ul>
          </section>

          {galleryImages.length > 0 && (
            <section className="lounge-panel private-experience-panel" aria-labelledby="private-experience-gallery">
              <div className="lounge-panel__head">
                <span className="lounge-panel__rule" aria-hidden="true" />
                <h2 id="private-experience-gallery">Gallery</h2>
                <span className="lounge-panel__rule" aria-hidden="true" />
              </div>
              <div className="private-experience-gallery">
                {galleryImages.map((galleryImage, index) => (
                  <img
                    key={`${galleryImage}-${index}`}
                    src={getImageUrl(galleryImage)}
                    alt={`${eventType} gallery ${index + 1}`}
                    loading="lazy"
                  />
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
