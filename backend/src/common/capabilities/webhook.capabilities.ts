/**
 * Feature 76 (Data Ownership & Isolation, "Roles and capabilities"): configure,
 * verify, rotate, revoke and replay are separate catalogue capabilities, and
 * reading the redacted history is its own authority. Role rank never grants
 * any of them.
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no grant source is bound,
 * so every capability-gated webhook operation refuses until one exists. No
 * release profile admits BP-INT-WEBHOOK-001 (O-76-1: not in release 1), so the
 * webhook admission gate denies first anyway.
 */
export const WEBHOOK_CAPABILITIES = [
  'webhook.configure',
  'webhook.verify',
  'webhook.rotate',
  'webhook.revoke',
  'webhook.replay',
  'webhook.history.read',
] as const;

export type WebhookCapability = (typeof WEBHOOK_CAPABILITIES)[number];
