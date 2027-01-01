import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import { INSTITUTION_SETUP_SCHEMA } from './organization-institutions-taxonomy.constants';
import {
  type LeafContext,
  auditSetup,
  idempotencyConflict,
  isUniqueViolation,
  semanticDigest,
  versionConflict,
} from './organization-institutions-scope.helper';
import type { PublicationApproval } from './organization-institution-approval.types';
import { policyView } from './organization-institutions-policy-view.helper';
import { InstitutionModelPublishPolicyDto } from './dto/organization-institutions.dto';

const [feature, migration] = INSTITUTION_SETUP_SCHEMA;

/** Latest policy version on the exact leaf (tenant + organization predicates). */
export function latestPolicyVersion(prisma: PrismaService, ctx: LeafContext) {
  return prisma.institution_policy_versions.findFirst({
    where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
    orderBy: { version_no: 'desc' },
  });
}

/**
 * FR-005 publish after admission and leaf authorization: completeness, window
 * and intent checks, then one immutable version row with its audit event.
 */
export async function publishPolicyVersion(
  prisma: PrismaService,
  ctx: LeafContext,
  organizationId: string,
  dto: InstitutionModelPublishPolicyDto,
  idempotencyKey: string,
  missing: string[],
  approval?: PublicationApproval,
) {
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.POLICY_INCOMPLETE,
      `Policy is incomplete: ${missing.join(', ')}`,
      { missing },
    );
  }
  const from = new Date(dto.effective_from);
  const to = dto.effective_to ? new Date(dto.effective_to) : null;
  if (to && to.getTime() <= from.getTime()) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_to must be after effective_from',
    );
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
    ...approval?.content,
  });
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
  };
  return requireAppliedSchema(feature, migration, async () => {
    const findPrior = () =>
      prisma.institution_policy_versions.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
      });
    const prior = await findPrior();
    if (prior) {
      if (prior.intent_digest !== digest) throw idempotencyConflict();
      return policyView(prior);
    }
    const current = await latestPolicyVersion(prisma, ctx);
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
      return await prisma.$transaction(async (tx) => {
        const approved = await approval?.inTransaction(tx);
        const row = await tx.institution_policy_versions.create({
          data: {
            ...scope,
            version_no: (current?.version_no ?? 0) + 1,
            effective_from: from,
            effective_to: to,
            age_policy: elements.age_policy,
            guardian_policy: elements.guardian_policy,
            calendar_policy: elements.calendar_policy,
            grading_policy: elements.grading_policy,
            attendance_policy: elements.attendance_policy,
            intent_id: dto.intent_id,
            intent_digest: digest,
            idempotency_key: idempotencyKey,
            created_by: ctx.userId,
            ...approved,
          },
        });
        await auditSetup(
          tx,
          ctx,
          'policy.version.published',
          'institution_policy_version',
          row.id,
          {
            version_no: row.version_no,
            effective_from: from.toISOString(),
          },
        );
        return policyView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await findPrior();
      if (raced && raced.intent_digest === digest) return policyView(raced);
      if (raced) throw idempotencyConflict();
      throw versionConflict(
        (await latestPolicyVersion(prisma, ctx))?.version_no ?? null,
      );
    }
  });
}
