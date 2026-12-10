import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPrivateExperienceCheckoutHref,
  buildModulePageHref,
  getPrivateExperienceOption,
  getStaticModulePath,
  isMenuModuleName,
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
    ["Corporate Reception", "", "/module/detail/corporate-reception"],
    ["Corp Bookings", "", "/module/detail/corp-bookings"],
    ["Corporate Event", "", "/module/detail/corporate-event"],
    ["Wedding Reception", "", "/module/detail/wedding-reception"],
    ["Desire Privilege Membership", "", "/module/detail/desire-privilege-membership"],
    ["Board Game", "", "/module/detail/board-game"],
  ];

  for (const [moduleName, staticPath, path] of cases) {
    assert.equal(getStaticModulePath(moduleName), staticPath);
    assert.equal(
      new URL(buildModulePageHref({ moduleName, uidModuleId: "module-1" }, ""), "https://site.test").pathname,
      path,
    );
  }
});

test("recognizes Menu module name variants for app routing", () => {
  assert.equal(isMenuModuleName("Menu"), true);
  assert.equal(isMenuModuleName("Menus"), true);
  assert.equal(isMenuModuleName("Menu Specials"), false);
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
