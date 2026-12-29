import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPrivateExperienceCheckoutHref,
  buildModulePageHref,
  getPrivateExperienceOption,
  getBirthdayPackageModuleId,
  getCorporateBookingModuleId,
  getModuleIdByStaticPath,
  getStaticModulePath,
  getStaticModulePathForModule,
  isMenuModuleName,
  isLiveSportsModuleName,
  isEventsModuleName,
  isReservationModuleName,
  isCateringModuleName,
  isPrivateExperienceModuleName,
  isLoyaltyRewardsModuleName,
} from "./moduleRouting.js";

test("recognizes private experience modules from admin navigation", () => {
  assert.equal(isPrivateExperienceModuleName("Private Experience"), true);
  assert.equal(isPrivateExperienceModuleName("private-experience enquiry"), true);
  assert.equal(isPrivateExperienceModuleName("Birthday Celebrations"), false);
});

test("maps each private experience service to a dedicated landing page", () => {
  const options = [
    ["Catering", "/private-experience/catering"],
    ["Private Gathering", "/private-experience/private-gathering"],
    ["Birthday / Anniversary", "/private-experience/birthday-anniversary"],
    ["Wedding / Reception", "/private-experience/wedding-reception"],
  ];

  for (const [eventType, path] of options) {
    assert.equal(getPrivateExperienceOption(eventType)?.path, path);
    assert.equal(getPrivateExperienceOption(path)?.eventType, eventType);
  }
});

test("keeps module routes on the existing static mappings or generic module page", () => {
  const cases = [
    ["Catering Service", "", "/module/detail/catering-service"],
    ["Private Event Enquiry", "", "/module/detail/private-event-enquiry"],
    ["Birthday Packages", "/birthday-celebrations", "/birthday-celebrations"],
    ["Corporate", "/corporate-bookings", "/corporate-bookings"],
    ["Corporate Bookings", "/corporate-bookings", "/corporate-bookings"],
    ["Free Wi-Fi", "/free-wifi", "/free-wifi"],
    ["Free Wifi", "/free-wifi", "/free-wifi"],
    ["Corporate Reception", "/corporate-bookings", "/corporate-bookings"],
    ["Corp Bookings", "", "/module/detail/corp-bookings"],
    ["Wedding Reception", "", "/module/detail/wedding-reception"],
    ["Desire Privilege Membership", "/privilege-membership", "/privilege-membership"],
    ["Board Game", "/board-games", "/board-games"],
  ];

  for (const [moduleName, staticPath, path] of cases) {
    assert.equal(getStaticModulePath(moduleName), staticPath);
    assert.equal(
      new URL(buildModulePageHref({ moduleName, uidModuleId: "module-1" }, ""), "https://site.test").pathname,
      path,
    );
  }
});

test("routes recognized module name variants to their existing pages", () => {
  const moduleNamesAndPaths = [
    ["Corporate Event", "/corporate-bookings"],
    ["Corporate Events", "/corporate-bookings"],
    ["Corporate Packages", "/corporate-bookings"],
    ["PlayStation Gaming", "/playstation"],
    ["Board Game Activities", "/board-games"],
    ["Board Game", "/board-games"],
    ["Make Your Moment", "/make-it-your-moment"],
    ["Custom Moments", "/make-it-your-moment"],
    ["Free Wi-Fi Access", "/free-wifi"],
    ["Birthday Experiences", "/birthday-celebrations"],
    ["Exclusive Offer Packages", "/exclusive-offers"],
    ["Desire Privilege Membership", "/privilege-membership"],
    ["Rewards Program", "/loyalty-program"],
    ["Sunday Brunch Experience", "/sunday-brunch"],
  ];

  for (const [moduleName, path] of moduleNamesAndPaths) {
    const module = { moduleName, uidModuleId: `${moduleName}-id` };
    assert.equal(getStaticModulePathForModule(module), path);
    assert.equal(
      new URL(buildModulePageHref(module), "https://site.test").pathname,
      path,
    );
  }
  assert.equal(getStaticModulePathForModule({ moduleName: "Mystery Activity" }), "");
});

