import assert from "node:assert/strict";
import test from "node:test";
import { getDefaultMenuAppUrl } from "./domainUrls.js";

test("pairs hyphenated UAT Digital Lounge hosts with the hyphenated app host", () => {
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
  assert.equal(getDefaultMenuAppUrl("localhost"), "https://app.thedesirelounge.com");
});

test("uses the configured UAT tenant app host for local previews", () => {
  assert.equal(
    getDefaultMenuAppUrl("localhost", "dl-thedesirelounge.cylsysuat.com"),
    "https://app-thedesirelounge.cylsysuat.com",
  );
});
