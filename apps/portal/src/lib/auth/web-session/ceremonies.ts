import { WEB_SESSION_API_BASE } from './mode';
import { parseWebSession, unwrapEnvelope, type WebSession } from './contract';

/**
 * INV-SEC-030 / ADR-005 AUTH-WEB-AC-006: the portal's view of the identity
 * ceremonies that complete a credential or an account without a browser
 * provider session. Account setup, password recovery, invitation acceptance,
 * forced and voluntary password change and step-up re-authentication are each
 * ONE same-origin request to a NestJS transition; nothing here ever receives a
 * provider token. Link ceremonies are session-less (`credentials: 'omit'`: a
 * cookie is never authority for them) and carry their single-use token in the
 * JSON body, never in a URL. Cookie ceremonies carry the session-bound CSRF
 * value. Outcomes are a closed set the screens map to fixed, user-safe copy.
 */
export type CeremonyFailureKind =
  /** The link is unknown, spent, expired, superseded or for another purpose: never told apart. */
  | 'link-invalid'
  /** The provider refused the chosen password; nothing changed and the link still works. */
  | 'password-rejected'
  /** The local password policy refused it before any link was used. */
  | 'password-policy'
  /** The provider's answer was lost: the password may or may not have changed. */
  | 'indeterminate'
  | 'current-password-invalid'
  /** The account's password-attempt budget is spent. */
  | 'locked'
  | 'account-exists'
  | 'invitation-unavailable'
  | 'invalid-input'
  /** No usable session (an uncoded 401). */
  | 'unauthenticated'
  /** The request policy refused it (Origin, Fetch Metadata, stale CSRF). */
  | 'refused'
  | 'throttled'
  /** This ceremony is deliberately not offered to a web session. */
  | 'unsupported'
  | 'unavailable';

export interface CeremonyFailure {
  kind: CeremonyFailureKind;
  /** Server copy written for people (invitation-unavailable only). */
  message?: string;
  /** Policy rules the server listed for a refused password. */
  hints?: readonly string[];
}

export type CeremonyResult<T> =
  | { ok: true; value: T }
  | { ok: false; failure: CeremonyFailure };

export interface InvitationPreview {
  username: string;
  displayName: string;
  email: string | null;
  role: string;
  expiresAt: string;
}

export interface ReauthProof {
  reauthenticatedAt: string;
  validForSeconds: number;
}

/** `session` is null when the password changed but the portal must sign in again. */
export interface PasswordChange {
  session: WebSession | null;
}

type FetchLike = (input: string, init: RequestInit) => Promise<Response>;
type Json = Record<string, unknown>;

const BASE = `${WEB_SESSION_API_BASE}/auth/web-session`;

/** The routes under `/auth/web-session/` (proved against the published OpenAPI document). */
export const CEREMONY_ROUTES = Object.freeze({
  requestRecovery: 'recovery/request',
  completeRecovery: 'recovery/complete',
  completeSetup: 'setup/complete',
  previewInvitation: 'invitation/preview',
  acceptInvitation: 'invitation/accept',
  reauth: 'reauth',
  changePassword: 'password/change',
});

/** The backend's stable error codes and the outcome each one means (proved against the backend source). */
export const CEREMONY_ERROR_CODES: Readonly<Record<string, CeremonyFailureKind>> = Object.freeze({
  CEREMONY_LINK_INVALID: 'link-invalid',
  CEREMONY_UNAVAILABLE: 'unavailable',
  PASSWORD_UPDATE_REJECTED: 'password-rejected',
  PASSWORD_UPDATE_INDETERMINATE: 'indeterminate',
  CURRENT_PASSWORD_INVALID: 'current-password-invalid',
  PASSWORD_VERIFICATION_LOCKED: 'locked',
  ACCOUNT_EXISTS: 'account-exists',
  INVITATION_UNAVAILABLE: 'invitation-unavailable',
  WEB_SESSION_CEREMONY_UNAVAILABLE: 'unsupported',
});

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function failureOf(response: Response | null): Promise<CeremonyFailure> {
  if (!response) return { kind: 'unavailable' };
  const body = await readJson(response);
  const error = isRecord(body) && isRecord(body.error) ? body.error : null;
  const code = typeof error?.code === 'string' ? error.code : null;
  const known = code ? CEREMONY_ERROR_CODES[code] : undefined;
  if (known === 'invitation-unavailable')
    return typeof error?.message === 'string' && error.message
      ? { kind: known, message: error.message.slice(0, 300) }
      : { kind: known };
  if (known) return { kind: known };
  if (response.status === 400) {
    const fields = isRecord(error?.errors) ? error.errors.fields : null;
    const hints = Array.isArray(fields)
      ? fields
          .filter((rule): rule is string => typeof rule === 'string')
          .slice(0, 10)
          .map((rule) => rule.slice(0, 200))
      : [];
    return hints.length > 0
      ? { kind: 'password-policy', hints }
      : { kind: 'invalid-input' };
  }
  if (response.status === 401) return { kind: 'unauthenticated' };
  if (response.status === 403) return { kind: 'refused' };
  if (response.status === 429) return { kind: 'throttled' };
  // 503 (ceremonies disabled), other 5xx and malformed bodies alike.
  return { kind: 'unavailable' };
}