test("keeps birthday package routing when the backend module label changes", () => {
  const backendModules = [
    { moduleName: "Birthday Experiences", moduleType: "Package", uidModuleId: "birthday-id", status: "ACTIVE" },
    { moduleName: "Celebration Packages", moduleType: "Package", uidModuleId: "celebration-id", status: "ACTIVE" },
    { moduleName: "Corporate Packages", moduleType: "Package", uidModuleId: "corporate-id", status: "ACTIVE" },
    { moduleName: "Birthday Packages", moduleType: "Package", uidModuleId: "inactive-id", status: "INACTIVE" },
  ];

  assert.equal(getStaticModulePathForModule(backendModules[0]), "/birthday-celebrations");
  assert.equal(getStaticModulePathForModule(backendModules[1]), "/birthday-celebrations");
  assert.equal(getBirthdayPackageModuleId([{ modules: backendModules }]), "birthday-id");
  assert.equal(
    new URL(buildModulePageHref(backendModules[1]), "https://site.test").pathname,
    "/birthday-celebrations",
  );
});

test("resolves active corporate module IDs across backend label variants", () => {
  const modules = [
    { moduleName: "Corporate Events", moduleType: "Package", uidModuleId: "inactive", status: "INACTIVE" },
    { moduleName: "Corporate Event Enquiry", moduleType: "Detail", uidModuleId: "corporate-event-id", status: "ACTIVE" },
    { moduleName: "Birthday Packages", moduleType: "Package", uidModuleId: "birthday-id", status: "ACTIVE" },
  ];

  assert.equal(getCorporateBookingModuleId([{ modules }]), "corporate-event-id");
  assert.equal(getCorporateBookingModuleId([{ modules: [{ moduleName: "Something Else", status: "ACTIVE" }] }]), "");
});

test("resolves active card module IDs using recognized name variants", () => {
  const modules = [
    { moduleName: "PlayStation Gaming", uidModuleId: "ps-id", status: "ACTIVE" },
    { moduleName: "Board Game Activities", uidModuleId: "board-id", status: "ACTIVE" },
    { moduleName: "Custom Moments", uidModuleId: "moments-id", status: "ACTIVE" },
  ];

  assert.equal(getModuleIdByStaticPath([{ modules }], "/playstation"), "ps-id");
  assert.equal(getModuleIdByStaticPath([{ modules }], "/board-games"), "board-id");
  assert.equal(getModuleIdByStaticPath([{ modules }], "/make-it-your-moment"), "moments-id");
});

test("recognizes Menu module name variants for app routing", () => {
  assert.equal(isMenuModuleName("Menu"), true);
  assert.equal(isMenuModuleName("Menus"), true);
  assert.equal(isMenuModuleName("Menu Specials"), true);
});

test("recognizes alternate labels for special navigation flows", () => {
  assert.equal(isLiveSportsModuleName("Live Sport"), true);
  assert.equal(isLiveSportsModuleName("Live Sports Schedule"), true);
  assert.equal(isEventsModuleName("Upcoming Events"), true);
  assert.equal(isEventsModuleName("Corporate Events"), false);
  assert.equal(isReservationModuleName("Table Reservations"), true);
  assert.equal(isReservationModuleName("Book a Table"), true);
  assert.equal(isCateringModuleName("Catering Services"), true);
});

test("identifies loyalty and rewards modules for customer-facing suppression", () => {
  assert.equal(isLoyaltyRewardsModuleName("Loyalty & Rewards"), true);
  assert.equal(isLoyaltyRewardsModuleName("Rewards Program"), true);
  assert.equal(isLoyaltyRewardsModuleName("Desire Privilege Membership"), false);
});

test("routes private experience modules to checkout and preserves tenant context", () => {
  const href = buildPrivateExperienceCheckoutHref(
    {
      moduleName: "Private Experience",
      moduleType: "Detail",
      uidModuleId: "private-module-id",
    },
    "?companyId=company-1&branchId=branch-1&tableSessionId=session-1&bookingType=Old&auth=login",
    "https://app.example.test/",
    { eventType: "Wedding / Reception" },
  );
  const parsed = new URL(href);

  assert.equal(parsed.origin, "https://app.example.test");
  assert.equal(parsed.pathname, "/checkout");
  assert.equal(parsed.searchParams.get("companyId"), "company-1");
  assert.equal(parsed.searchParams.get("branchId"), "branch-1");
  assert.equal(parsed.searchParams.get("tableSessionId"), "session-1");
  assert.equal(parsed.searchParams.get("auth"), null);
  assert.equal(parsed.searchParams.get("reservationCategory"), "PRIVATE_EXPERIENCE");
  assert.equal(parsed.searchParams.get("bookingType"), "Wedding / Reception");
  assert.equal(parsed.searchParams.get("eventType"), "Wedding / Reception");
  assert.equal(parsed.searchParams.get("moduleId"), "private-module-id");
});
