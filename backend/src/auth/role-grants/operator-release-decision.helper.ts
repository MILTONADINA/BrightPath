import { ForbiddenException } from '@nestjs/common';
import type { AuthorityDecision } from './authority-source.resolver';

/** Only deployment readiness is safe to disclose, never roster membership. */
export function operatorReleaseDecision(decision: AuthorityDecision): boolean {
  if (!decision.granted && decision.reason === 'OPERATOR_ROSTER_UNVERIFIED') {
    throw new ForbiddenException({
      code: decision.reason,
      message: 'No verified operator roster is installed.',
    });
  }
  return decision.granted;
}
