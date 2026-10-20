import { UnauthorizedException } from '@nestjs/common';

/**
 * Fail closed when an authenticated route carries no actor: a missing `sub`
 * must never be coerced to '' and recorded as the acting user.
 */
export function requireActorId(actorId: string | null | undefined): string {
  if (!actorId) {
    throw new UnauthorizedException('Authenticated actor required');
  }
  return actorId;
}
