import { ServiceUnavailableException } from '@nestjs/common';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';

export interface PasskeyRelyingPartyConfig {
  rpId: string;
  rpName: string;
  origins: string[];
}

function canonicalOrigin(value: string, production: boolean): string {
  const parsed = new URL(value);
  if (parsed.username || parsed.password || parsed.pathname !== '/') {
    throw new Error('WebAuthn origins cannot contain credentials or a path');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('WebAuthn origins cannot contain a query or fragment');
  }
  if (production && parsed.protocol !== 'https:') {
    throw new Error('Production WebAuthn origins must use HTTPS');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Unsupported WebAuthn origin protocol');
  }
  return parsed.origin;
}

function originBelongsToRp(origin: string, rpId: string): boolean {
  const hostname = new URL(origin).hostname.toLowerCase();
  const canonicalRp = rpId.toLowerCase();
  return hostname === canonicalRp || hostname.endsWith(`.${canonicalRp}`);
}

/**
 * Resolve one exact WebAuthn RP contract. Wildcards and Vercel preview origins
 * are intentionally unsupported: registering on an ephemeral host would bind
 * a credential to the wrong RP and silently create a production login dead end.
 */
export function resolvePasskeyRelyingParty(
  env: NodeJS.ProcessEnv = process.env,
): PasskeyRelyingPartyConfig {
  try {
    // `?? ''`: an absent NODE_ENV in the given env is production; it must not
    // fall through to the helper's process.env default (INV-SEC-057).
    const production = !isExplicitDevelopmentOrTest(env.NODE_ENV ?? '');
    const frontend = env.FRONTEND_URL;
    if (!frontend) throw new Error('FRONTEND_URL is required');
    const frontendOrigin = canonicalOrigin(frontend, production);
    const rpId = (env.WEBAUTHN_RP_ID || new URL(frontendOrigin).hostname)
      .trim()
      .toLowerCase();
    if (!/^(?:localhost|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)$/.test(rpId)) {
      throw new Error('WEBAUTHN_RP_ID is not a valid hostname');
    }

    const configured = (env.WEBAUTHN_ORIGIN || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const origins = new Set([
      frontendOrigin,
      ...configured.map((value) => canonicalOrigin(value, production)),
    ]);
    if (!production && rpId === 'localhost') {
      origins.add('http://localhost:8080');
      origins.add('http://localhost:5173');
    }
    if ([...origins].some((origin) => !originBelongsToRp(origin, rpId))) {
      throw new Error(
        'Every WebAuthn origin must belong to the configured RP ID',
      );
    }
    return {
      rpId,
      rpName: (env.WEBAUTHN_RP_NAME || 'BrightPath').trim() || 'BrightPath',
      origins: [...origins].sort(),
    };
  } catch {
    throw new ServiceUnavailableException(
      'Passkey authentication is not configured safely',
    );
  }
}
