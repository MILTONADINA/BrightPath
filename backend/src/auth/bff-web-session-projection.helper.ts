import { UnauthorizedException } from '@nestjs/common';
import type { BffSessionAuthenticator } from './bff-session-authenticator';
import type { BffCredentialBinding } from './bff-session-crypto.helper';
import type { BffWebSessionResponseDto } from './dto/bff-web-session.dto';

type Principal = Awaited<ReturnType<BffSessionAuthenticator['authenticate']>>;

export interface BffWebSessionProjectionInput {
  principal: Principal;
  binding: Pick<BffCredentialBinding, 'scope' | 'tenantId'>;
  /** Provider-authoritative confirmation instant (auth.users), or null. */
  emailConfirmedAt: Date | null;
  idleExpiresAt: Date;
  absoluteExpiresAt: Date;
  csrfToken: string;
}

function isoInstant(value: Date, seconds?: number): string {
  const instant = seconds === undefined ? value.getTime() : seconds * 1000;
  if (!Number.isFinite(instant))
    throw new UnauthorizedException('BFF session lifetimes are invalid');
  return new Date(instant).toISOString();
}

/**
 * Explicit allowlist: only these fields ever leave the backend. Spreading the
 * principal is forbidden because it carries raw claims and provider metadata.
 */
export function projectWebSession(
  input: BffWebSessionProjectionInput,
): BffWebSessionResponseDto {
  const { principal, binding } = input;
  if (
    typeof principal.userId !== 'string' ||
    typeof principal.exp !== 'number' ||
    principal.tenant_id !== binding.tenantId
  )
    throw new UnauthorizedException('BFF session identity is inconsistent');
  return {
    principal: {
      userId: principal.userId,
      email: typeof principal.email === 'string' ? principal.email : null,
      tenantId: binding.tenantId,
      scope: binding.scope,
      mustChangePassword: principal.mustChangePassword === true,
      emailConfirmedAt:
        input.emailConfirmedAt === null
          ? null
          : isoInstant(input.emailConfirmedAt),
    },
    csrfToken: input.csrfToken,
    accessExpiresAt: isoInstant(input.idleExpiresAt, principal.exp),
    idleExpiresAt: isoInstant(input.idleExpiresAt),
    expiresAt: isoInstant(input.absoluteExpiresAt),
  };
}
