/**
 * Feature 55 US-55.5: admits the operator-evidence routes only to a platform
 * operator the signed roster names whose stored grant is live; a write also
 * needs a fresh second factor. Runs before the idempotency replay, so a stored
 * answer passes it too.
 */
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { OPERATOR_EVIDENCE_CAPABILITY } from './operator-evidence.service';

@Injectable()
export class OperatorEvidenceGuard implements CanActivate {
  constructor(private readonly access: CohortProfilesAccessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      method: string;
      user?: { sub?: string | null };
    }>();
    try {
      const actorId = requestGrantPrincipalId(request);
      if (request.method === 'POST')
        await this.access.requireOperatorWrite(
          actorId,
          OPERATOR_EVIDENCE_CAPABILITY,
          request,
        );
      else
        await this.access.requirePlatform(
          actorId,
          OPERATOR_EVIDENCE_CAPABILITY,
        );
      return true;
    } catch (error) {
      if (typeof error === 'object' && error !== null)
        Object.assign(error, { provenNoEffect: true });
      throw error;
    }
  }
}
