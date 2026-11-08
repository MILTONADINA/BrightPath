/**
 * Product analytics call surface — HARD-DISABLED (LB-26 / OWNER-TELEMETRY-001).
 *
 * The owner decided Option A: no product analytics leave the portal. PostHog
 * is no longer imported or initialised anywhere; every export below is a
 * no-op so existing call sites keep compiling without transmitting data.
 * Re-enabling analytics requires a new owner decision, not a config key.
 */

export function trackEvent(
  _name: string,
  _properties?: Record<string, string | number | boolean | null | undefined>
): void {
  // Disabled by owner decision (LB-26 Option A).
}

export function trackPageView(_path?: string): void {
  // Disabled by owner decision (LB-26 Option A).
}

export function identify(
  _userId: string,
  _traits?: Record<string, string | number | boolean | null>
): void {
  // Disabled by owner decision (LB-26 Option A).
}

export function reset(): void {
  // Disabled by owner decision (LB-26 Option A).
}

export function setTenant(
  _tenantId: string,
  _traits?: Record<string, string | number | boolean | null>
): void {
  // Disabled by owner decision (LB-26 Option A).
}
