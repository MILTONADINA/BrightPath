import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
  SetMetadata,
} from '@nestjs/common';
import { sessionSecondFactorProven } from '../university/university-authorization-context.helper';
import { Reflector } from '@nestjs/core';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type {
  InstitutionRulesCapability,
  InstitutionRulesCapabilityGrant,
  InstitutionRulesCapabilityGrantSource,
} from '../common/capabilities/institution-model-rules.capabilities';
import { INSTITUTION_RULES_CAPABILITY_GRANTS } from '../common/capabilities/institution-model-rules.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { requireLiveRuleDuty } from './institution-rule-duty.helper';
import {
  rulesContextOf,
  type InstitutionRulesRequest,
} from './institution-rules-scope.helper';
import { ACADEMIC_PROGRAMME_APPROVER_FAMILY } from './academic-programme.ports';

export const INSTITUTION_RULES_CAPABILITY_KEY = 'institution-rules:capability';

/** Declares the one capability an institution-rules route needs. */
export const RequireInstitutionRulesCapability = (
  capability: InstitutionRulesCapability,
) => {
  const required = SetMetadata(INSTITUTION_RULES_CAPABILITY_KEY, capability);
  if (
    capability !== 'university.curriculum_rule.version' &&
    capability !== 'tvet.certification_rule.version' &&
    capability !== 'tvet.certification_decision.record'
  )
    return required;
  return applyDecorators(
    required,
    ReplayedThrough(async (prisma, _tenant, stored, context) => {
      if (!context) throw new ForbiddenException();
      const scoped = context
        .switchToHttp()
        .getRequest<InstitutionRulesRequest>();
      const ctx = rulesContextOf(scoped, scoped.body?.organization_id);
      await prisma.$transaction((tx) =>
        requireLiveRuleDuty(tx, ctx, capability),
      );
      return stored;
    }),
  );
};

export const PROGRAMME_APPROVER_READ_KEY = 'institution-rules:approver-read';

/** Feature 41 FR-009f: this read also admits the named programme approver. */
export const AdmitsProgrammeApprover = () =>
  SetMetadata(PROGRAMME_APPROVER_READ_KEY, true);

/**
 * Feature 62 FR-006/007/008: authorize by an explicit capability at the
 * caller's leaf scope, never by a role list, office title or taxonomy.
 * Deny-by-default: an undeclared capability, no bound grant source, a
 * principal without tenant and subject, or no grant at any leaf all refuse.
 * On success the request carries the leaves the capability was granted at and
 * every service query predicates tenant_id plus one of those leaves.
 * Denials are logged by capability name only, never by caller or tenant id.
 */
@Injectable()
export class InstitutionRulesCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(InstitutionRulesCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(INSTITUTION_RULES_CAPABILITY_GRANTS)
    private readonly grants?: InstitutionRulesCapabilityGrantSource,
    @Optional()
    private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.get<InstitutionRulesCapability | undefined>(
      INSTITUTION_RULES_CAPABILITY_KEY,
      context.getHandler(),
    );
    const request = context
      .switchToHttp()
      .getRequest<InstitutionRulesRequest>();
    const tenantId = request.user?.tenant_id;
    const actorId = request.user?.sub;
    const organizationIds =
      required && this.grants && tenantId && actorId
        ? leavesGrantingRule(
            await this.grants.grantsFor(tenantId, actorId, {
              required,
              secondFactorVerified: sessionSecondFactorProven(request, actorId),
              impersonated: Boolean(
                request.user?.actorSub || request.user?.impersonationSessionId,
              ),
            }),
            required,
          )
        : [];
    if (required && tenantId && organizationIds.length > 0) {
      request.institutionRulesScope = { tenantId, organizationIds };
      // Bind only the requested, admitted leaf. Losing a different school
      // must not invalidate a legitimate retry here.
      const school = request.body?.organization_id;
      if (typeof school === 'string') {
        rulesContextOf(request, school);
        request.organizationScope = {
          tenantWide: false,
          organizationIds: [school],
        };
      }
      return true;
    }
    if (await this.admitNamedApprover(context, request)) return true;
    const label = required ?? 'undeclared';
    this.logger.warn(`Institution rules capability denied: ${label}`);
    throw new DomainException(
      ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED,
      'An institution-rules capability grant is required for this operation',
      { capability: label },
    );
  }

  /**
   * Only a handler that says so, only the school its query names, and only the
   * person that school named; a support session is refused by the check itself.
   */
  private async admitNamedApprover(
    context: ExecutionContext,
    request: InstitutionRulesRequest & {
      query?: { organization_id?: unknown };
    },
  ): Promise<boolean> {
    const tenantId = request.user?.tenant_id;
    const actorId = request.user?.sub;
    const organizationId = request.query?.organization_id;
    if (
      !this.reflector.get<boolean | undefined>(
        PROGRAMME_APPROVER_READ_KEY,
        context.getHandler(),
      ) ||
      !this.prisma ||
      !tenantId ||
      !actorId ||
      typeof organizationId !== 'string'
    )
      return false;
    try {
      const named = await new NamedApproverService(this.prisma, {
        user: request.user,
      }).isNamedApprover(
        organizationId,
        ACADEMIC_PROGRAMME_APPROVER_FAMILY,
        actorId,
      );
      if (named)
        request.institutionRulesScope = {
          tenantId,
          organizationIds: [organizationId],
        };
      return named;
    } catch {
      // A check that cannot answer admits nobody: the capability refusal stands.
      this.logger.warn('Programme approver check could not be read');
      return false;
    }
  }
}

/** The distinct, explicitly scoped leaves at which `required` is granted. */
export function leavesGrantingRule(
  grants: readonly InstitutionRulesCapabilityGrant[],
  required: InstitutionRulesCapability,
): string[] {
  const leaves = new Set<string>();
  for (const grant of grants) {
    if (grant.capability !== required) continue;
    if (typeof grant.organization_id !== 'string') continue;
    if (grant.organization_id.trim() === '') continue;
    leaves.add(grant.organization_id);
  }
  return [...leaves];
}
