import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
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
    await this.rules.assertStanding(
      dutyRuleActorOf(request),
      dutyRuleSchoolOf(request, school as string),
      context.getHandler().name === 'draft' ? 'draft' : 'decide',
    );
    return true;
  }
}
