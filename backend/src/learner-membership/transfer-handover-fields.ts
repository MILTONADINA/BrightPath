import { Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * The minimum handover packet (FR-019, BP-BLUEPRINT-0207). Only a field that
 * has a resolver here can ever be exported, and only when the approved packet
 * set (an owner decision under OWNER-EXPORT-001 / BP-EXPORT-001) names it.
 * There is deliberately no resolver for financial, clinical, conduct,
 * guardian, payer or library data, so no request can include them.
 */
export type HandoverFieldResolver = (
  tx: Prisma.TransactionClient,
  scope: { tenantId: string; organizationId: string },
  learnerId: string,
) => Promise<string | null>;

export const HANDOVER_FIELD_RESOLVERS: Readonly<
  Record<string, HandoverFieldResolver>
> = {
  full_name: async (tx, scope, learnerId) => {
    const row = await tx.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { first_name: true, middle_name: true, last_name: true },
    });
    return row
      ? [row.first_name, row.middle_name, row.last_name]
          .filter(Boolean)
          .join(' ')
      : null;
  },
  date_of_birth: async (tx, scope, learnerId) => {
    const row = await tx.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { date_of_birth: true },
    });
    // FR-006: date of birth is optional; an unrecorded date is exported as
    // absent, never as a fabricated one.
    return row?.date_of_birth
      ? row.date_of_birth.toISOString().slice(0, 10)
      : null;
  },
  last_level_code: async (tx, scope, learnerId) => {
    const membership = await tx.learner_memberships.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        learner_id: learnerId,
      },
      orderBy: { effective_from: 'desc' },
      select: { cohort_id: true },
    });
    if (!membership) return null;
    const cohort = await tx.academic_cohort_versions.findFirst({
      where: {
        id: membership.cohort_id,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { level_code: true },
    });
    return cohort?.level_code ?? null;
  },
};

/** Own-property lookup only, so an inherited key ('constructor', ...) is never a resolver. */
export function handoverResolverFor(
  field: string,
): HandoverFieldResolver | null {
  return Object.prototype.hasOwnProperty.call(HANDOVER_FIELD_RESOLVERS, field)
    ? HANDOVER_FIELD_RESOLVERS[field]
    : null;
}

/**
 * The approved packet fields. Empty until the owner approves the minimum
 * packet (open question): every export request is refused until then.
 */
export const APPROVED_HANDOVER_FIELDS: ReadonlySet<string> = new Set<string>();

export const LEARNER_MEMBERSHIP_HANDOVER_FIELDS = Symbol(
  'LEARNER_MEMBERSHIP_HANDOVER_FIELDS',
);
export const InjectApprovedHandoverFields = () =>
  Inject(LEARNER_MEMBERSHIP_HANDOVER_FIELDS);
