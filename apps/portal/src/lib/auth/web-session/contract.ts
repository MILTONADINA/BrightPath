/**
 * Browser view of the backend's allowlisted web-session projection
 * (BffWebSessionResponseDto). Parsing copies ONLY these fields, so even a
 * future backend defect that added a credential-shaped field could not place
 * it in portal state. The CSRF value is session-bound and lives in memory.
 */
export interface WebSessionPrincipal {
  userId: string;
  email: string | null;
  tenantId: string | null;
  scope: 'identity' | 'tenant';
  mustChangePassword: boolean;
  /** Provider-confirmed email instant read by the backend; null while unconfirmed. */
  emailConfirmedAt: string | null;
}

export interface WebSession {
  principal: WebSessionPrincipal;
  csrfToken: string;
  accessExpiresAt: string;
  idleExpiresAt: string;
  expiresAt: string;
}

const CSRF_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The backend's global envelope is `{ success, data, meta }`. */
export function unwrapEnvelope(body: unknown): unknown {
  return isRecord(body) && 'success' in body && 'data' in body
    ? body.data
    : body;
}

function instant(value: unknown): string | null {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    ? value
    : null;
}

export function parseCsrfToken(body: unknown): string | null {
  const data = unwrapEnvelope(body);
  return isRecord(data) &&
    typeof data.csrfToken === 'string' &&
    CSRF_TOKEN.test(data.csrfToken)
    ? data.csrfToken
    : null;
}

function parsePrincipal(value: unknown): WebSessionPrincipal | null {
  if (!isRecord(value)) return null;
  const { userId, email, tenantId, scope, mustChangePassword, emailConfirmedAt } = value;
  if (
    typeof userId !== 'string' ||
    !UUID.test(userId) ||
    (email !== null && typeof email !== 'string') ||
    (tenantId !== null && (typeof tenantId !== 'string' || !UUID.test(tenantId))) ||
    (scope !== 'identity' && scope !== 'tenant') ||
    (scope === 'tenant') !== (tenantId !== null) ||
    typeof mustChangePassword !== 'boolean' ||
    // Required: a projection without it must not read as "unconfirmed".
    (emailConfirmedAt !== null && instant(emailConfirmedAt) === null)
  )
    return null;
  return {
    userId,
    email,
    tenantId,
    scope,
    mustChangePassword,
    emailConfirmedAt: emailConfirmedAt as string | null,
  };
}

export function parseWebSession(body: unknown): WebSession | null {
  const data = unwrapEnvelope(body);
  if (!isRecord(data)) return null;
  const principal = parsePrincipal(data.principal);
  const csrfToken = parseCsrfToken(data);
  const accessExpiresAt = instant(data.accessExpiresAt);
  const idleExpiresAt = instant(data.idleExpiresAt);
  const expiresAt = instant(data.expiresAt);
  if (!principal || !csrfToken || !accessExpiresAt || !idleExpiresAt || !expiresAt)
    return null;
  return { principal, csrfToken, accessExpiresAt, idleExpiresAt, expiresAt };
}
