import test from "node:test";
import assert from "node:assert/strict";
import { buildPackageCheckoutMetadata } from "./packageCheckout.js";

test("keeps selected package name, budget, description, and package details", () => {
  const metadata = buildPackageCheckoutMetadata({
    uidPackageItemId: "package-item-1",
    uidHeaderModuleId: "module-1",
    name: "Family Celebration",
    description: "Includes a decorated table and dessert.",
    price: "AED 250 per person",
    priceValue: 250,
    category: "BIRTHDAY",
    inclusions: ["Table decor", "Dessert"],
  });

  assert.equal(metadata.packageName, "Family Celebration");
  assert.equal(metadata.description, "Includes a decorated table and dessert.");
  assert.equal(metadata.price, "250");
  assert.equal(metadata.packagePrice, "250");
  assert.equal(metadata.budget, "250");
  assert.equal(metadata.eventTypeId, "module-1");
  assert.equal(metadata.extraDetails.id, "package-item-1");
  assert.equal(metadata.extraDetails.packageDescription, metadata.description);
  assert.equal(metadata.extraDetails.budget, metadata.budget);
  assert.deepEqual(metadata.extraDetails.inclusions, ["Table decor", "Dessert"]);
});

test("uses supplied budget and supports package fields with alternate names", () => {
  const metadata = buildPackageCheckoutMetadata({
    packageName: "Corporate Dinner",
    packageDescription: "Dinner for the team.",
    budget: "AED 500",
    packageId: "corporate-package-1",
  });

  assert.equal(metadata.packageName, "Corporate Dinner");
  assert.equal(metadata.description, "Dinner for the team.");
  assert.equal(metadata.budget, "AED 500");
  assert.equal(metadata.extraDetails.id, "corporate-package-1");
  assert.equal(metadata.extraDetails.description, "Dinner for the team.");
});
