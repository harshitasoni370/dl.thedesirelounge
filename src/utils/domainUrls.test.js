import assert from "node:assert/strict";
import test from "node:test";
import {
  getApiEnvironment,
  getDefaultMenuAppUrl,
  getDomainUrl,
  resolveNavigationUrl,
} from "./domainUrls.js";

const websiteInfo = {
  domain: "dl.thedesirelounge.com",
  domainsJson: JSON.stringify([
    { appType: "APP", domain: "app-thedesirelounge.cylsysuat.com", url: "https://app-thedesirelounge.cylsysuat.com" },
    { appType: "APP", domain: "app.fumesandflavours.com", url: "https://app.fumesandflavours.com" },
    { appType: "APP", domain: "app.thedesirelounge.com", url: "https://app.thedesirelounge.com" },
    { appType: "WEBSITE", domain: "thedesirelounge.cylsysuat.com", url: "https://thedesirelounge.cylsysuat.com" },
    { appType: "WEBSITE", domain: "thedesirelounge.com", url: "https://thedesirelounge.com" },
  ]),
};

test("derives UAT and production from the configured API host", () => {
  assert.equal(
    getApiEnvironment("https://fumesandflavoursapi.cylsysuat.com/api"),
    "uat",
  );
  assert.equal(
    getApiEnvironment("https://restaurents-api.cylsys.com/api"),
    "production",
  );
});

test("derives the fallback app host from the configured UAT website domain", () => {
  assert.equal(
    getDefaultMenuAppUrl("dl-thedesirelounge.cylsysuat.com"),
    "https://app-thedesirelounge.cylsysuat.com",
  );
});

test("pairs dotted production Digital Lounge hosts with the dotted app host", () => {
  assert.equal(
    getDefaultMenuAppUrl("dl.thedesirelounge.com"),
    "https://app.thedesirelounge.com",
  );
});

test("uses the default menu app host for local previews", () => {
  assert.equal(getDefaultMenuAppUrl("localhost"), "");
});

test("derives the local fallback app host from the configured tenant domain", () => {
  assert.equal(
    getDefaultMenuAppUrl("localhost", "dl-thedesirelounge.cylsysuat.com"),
    "https://app-thedesirelounge.cylsysuat.com",
  );
});

test("selects the matching site's production app URL from API domains", () => {
  assert.equal(
    getDomainUrl(websiteInfo, "APP", "https://fallback.example", "production"),
    "https://app.thedesirelounge.com",
  );
});

test("selects the matching site's UAT app URL when the API is UAT", () => {
  assert.equal(
    getDomainUrl(websiteInfo, "APP", "https://fallback.example", "uat"),
    "https://app-thedesirelounge.cylsysuat.com",
  );
});

test("selects the matching site's production website URL from API domains", () => {
  assert.equal(
    getDomainUrl(websiteInfo, "WEBSITE", "https://fallback.example", "production"),
    "https://thedesirelounge.com",
  );
});

test("resolves module links to the API environment's matching domain", () => {
  assert.equal(
    resolveNavigationUrl(
      "http://app-thedesirelounge.cylsysuat.com/checkout?step=login#form",
      websiteInfo,
      "production",
    ),
    "https://app.thedesirelounge.com/checkout?step=login#form",
  );
  assert.equal(
    resolveNavigationUrl(
      "https://app.thedesirelounge.com/checkout?step=login",
      websiteInfo,
      "uat",
    ),
    "https://app-thedesirelounge.cylsysuat.com/checkout?step=login",
  );
});

test("preserves external social URLs instead of rewriting them to the website domain", () => {
  const socialUrls = [
    "https://www.instagram.com/desire_lounge_dubai?vrfl=token",
    "https://www.facebook.com/share/19ryccphqt/",
    "https://www.tiktok.com/@desirelounge",
    "https://www.google.com/maps/dir//Desire+Sheesha+Lounge",
  ];

  for (const socialUrl of socialUrls) {
    assert.equal(
      resolveNavigationUrl(socialUrl, websiteInfo, "production"),
      socialUrl,
    );
  }
});

test("selects the current website rather than another site's app domain", () => {
  assert.equal(
    getDomainUrl(
      { ...websiteInfo, domain: "dl.fumesandflavours.com" },
      "APP",
      "https://fallback.example",
      "production",
    ),
    "https://app.fumesandflavours.com",
  );
});
