import test from "node:test";
import assert from "node:assert/strict";
import {
  getWebsiteConfigData,
  updateWebsiteBackground,
} from "./websiteMedia.js";

test("extracts website configuration from the API data envelope", () => {
  const config = { backgroundUrl: "/uploads/lounge.jpg" };
  assert.equal(getWebsiteConfigData({ data: config }), config);
});

test("updates only the background when fresh website configuration arrives", () => {
  const current = {
    backgroundUrl: "/uploads/old.jpg",
    siteName: "Desire Lounge",
    carouselJson: "[1,2]",
  };
  const updated = updateWebsiteBackground(current, {
    data: { backgroundUrl: "/uploads/new.jpg" },
  });

  assert.deepEqual(updated, {
    backgroundUrl: "/uploads/new.jpg",
    siteName: "Desire Lounge",
    carouselJson: "[1,2]",
  });
  assert.equal(updateWebsiteBackground(current, { backgroundUrl: current.backgroundUrl }), current);
});

test("allows the background to be explicitly cleared and rejects invalid config", () => {
  const current = { backgroundUrl: "/uploads/old.jpg" };
  assert.deepEqual(updateWebsiteBackground(current, { backgroundUrl: null }), {
    backgroundUrl: null,
  });
  assert.throws(() => getWebsiteConfigData(null), /invalid response/);
});
