import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  INSTITUTION_SETUP_CAPABILITIES as CAP,
  INSTITUTION_SETUP_GRANTS,
  INSTITUTION_SETUP_OPERATION_ROW as ROW,
  type InstitutionSetupCapability,
  type InstitutionSetupGrants,
} from '../common/capabilities/institution-model-setup.capabilities';
import {
  INSTITUTION_ACTIVATION_SOURCE,
  type InstitutionActivationSource,
  assertInstitutionOperationAdmitted,
} from './organization-activation-applicability.helper';
import { DEFAULT_PAGE, INSTITUTION_SETUP_SCHEMA } from './organization-institutions-taxonomy.constants';
import {
  type LeafContext,
  type SetupActor,
  auditSetup,
  authorizeSetup,
  idempotencyConflict,
  isUniqueViolation,
  keysetPage,
  loadLeaf,
  semanticDigest,
  versionConflict,
} from './organization-institutions-scope.helper';
import {
  type PolicyResolution,
  type PolicyVersionFacts,
  type SubjectRelationshipFacts,
  findMissingPolicyElements,
  resolvePolicyForSubject,
} from './organization-institution-policy-resolver.helper';
import { policyView } from './organization-institutions-policy-view.helper';
import {
  InstitutionModelKeysetQueryDto,
  InstitutionModelPublishPolicyDto,
} from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/**
 * FR-005 / US-62.3: versioned age, guardian, calendar, grading and attendance
 * policy per institution. Versions are immutable; each version's window ends
 * where the next one starts, so windows never overlap.
 */
@Injectable()
export class OrganizationInstitutionPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(INSTITUTION_SETUP_GRANTS)
    private readonly grants: InstitutionSetupGrants,
    @Inject(INSTITUTION_ACTIVATION_SOURCE)
    private readonly activation: InstitutionActivationSource,
  ) {}

  private async enter(actor: SetupActor, organizationId: string, capability: InstitutionSetupCapability) {
    assertInstitutionOperationAdmitted(
      { operation: capability, rowId: ROW[capability] },
      this.activation,
      organizationId,
    );
    await authorizeSetup(this.prisma, this.grants, actor, capability, organizationId);
    const ctx: LeafContext = { ...actor, organizationId };
    await loadLeaf(this.prisma, ctx);
    return ctx;
  }

  private latest(ctx: LeafContext) {
    return this.prisma.institution_policy_versions.findFirst({
      where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
      orderBy: { version_no: 'desc' },
    });
  }

  async publish(actor: SetupActor, organizationId: string, dto: InstitutionModelPublishPolicyDto, idempotencyKey: string) {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_PUBLISH);
    const missing = findMissingPolicyElements(dto as unknown as Record<string, Record<string, unknown>>);
    if (missing.length > 0) {
      throw new DomainException(ErrorCode.POLICY_INCOMPLETE, `Policy is incomplete: ${missing.join(', ')}`, { missing });
    }
    const from = new Date(dto.effective_from);
    const to = dto.effective_to ? new Date(dto.effective_to) : null;
    if (to && to.getTime() <= from.getTime()) {
      throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'effective_to must be after effective_from');
    }
    const elements = {
      age_policy: { ...dto.age },
      guardian_policy: { ...dto.guardian },
      calendar_policy: { ...dto.calendar },
      grading_policy: { ...dto.grading },
      attendance_policy: { ...dto.attendance },
    };
    const digest = semanticDigest(CAP.POLICY_PUBLISH, {
      organization_id: organizationId,
      base_version_no: dto.base_version_no ?? null,
      effective_from: from.toISOString(),
      effective_to: to?.toISOString() ?? null,
      elements: JSON.stringify(elements),
    });
    const scope = { tenant_id: ctx.tenantId, organization_id: ctx.organizationId };
    return requireAppliedSchema(feature, migration, async () => {
      const findPrior = () =>
        this.prisma.institution_policy_versions.findFirst({ where: { ...scope, intent_id: dto.intent_id } });
      const prior = await findPrior();
      if (prior) {
        if (prior.intent_digest !== digest) throw idempotencyConflict();
        return policyView(prior);
      }
      const current = await this.latest(ctx);
      if ((current?.version_no ?? null) !== (dto.base_version_no ?? null)) {
        throw versionConflict(current?.version_no ?? null);
      }
      if (current && from.getTime() <= current.effective_from.getTime()) {
        throw new DomainException(
          ErrorCode.INSTITUTION_POLICY_WINDOW_OVERLAP,
          'A new policy version must start after the current version starts',
          { current_effective_from: current.effective_from.toISOString() },
        );
      }
      try {
        return await this.prisma.$transaction(async (tx) => {
          const row = await tx.institution_policy_versions.create({
            data: {
              ...scope,
              version_no: (current?.version_no ?? 0) + 1,
              effective_from: from,
              effective_to: to,
              age_policy: elements.age_policy as Prisma.InputJsonValue,
              guardian_policy: elements.guardian_policy as Prisma.InputJsonValue,
              calendar_policy: elements.calendar_policy as Prisma.InputJsonValue,
              grading_policy: elements.grading_policy as Prisma.InputJsonValue,
              attendance_policy: elements.attendance_policy as Prisma.InputJsonValue,
              intent_id: dto.intent_id,
              intent_digest: digest,
              idempotency_key: idempotencyKey,
              created_by: ctx.userId,
            },
          });
          await auditSetup(tx, ctx, 'policy.version.published', 'institution_policy_version', row.id, {
            version_no: row.version_no,
            effective_from: from.toISOString(),
          });
          return policyView(row);
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        const raced = await findPrior();
        if (raced && raced.intent_digest === digest) return policyView(raced);
        if (raced) throw idempotencyConflict();
        throw versionConflict((await this.latest(ctx))?.version_no ?? null);
      }
    });
  }

  async history(actor: SetupActor, organizationId: string, query: InstitutionModelKeysetQueryDto) {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_READ);
    const limit = query.limit ?? DEFAULT_PAGE;
    return requireAppliedSchema(feature, migration, async () => {
      const rows = await this.prisma.institution_policy_versions.findMany({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          ...(query.before_version_no ? { version_no: { lt: query.before_version_no } } : {}),
        },
        orderBy: { version_no: 'desc' },
        take: limit + 1,
      });
      const page = keysetPage(rows, limit);
      return { ...page, items: page.items.map(policyView) };
    });
  }

  /**
   * Resolution for another feature's service: the caller supplies the subject's
   * CURRENT relationship facts, read with its own tenant + leaf predicates.
   * Institution type is never read here.
   */
  async resolveForSubject(actor: SetupActor, organizationId: string, subject: SubjectRelationshipFacts, at: Date): Promise<PolicyResolution> {
    const ctx = await this.enter(actor, organizationId, CAP.POLICY_RESOLVE);
    return requireAppliedSchema(feature, migration, async () => {
      const effective = await this.prisma.institution_policy_versions.findFirst({
        where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId, effective_from: { lte: at } },
        orderBy: { effective_from: 'desc' },
      });
      const versions = effective ? [effective as unknown as PolicyVersionFacts] : [];
      return resolvePolicyForSubject(versions, subject, at);
    });
  }
}
