import { API } from "../config/urls";
import { apiRequest } from "./apiClient";
import {
  buildCustomerOtpPayload,
  buildCustomerVerifyPayload,
  getApiError,
} from "./customerAuth.js";

export async function sendCustomerOtp(
  { companyId, countryCode, mobile, email, isRegistration, firstName, dob, tableId },
  { signal } = {},
) {
  const response = await apiRequest(API.upstream.customerSendOtp, {
    method: "POST",
    body: buildCustomerOtpPayload({
      companyId,
      countryCode,
      mobile,
      email,
      isRegistration,
      firstName,
      dob,
      tableId,
    }),
    signal,
  });
  const error = getApiError(response, "Unable to send the verification code.");
  if (error) throw new Error(error);
  return response;
}

export async function verifyCustomerOtp(
  { companyId, countryCode, mobile, otp },
  { signal } = {},
) {
  const response = await apiRequest(API.upstream.customerVerifyOtp, {
    method: "POST",
    body: buildCustomerVerifyPayload({ companyId, countryCode, mobile, otp }),
    signal,
  });
  const error = getApiError(response, "The verification code could not be verified.");
  if (error) throw new Error(error);
  return response;
}

export async function fetchCustomerProfile(token, { signal } = {}) {
  const response = await apiRequest(API.upstream.customerMe, {
    headers: { "X-Customer-Token": token },
    signal,
  });
  const error = getApiError(response, "Unable to load your customer profile.");
  if (error) throw new Error(error);
  return response;
}

export async function logoutCustomer(token, { signal } = {}) {
  const response = await apiRequest(API.upstream.customerLogout, {
    method: "POST",
    headers: { "X-Customer-Token": token },
    signal,
  });
  const error = getApiError(response, "Unable to sign out.");
  if (error) throw new Error(error);
  return response;
}

export async function fetchGuestCustomer(
  { companyId, deviceId },
  { signal } = {},
) {
  if (!companyId) throw new Error("Company details are missing.");
  if (!deviceId) throw new Error("Device details are missing.");

  const response = await apiRequest(API.upstream.customerGuest, {
    method: "POST",
    body: { companyId, deviceId },
    signal,
  });
  const error = getApiError(response, "Unable to identify the guest customer.");
  if (error) throw new Error(error);

  const queue = [response];
  const visited = new Set();
  while (queue.length) {
    const current = queue.shift();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);
    const customerId =
      current.customerId ||
      current.CustomerId ||
      current.uidCustomerId ||
      current.UidCustomerId ||
      current.guestCustomerId ||
      current.GuestCustomerId ||
      "";
    if (customerId) return String(customerId);
    for (const key of ["data", "Data", "result", "Result", "customer", "guest"]) {
      if (current[key] && typeof current[key] === "object") queue.push(current[key]);
    }
  }
  throw new Error("Guest customer ID was not returned.");
}
