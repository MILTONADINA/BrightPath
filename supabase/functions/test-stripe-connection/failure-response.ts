// INV-SEC-042: the one 200 result body for a Stripe request that was made and
// failed. It is built only around the provider call: a throw from verifyUser,
// the rate limiter or the role lookup is an authentication/authorization-stage
// failure and must not be reported as a measured Stripe result (it is a 503
// outage or a generic 500 in the handler's catch).
export const STRIPE_PROVIDER_FAILURE_BODY = {
  success: false,
  configured: true,
  message: "Stripe connection failed",
  error: "Connection test failed",
} as const;
