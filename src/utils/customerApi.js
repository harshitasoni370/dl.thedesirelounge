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
