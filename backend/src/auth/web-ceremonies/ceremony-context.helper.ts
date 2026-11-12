import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { BffHttpPolicy } from '../bff-http-policy.helper';
import { hasValidatedBffPrincipal } from '../bff-request-intake.guard';
import type { BffSessionCrypto } from '../bff-session-crypto.helper';
import type { BffSessionStore } from '../bff-session.store';
import type { LivePrincipal } from './ceremony-session.helper';

/**
 * The exact current session and principal of a session-bound ceremony
 * (MFA enrol/verify/replace, elevation). Derived only from the cookie the
 * BFF intake admitted on THIS request and the live principal it resolved
 * (FR-006: authority is re-resolved on every request, so narrowing between
 * login and the first ceremony request grants nothing). Never from the body.
 */
export interface CeremonyContext {
  readonly userId: string;
  readonly tenantId: string | null;
  readonly role: string;
  readonly sessionId: string;
  readonly generation: number;
  /** Keyed HMAC digest of the browser handle; the plaintext is not kept. */
  readonly handleDigest: string;
}

export interface CeremonyContextDeps {
  readonly policy: Pick<BffHttpPolicy, 'sessionHandle'>;
  readonly store: Pick<BffSessionStore, 'load'>;
  readonly crypto: Pick<BffSessionCrypto, 'digestHandle'>;
}

const denied = () => new UnauthorizedException('Authentication failed');

export async function resolveCeremonyContext(
  deps: CeremonyContextDeps,
  request: Request,
): Promise<CeremonyContext> {
  const handle = deps.policy.sessionHandle(request);
  // A Bearer-authenticated or anonymous request has no BFF ceremony context
  // (credential channel BFF_SESSION only; FR-004 / ADR-007-A7).
  if (handle === null || !hasValidatedBffPrincipal(request)) throw denied();
  const principal = request.user as unknown as LivePrincipal;
  const material = await deps.store.load(handle);
  if (
    material.binding.userId !== principal.userId ||
    material.binding.tenantId !== (principal.tenant_id ?? null)
  )
    throw denied();
  let handleDigest: string;
  try {
    handleDigest = deps.crypto.digestHandle(handle);
  } catch {
    throw denied();
  }
  return {
    userId: principal.userId,
    tenantId: principal.tenant_id ?? null,
    role: principal.role,
    sessionId: material.binding.sessionId,
    generation: material.binding.generation,
    handleDigest,
  };
}
