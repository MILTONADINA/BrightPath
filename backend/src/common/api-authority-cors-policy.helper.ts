import { loadBffConfig } from '../auth/bff-config.helper';

/**
 * Feature 51 FR-009: credentialed CORS is bound to the exact BFF origin.
 *
 * When the BFF web session is enabled the only origin that may receive
 * `Access-Control-Allow-Credentials` is `BFF_PORTAL_ORIGIN`, the same exact
 * https origin the BFF HTTP policy binds the cookie and CSRF value to. Every
 * other configured origin (FRONTEND_URL, MARKETING_URL, preview and loopback
 * lists) may still read non-credentialed responses, but is never told that
 * credentials are allowed. Origins are never inferred from Host or forwarded
 * headers, and an unconfigured origin receives no Access-Control-* header.
 */

export interface ApiAuthorityCorsDecision {
  /** Value to echo into Access-Control-Allow-Origin (the raw request origin). */
  allowOrigin: string;
  /** True only for the exact BFF origin while the BFF is enabled. */
  credentials: boolean;
}

export interface ApiAuthorityCorsInput {
  /** Exact origins that may read non-credentialed (or legacy credentialed) responses. */
  staticOrigins: readonly string[];
  /** Scoped preview-deployment matcher, applied to the normalised origin. */
  previewPattern?: RegExp;
  /** Loopback dev servers; callers pass false in every deployed runtime. */
  allowLoopback: boolean;
  /** BFF credentialed origin state, from apiAuthorityBffCorsBinding. */
  bff: ApiAuthorityBffCorsBinding;
}

export interface ApiAuthorityBffCorsBinding {
  /** True when BFF_WEB_SESSION_ENABLED=true (or the value was malformed). */
  enabled: boolean;
  /** Exact https origin, or null when disabled or misconfigured (fail closed). */
  origin: string | null;
}

type Env = Record<string, string | undefined>;

const LOOPBACK = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

const normalise = (origin: string): string => origin.replace(/\/+$/, '');

/** Exact https origin or null: no path, query, credentials or wildcard. */
function exactHttpsOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const ok =
      url.protocol === 'https:' &&
      url.origin === raw &&
      !url.username &&
      !url.password &&
      !url.hostname.includes('*');
    return ok ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Reads the BFF origin config the intake policy uses. A malformed enable flag
 * counts as enabled with no origin, so credentialed CORS is closed rather than
 * silently falling back to the legacy env lists.
 */
export function apiAuthorityBffCorsBinding(
  env: Env,
): ApiAuthorityBffCorsBinding {
  try {
    if (!loadBffConfig(env).enabled) return { enabled: false, origin: null };
  } catch {
    return { enabled: true, origin: null };
  }
  return { enabled: true, origin: exactHttpsOrigin(env.BFF_PORTAL_ORIGIN) };
}

export class ApiAuthorityCorsPolicy {
  private readonly statics: ReadonlySet<string>;

  constructor(private readonly input: ApiAuthorityCorsInput) {
    this.statics = new Set(input.staticOrigins.map(normalise));
  }

  /** Null means: send no Access-Control-* header at all. */
  decide(origin: string | undefined): ApiAuthorityCorsDecision | null {
    if (!origin) return null;
    const { bff } = this.input;
    if (bff.enabled) {
      if (bff.origin !== null && origin === bff.origin) {
        return { allowOrigin: origin, credentials: true };
      }
      return this.readable(origin)
        ? { allowOrigin: origin, credentials: false }
        : null;
    }
    return this.readable(origin)
      ? { allowOrigin: origin, credentials: true }
      : null;
  }

  /** For entries that always answer credentialed CORS (the container server). */
  decideCredentialed(
    origin: string | undefined,
  ): ApiAuthorityCorsDecision | null {
    const decision = this.decide(origin);
    return decision?.credentials ? decision : null;
  }

  private readable(origin: string): boolean {
    const normalised = normalise(origin);
    if (this.statics.has(normalised)) return true;
    if (this.input.previewPattern?.test(normalised)) return true;
    return this.input.allowLoopback && LOOPBACK.test(normalised);
  }
}
