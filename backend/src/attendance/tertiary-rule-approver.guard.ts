import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import {
  RULE_APPROVER_FAMILY,
  secondFactorRequired,
  type RuleActor,
} from './tertiary-rule-authority.helper';

interface RuleRequest {
  method: string;
  user?: { sub?: string | null; tenant_id?: string | null };
  body?: { organization_id?: unknown };
  query?: { organization_id?: unknown };
  tertiaryRuleActor?: RuleActor;
}

/**
 * Admits a person the acting school named as an attendance rule approver. The
 * school a request names must be the acting school, so a person named at two
 * schools only ever reaches the one they act in. Writes also need the second
 * factor. It runs before validation, and again before a stored answer is given.
 */
@Injectable()
export class TertiaryRuleApproverGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RuleRequest>();
    const userId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const write = request.method !== 'GET';
    const school = write
      ? request.body?.organization_id
      : request.query?.organization_id;
    const snapshot = readSnapshot(request);
    if (
      typeof school !== 'string' ||
      !isUUID(school) ||
      !isRequestSnapshot(snapshot) ||
      snapshot.subjectId !== userId ||
      snapshot.leafSchoolId !== school
    )
      throw new ForbiddenException('One acting school is required');
    await new NamedApproverService(this.prisma, request).requireNamedApprover(
      school,
      RULE_APPROVER_FAMILY,
      userId,
    );
    if (write && snapshot.mfa.sessionProven !== true) secondFactorRequired();
    request.tertiaryRuleActor = {
      tenantId,
      userId,
      organizationId: school,
      sessionId: snapshot.sessionId ?? null,
      request,
    };
    return true;
  }
}
