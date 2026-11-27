/**
 * Feature 76 webhooks view helpers: input checks (UX only; the backend DTO and
 * event allowlist are authoritative), error classification by envelope code
 * (never by HTTP status) and display formatting.
 */
import { isAxiosError } from 'axios';

export const WEBHOOK_MAX_EVENTS = 50;
export const WEBHOOK_URL_MAX = 2048;
const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;

export const SECRET_WARNING = 'Copy this secret now. We will not show it again.';
export const DESTINATION_FAILURE =
  'We could not reach this address. Check that it is a public HTTPS endpoint.';

/** FR-002: HTTPS-only, public-looking host, no embedded credentials. */
export function validateWebhookUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return 'Enter a destination URL.';
  if (trimmed.length > WEBHOOK_URL_MAX) return 'The URL is too long.';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Enter a valid URL.';
  }
  if (parsed.protocol !== 'https:') return 'Only HTTPS destinations are allowed.';
  if (!parsed.hostname.includes('.')) return 'Use a public host name.';
  if (parsed.username || parsed.password) return 'Do not put credentials in the URL.';
  return null;
}

/** Event names follow the backend catalogue key shape; approval is server-side. */
export function parseWebhookEvents(text: string): { events: string[]; error: string | null } {
  const events = Array.from(
    new Set(text.split(/[\s,]+/).map((e) => e.trim()).filter(Boolean)),
  );
  if (events.length === 0) return { events, error: 'Enter at least one event type.' };
  if (events.length > WEBHOOK_MAX_EVENTS) {
    return { events, error: `Enter at most ${WEBHOOK_MAX_EVENTS} event types.` };
  }
  const bad = events.find((e) => e.length > 100 || !EVENT_TYPE_PATTERN.test(e));
  if (bad) return { events, error: `"${bad}" is not a valid event type name.` };
  return { events, error: null };
}

/**
 * Codes meaning "not available to you here". Discriminated by envelope code
 * only (features/README cross-spec item 4).
 */
export const WEBHOOK_DENIED_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'WEBHOOK.OPERATION.NOT_ADMITTED',
  'WEBHOOK.CAPABILITY.REQUIRED',
]);

export interface WebhookErrorInfo {
  denied: boolean;
  code: string | null;
  correlationId: string | null;
  message: string;
}

const GENERIC_MESSAGES: Record<string, string> = {
  'WEBHOOK.DESTINATION.NOT_PUBLIC': DESTINATION_FAILURE,
  'WEBHOOK.VERIFICATION.FAILED': DESTINATION_FAILURE,
  'WEBHOOK.EVENT_TYPE.NOT_APPROVED': 'One or more event types are not available for subscription.',
  'WEBHOOK.SUBSCRIPTION.DISABLED': 'This webhook is disabled.',
  'WEBHOOK.SUBSCRIPTION.VERSION_CONFLICT': 'This webhook changed elsewhere. Refresh and try again.',
  'WEBHOOK.SUBSCRIPTION.NOT_FOUND': 'This webhook no longer exists.',
};

function readHeader(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') return null;
  const h = headers as { get?: (n: string) => unknown } & Record<string, unknown>;
  const value = typeof h.get === 'function' ? h.get(name) : h[name];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Map any thrown value to a generic, identifier-free description. */
export function describeWebhookError(error: unknown): WebhookErrorInfo {
  if (!isAxiosError(error)) {
    return { denied: false, code: null, correlationId: null, message: 'Something went wrong. Try again.' };
  }
  const body = error.response?.data as { error?: { code?: unknown }; requestId?: unknown } | undefined;
  const code = typeof body?.error?.code === 'string' ? body.error.code : null;
  const correlationId =
    readHeader(error.response?.headers, 'x-request-id') ??
    (typeof body?.requestId === 'string' ? body.requestId : null);
  const denied = code !== null && WEBHOOK_DENIED_CODES.has(code);
  let message: string;
  if (denied) message = 'Webhooks are not available for this school.';
  else if (code && GENERIC_MESSAGES[code]) message = GENERIC_MESSAGES[code];
  else if (error.response) message = 'The request could not be completed.';
  else message = 'We could not reach BrightPath. Check your connection.';
  return { denied, code, correlationId, message };
}

type ChipColor = 'default' | 'success' | 'warning' | 'error' | 'info';

/** Status chips always carry text; colour is never the only signal. */
export function statusChip(status: string): { label: string; color: ChipColor } {
  switch (status) {
    case 'PENDING_VERIFICATION':
      return { label: 'Pending verification', color: 'warning' };
    case 'ACTIVE':
      return { label: 'Active', color: 'success' };
    case 'DISABLED':
      return { label: 'Disabled', color: 'default' };
    case 'REVOKED':
      return { label: 'Revoked', color: 'error' };
    default:
      return { label: 'Unknown', color: 'default' };
  }
}

export function deliveryChip(status: string): { label: string; color: ChipColor } {
  switch (status) {
    case 'DELIVERED':
      return { label: 'Delivered', color: 'success' };
    case 'FAILED':
      return { label: 'Failed', color: 'error' };
    case 'PENDING':
      return { label: 'Pending', color: 'info' };
    case 'IN_FLIGHT':
      return { label: 'In flight', color: 'info' };
    case 'CANCELLED':
      return { label: 'Cancelled', color: 'default' };
    default:
      return { label: 'Unknown', color: 'default' };
  }
}

/** Whole days since the current signing key was created. */
export function keyAgeLabel(keyCreatedAt: string | null, now: Date = new Date()): string {
  if (!keyCreatedAt) return 'No key';
  const created = new Date(keyCreatedAt);
  if (Number.isNaN(created.getTime())) return 'Unknown';
  const days = Math.max(0, Math.floor((now.getTime() - created.getTime()) / 86_400_000));
  if (days === 0) return 'Today';
  return days === 1 ? '1 day' : `${days} days`;
}

export function latencyLabel(ms: number | null): string {
  return ms === null ? 'n/a' : `${ms} ms`;
}
