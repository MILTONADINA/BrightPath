import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { SchoolCapabilityRequest } from '../auth/role-grants/school-capability.guard';
import { schoolGrantActor } from '../common/school-grant-actor.helper';
import { ruleSchool } from './retention-rule.helper';

/** Pin the granted scope before idempotency computes its principal fingerprint. */
@Injectable()
export class RetentionSchoolGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<SchoolCapabilityRequest>();
    const id = ruleSchool(
      schoolGrantActor(req),
      requireRequestSnapshot(req).leafSchoolId,
    );
    req.organizationScope = { tenantWide: false, organizationIds: [id] };
    return true;
  }
}