function text(value: unknown, max: number): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= max
    ? value
    : null;
}

/** Copies ONLY the allowlisted preview fields; anything else the server adds is dropped. */
export function parseInvitationPreview(body: unknown): InvitationPreview | null {
  const data = unwrapEnvelope(body);
  if (!isRecord(data)) return null;
  const username = text(data.username, 255);
  const displayName = text(data.display_name, 255);
  const role = text(data.role, 100);
  const expiresAt = text(data.expires_at, 40);
  const email = data.email === null ? null : text(data.email, 320);
  if (
    !username ||
    !displayName ||
    !role ||
    !expiresAt ||
    Number.isNaN(Date.parse(expiresAt)) ||
    (data.email !== null && email === null)
  )
    return null;
  return { username, displayName, email, role, expiresAt };
}

function parseReauthProof(body: unknown): ReauthProof | null {
  const data = unwrapEnvelope(body);
  if (!isRecord(data)) return null;
  const at = text(data.reauthenticatedAt, 40);
  const seconds = data.validForSeconds;
  return at &&
    !Number.isNaN(Date.parse(at)) &&
    typeof seconds === 'number' &&
    Number.isFinite(seconds) &&
    seconds > 0
    ? { reauthenticatedAt: at, validForSeconds: seconds }
    : null;
}

function parsePasswordChange(body: unknown): PasswordChange | null {
  const data = unwrapEnvelope(body);
  if (!isRecord(data) || data.passwordChanged !== true) return null;
  // A replacement session that does not parse is never adopted: the portal
  // signs in again instead of trusting an unexpected shape.
  return {
    session: data.session === null ? null : parseWebSession(data.session),
  };
}

const JSON_HEADERS = { 'Content-Type': 'application/json' } as const;

/**
 * The ceremony transport. Every request is same-origin, uncached and refuses
 * redirects; failures resolve to a typed outcome and never throw.
 */
export function createCeremonyApi(
  fetcher: FetchLike = (input, init) => fetch(input, init),
) {
  async function send(
    path: string,
    credentials: 'omit' | 'same-origin',
    payload: unknown,
    csrfToken: string | null,
  ): Promise<Response | null> {
    try {
      return await fetcher(`${BASE}/${path}`, {
        method: 'POST',
        credentials,
        cache: 'no-store',
        redirect: 'error',
        headers: {
          Accept: 'application/json',
          ...JSON_HEADERS,
          ...(csrfToken ? { 'X-BP-CSRF': csrfToken } : {}),
        },
        body: JSON.stringify(payload),
      });
    } catch {
      return null;
    }
  }

  /** A link ceremony: no cookie, no CSRF value, success carries nothing. */
  async function link<T>(
    path: string,
    payload: unknown,
    parse: (body: unknown) => T | null,
  ): Promise<CeremonyResult<T>> {
    const response = await send(path, 'omit', payload, null);
    if (!response?.ok) return { ok: false, failure: await failureOf(response) };
    const value = parse(response.status === 204 ? null : await readJson(response));
    return value === null
      ? { ok: false, failure: { kind: 'unavailable' } }
      : { ok: true, value };
  }

  async function session<T>(
    path: string,
    csrfToken: string,
    payload: unknown,
    parse: (body: unknown) => T | null,
  ): Promise<CeremonyResult<T>> {
    const response = await send(path, 'same-origin', payload, csrfToken);
    if (!response?.ok) return { ok: false, failure: await failureOf(response) };
    const value = parse(await readJson(response));
    return value === null
      ? { ok: false, failure: { kind: 'unavailable' } }
      : { ok: true, value };
  }

  const done = (): true => true;
  return {
    requestRecovery: (email: string) =>
      link(CEREMONY_ROUTES.requestRecovery, { email }, done),
    completeRecovery: (token: string, password: string) =>
      link(CEREMONY_ROUTES.completeRecovery, { token, password }, done),
    completeSetup: (token: string, password: string) =>
      link(CEREMONY_ROUTES.completeSetup, { token, password }, done),
    previewInvitation: (token: string) =>
      link(CEREMONY_ROUTES.previewInvitation, { token }, parseInvitationPreview),
    acceptInvitation: (token: string, password: string) =>
      link(CEREMONY_ROUTES.acceptInvitation, { token, password }, done),
    reauth: (csrfToken: string, password: string) =>
      session(CEREMONY_ROUTES.reauth, csrfToken, { password }, parseReauthProof),
    changePassword: (
      csrfToken: string,
      currentPassword: string,
      newPassword: string,
    ) =>
      session(
        CEREMONY_ROUTES.changePassword,
        csrfToken,
        { currentPassword, newPassword },
        parsePasswordChange,
      ),
  };
}

export type CeremonyApi = ReturnType<typeof createCeremonyApi>;
