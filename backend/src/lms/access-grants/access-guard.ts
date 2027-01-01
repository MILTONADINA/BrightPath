import {
  Injectable,
  Logger,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { isRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { decideMfaPolicy } from '../../auth/mfa-policy.guard';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { isImpersonatedRequest } from '../../common/request-identity';
import { refuse, type AccessActor } from './access-governance';

export interface AccessRequest extends Request {
  accessActor: AccessActor;
  accessApprovers: NamedApproverService;
}

/** Runs before response replay; body and headers never select a school. */
@Injectable()
export class LmsAccessGuard implements CanActivate {
  constructor(private readonly approvers: NamedApproverService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AccessRequest>();
    const snapshot = readSnapshot(req);
    const family = req.params.family;
    if (
      isImpersonatedRequest(req) ||
      !snapshot?.leafSchoolId ||
      !snapshot.tenantId ||
      snapshot.revoked ||
      !snapshot.userActive ||
      !snapshot.tenantActive ||
      !snapshot.subscriptionActive ||
      snapshot.subjectId !== req.user?.sub ||
      snapshot.tenantId !== req.user?.tenant_id ||
      (family !== 'guardian_access' && family !== 'accommodations')
    ) {
      Logger.warn('lms_access_scope_denied', 'LmsAccess');
      refuse('NAMED_APPROVER_REQUIRED');
    }
    const actor: AccessActor = {
      tenantId: snapshot.tenantId,
      schoolId: snapshot.leafSchoolId,
      userId: snapshot.subjectId.toLowerCase(),
      family: `lms.${family}`,
      sessionId: isRequestSnapshot(snapshot) ? snapshot.sessionId : null,
      requiresProof:
        isRequestSnapshot(snapshot) &&
        decideMfaPolicy(
          { ...snapshot, mfa: { ...snapshot.mfa, sessionProven: false } },
          undefined,
          undefined,
        ) === 'deny',
    };
    if (
      !(await this.approvers.isNamedApprover(
        actor.schoolId,
        actor.family,
        actor.userId,
      ))
    ) {
      Logger.warn('lms_access_grant_denied', 'LmsAccess');
      refuse('NAMED_APPROVER_REQUIRED');
    }
    req.accessActor = actor;
    req.accessApprovers = this.approvers;
    return true;
  }
}
