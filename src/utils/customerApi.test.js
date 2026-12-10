import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCustomerOtpPayload,
  buildCustomerVerifyPayload,
  extractCustomerToken,
  getApiError,
  getCustomerRequestError,
  getCustomerSessionKey,
  getCustomerTokenExpiry,
  normalizeCustomerProfile,
} from "./customerAuth.js";

test("extracts a customer token from nested API responses", () => {
  assert.equal(
    extractCustomerToken({ success: true, data: { customerToken: "session-token" } }),
    "session-token",
  );
});

test("normalizes customer profile fields and retains registration fallbacks", () => {
  assert.deepEqual(
    normalizeCustomerProfile(
      { data: { FirstName: "Asha", LastName: "Khan", Mobile: "5551234" } },
      { countryCode: "+971", email: "asha@example.test", dob: "2000-01-01" },
    ),
    {
      customerId: "",
      firstName: "Asha",
      lastName: "Khan",
      name: "Asha Khan",
      countryCode: "+971",
      mobile: "5551234",
      email: "asha@example.test",
      dob: "2000-01-01",
      tableId: "",
    },
  );
});

test("scopes customer sessions by company", () => {
  assert.equal(getCustomerSessionKey("venue-1"), "desire_customer_session:venue-1");
});

test("reads JWT expiry timestamps and ignores opaque tokens", () => {
  const expiry = 1_900_000_000;
  const payload = Buffer.from(JSON.stringify({ exp: expiry })).toString("base64url");
  assert.equal(getCustomerTokenExpiry(`header.${payload}.signature`), expiry * 1000);
  assert.equal(getCustomerTokenExpiry("opaque-session-token"), 0);
});

test("turns backend authentication errors into clear English messages", () => {
  assert.equal(
    getApiError(
      { success: false, message: "Invalid OTP" },
      "We couldn't verify the code.",
    ),
    "That verification code is incorrect or expired. Request a new code and try again.",
  );
  assert.equal(
    getApiError(
      { status: false, message: "Mobile already exists" },
      "We couldn't send a code.",
    ),
    "This mobile number is already registered. Select Existing User to sign in.",
  );
  assert.equal(
    getCustomerRequestError({ status: 0, message: "Request failed" }, "Try again."),
    "We couldn't connect. Check your internet connection and try again.",
  );
});

test("builds the supplied customer registration and OTP verification payloads", () => {
  assert.deepEqual(
    buildCustomerOtpPayload({
      companyId: "venue-1",
      countryCode: "+971",
      mobile: "5551234",
      email: "guest@example.test",
      isRegistration: true,
      firstName: "Asha",
      dob: "2000-01-01",
      tableId: "table-1",
    }),
    {
      companyId: "venue-1",
      countryCode: "+971",
      mobile: "5551234",
      Email: "guest@example.test",
      isRegistration: true,
      firstName: "Asha",
      dob: "2000-01-01",
      tableId: "table-1",
    },
  );
  assert.deepEqual(
    buildCustomerVerifyPayload({
      companyId: "venue-1",
      countryCode: "+971",
      mobile: "5551234",
      otp: "123456",
    }),
    { companyId: "venue-1", countryCode: "+971", mobile: "5551234", otp: "123456" },
  );
});
