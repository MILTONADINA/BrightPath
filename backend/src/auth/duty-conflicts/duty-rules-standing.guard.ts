import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';
import { REAUTH_FRESHNESS_WINDOW_MS } from '../session-reauth-proof.helper';
import { secondFactorProven } from '../role-grants/session-second-factor';
import { deriveCredentialChannel } from '../web-credentials/credential-channel';
import { isUUID } from 'class-validator';
import { type AuthenticatedRequest } from '../authenticated-request.interface';
import { dutyRuleActorOf, dutyRuleSchoolOf } from './duty-rules-http.helper';
import { denied } from './duty-rules.rules.helper';
import { DutyRulesService } from './duty-rules.service';

/**
 * INV-SEC-276: a person with no standing is refused for that, before the
 * step-up guard can ask them to re-authenticate. The service decides again.
 */
@Injectable()
export class SchoolDutyRuleStandingGuard implements CanActivate {
  constructor(private readonly rules: DutyRulesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest & { body?: unknown }>();
    // Guards run before validation, so the school id is checked here.
    const school = (request.body as { organization_id?: unknown } | undefined)
      ?.organization_id;
    if (!isUUID(school)) denied('NOT_NAMED');
    const deciding = context.getHandler().name !== 'draft';
    await this.rules.assertStanding(
      dutyRuleActorOf(request),
      dutyRuleSchoolOf(request, school as string),
      deciding ? 'decide' : 'draft',
    );
    // Before replay, require the session's live provider elevation as well
    // as the password freshness checked by RecentReauthGuard.
    if (deciding && deriveCredentialChannel(request) === 'BEARER') {
      if (!secondFactorProven(request)) denied('STEP_UP_REQUIRED');
      const snapshot = requireRequestSnapshot(request);
      const verified = snapshot.mfa.factor?.verifiedAtMs;
      const age = Date.now() - (verified ?? NaN);
      if (
        !snapshot.sessionId ||
        snapshot.sessionId !== request.user?.sessionId ||
        !(age >= 0 && age < REAUTH_FRESHNESS_WINDOW_MS)
      ) {
        denied('STEP_UP_REQUIRED');
      }
    }
    return true;
  }
}
