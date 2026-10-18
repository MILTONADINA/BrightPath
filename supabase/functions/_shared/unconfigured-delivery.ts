export const PROVIDER_UNAVAILABLE_STATUS = 503;

/** A missing provider is nondelivery, never a successful simulation. */
export function unconfiguredDelivery(channel: string): {
  success: false;
  simulation: true;
  error: string;
} {
  return {
    success: false,
    simulation: true,
    error: `${channel} provider is not configured`,
  };
}
