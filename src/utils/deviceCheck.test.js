import test from "node:test";
import assert from "node:assert/strict";
import {
  extractDeviceCheckPayload,
  isReturningCustomerPayload,
} from "./deviceCheck.js";

test("extracts returning-customer details from the checkDevice API envelope", () => {
  const payload = extractDeviceCheckPayload({
    id: 0,
    status: true,
    message: null,
    type: "success",
    data: {
      isReturning: true,
      customerId: "customer-id",
      firstName: "Harshita",
      countryCode: "+91",
      mobile: "9131194032",
      dob: "2026-11-12 00:00:00",
    },
  });

  assert.equal(payload.isReturning, true);
  assert.equal(payload.customerId, "customer-id");
  assert.equal(payload.firstName, "Harshita");
  assert.equal(payload.countryCode, "+91");
  assert.equal(payload.mobile, "9131194032");
  assert.equal(payload.dob, "2026-11-12 00:00:00");
});

test("preserves false return flags and supports legacy casing", () => {
  assert.equal(extractDeviceCheckPayload({ data: { isReturning: false } }).isReturning, false);
  assert.equal(extractDeviceCheckPayload({ data: { IsReturn: "true" } }).isReturning, true);
  assert.equal(extractDeviceCheckPayload({ data: { isReturning: "1" } }).isReturning, true);
  assert.equal(extractDeviceCheckPayload({ data: { isReturning: "0" } }).isReturning, false);
  assert.equal(extractDeviceCheckPayload({ data: { customerId: "customer-id" } }).isReturning, null);
  assert.equal(extractDeviceCheckPayload(null), null);
});

test("recognizes returning customers from their saved identity even if the return flag is false", () => {
  const returningCustomer = extractDeviceCheckPayload({
    data: { isReturning: false, customerId: "customer-id", mobile: "9131194032" },
  });
  const newCustomer = extractDeviceCheckPayload({ data: { isReturning: false } });

  assert.equal(isReturningCustomerPayload(returningCustomer), true);
  assert.equal(isReturningCustomerPayload(newCustomer), false);
});

test("supports uppercase data envelopes and array data payloads", () => {
  assert.equal(
    extractDeviceCheckPayload({ Data: [{ IsReturn: "true", CustomerId: "customer-id" }] }).isReturning,
    true,
  );
  assert.equal(
    extractDeviceCheckPayload({ data: [{ isReturning: true, customerId: "customer-id" }] }).customerId,
    "customer-id",
  );
});
