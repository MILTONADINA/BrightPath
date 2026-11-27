import { ConflictException } from '@nestjs/common';
import type { AcceptDeps } from './alumni-contribution-acceptance.helper';
import { projectOffer } from './alumni-contribution-model-rules.helper';
import {
  appendContributionTransition,
  localValue,
} from './alumni-contribution-engagement-write.helper';

/**
 * BPB-ALUMNI-CONTRIBUTION-MODEL - versioned in-kind acceptance write (FR-008).
 *
 * Runs in one transaction: compare-and-swap on the expected acceptance version,
 * compare-and-swap on the family state (only one OFFERED -> ACCEPTED wins), one
 * new acceptance version citing the policy, the acceptance instant and the audit
 * row, plus one append-only OFFERED -> ACCEPTED transition row (FR-001). A
 * concurrent writer that loses the unique (family, version) race gets a
 * 409 and nothing is written twice.
 */

export function acceptedView(
  familyId: string,
  acceptance: { id: string; version_no: number; custody_outcome: string },
) {
  return {
    id: familyId,
    acceptance_id: acceptance.id,
    acceptance_version: acceptance.version_no,
    ...projectOffer('in_kind'),
    state: 'ACCEPTED' as const,
    custody_outcome: acceptance.custody_outcome,
  };
}

export interface InKindAcceptanceWrite {
  tenantId: string;
  /** Leaf school of the record; every write carries it (FR-003). */
  organizationId: string;
  actorUserId: string;
  familyId: string;
  policyVersionId: string;
  /** FR-003: the relationship version re-checked for this acceptance. */
  relationshipVersionId: string;
  intentId: string;
  expectedVersion: number | undefined;
  calendar: { timezone: string; timezone_calendar_version: string };
}

export async function writeInKindAcceptance(
  deps: Pick<AcceptDeps, 'prisma' | 'audit'>,
  input: InKindAcceptanceWrite,
  now: Date,
): Promise<{ id: string; version_no: number }> {
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const last = await tx.in_kind_acceptance_versions.findFirst({
        where: {
          tenant_id: input.tenantId,
          contribution_family_id: input.familyId,
        },
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      });
      const current = last?.version_no ?? 0;
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== current
      ) {
        throw new ConflictException({ code: 'contribution_version_conflict' });
      }
      const moved = await tx.alumni_contribution_families.updateMany({
        where: {
          id: input.familyId,
          tenant_id: input.tenantId,
          leaf_organization_id: input.organizationId,
          state: 'OFFERED',
        },
        data: { state: 'ACCEPTED' },
      });
      if (moved.count !== 1) {
        throw new ConflictException({ code: 'contribution_state_conflict' });
      }
      // The acceptance version keeps its own CAS (expected_version above); the
      // transition counter is appended without a second caller-supplied CAS.
      await appendContributionTransition(tx, {
        tenantId: input.tenantId,
        organizationId: input.organizationId,
        familyId: input.familyId,
        fromState: 'OFFERED',
        toState: 'ACCEPTED',
        actorId: input.actorUserId,
        intentId: input.intentId,
        requestDigest: null,
        reason: null,
        relationshipVersionId: input.relationshipVersionId,
      });
      const row = await tx.in_kind_acceptance_versions.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          contribution_family_id: input.familyId,
          version_no: current + 1,
          valuation_policy_version_id: input.policyVersionId,
          accepted_by_user_id: input.actorUserId,
          custody_outcome: 'pending',
          intent_id: input.intentId,
          accepted_at: now,
        },
        select: { id: true, version_no: true },
      });
      await tx.alumni_contribution_instants.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          contribution_family_id: input.familyId,
          kind: 'acceptance',
          instant_utc: now,
          local_value: localValue(now, input.calendar.timezone),
          timezone_calendar_version: input.calendar.timezone_calendar_version,
          source: 'acceptance_operation',
        },
      });
      await deps.audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.actorUserId,
          action: 'UPDATE',
          resourceType: 'alumni_contribution_family',
          resourceId: input.familyId,
        },
        { tx },
      );
      return row;
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      throw new ConflictException({ code: 'contribution_version_conflict' });
    }
    throw error;
  }
}
