import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { requireAccessDraft } from './access-draft-check';
import { canonicalDecision } from './access-inputs';
import {
  accessScope,
  assertApprover,
  assertBase,
  assertDecision,
  assertReplay,
  canonical,
  decisionData,
  unavailable,
  REFUSE_ACCESS_ADMISSION,
  REFUSE_NAMED_APPROVER,
  type AccessActor,
  type AccessFamily,
  type DecisionInput,
  type AccessAdmissionPort,
  type NamedApproverPort,
} from './access-governance';

export interface AccessPolicyValues {
  purposes: string[];
  projections: string[];
  accommodationRules: string[];
}
export interface PublishAccessPolicy extends DecisionInput {
  family: AccessFamily;
  values: AccessPolicyValues;
}
export const policyOperation = 'lms.access.policy.publish';

/** Published-policy-version pattern: lms-content-policy.service.ts:99-139. */
export class LmsAccessPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverPort = REFUSE_NAMED_APPROVER,
    private readonly admission: AccessAdmissionPort = REFUSE_ACCESS_ADMISSION,
  ) {}

  async publish(actor: AccessActor, typed: PublishAccessPolicy) {
    assertDecision(typed);
    const input = canonicalDecision(typed);
    if (!(await this.admission.isAdmitted(actor, policyOperation))) {
      unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
    }
    await assertApprover(
      this.approvers,
      actor,
      input.family,
      input.requestedBy,
      input.requestedBy,
    );
    const lists = [
      input.values.purposes,
      input.values.projections,
      input.values.accommodationRules,
    ];
    if (
      lists.some(
        (list) =>
          !Array.isArray(list) ||
          list.some((v) => !v.trim()) ||
          new Set(list).size !== list.length,
      ) ||
      (input.family === 'lms_guardian_material'
        ? !input.values.purposes.length ||
          !input.values.projections.length ||
          input.values.accommodationRules.length > 0 ||
          input.values.projections.some(
            (v) => v !== 'summary' && v !== 'content',
          )
        : !input.values.accommodationRules.length ||
          input.values.purposes.length > 0 ||
          input.values.projections.length > 0)
    ) {
      unavailable('LMS.ACCESS.POLICY_INVALID');
    }
    const request = canonical({ actor, input });
    return this.prisma.$transaction(
      async (tx) => {
        // First: it takes the school lock that every later read follows.
        await assertApprover(
          this.approvers,
          actor,
          input.family,
          input.requestedBy,
          input.requestedBy,
          tx,
        );
        if (!(await this.admission.isAdmitted(actor, policyOperation, tx)))
          unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
        const scope = accessScope(actor);
        const replay = await tx.lms_access_policy_versions.findFirst({
          where: { ...scope, intent_id: input.intentId },
        });
        if (replay) {
          assertReplay(replay.request, request);
          return { id: replay.id, version: replay.version_no };
        }
        const latest = await tx.lms_access_policy_versions.findFirst({
          where: { ...scope, family: input.family },
          orderBy: { version_no: 'desc' },
        });
        assertBase(latest?.version_no ?? 0, input.baseVersion);
        await requireAccessDraft(tx, actor, policyOperation, input);
        const row = await tx.lms_access_policy_versions.create({
          data: {
            ...decisionData(actor, input, policyOperation),
            request,
            family: input.family,
            purposes: input.values.purposes,
            projections: input.values.projections,
            allowed_rules: input.values.accommodationRules,
          },
        });
        await auditAccess(tx, actor, policyOperation, row.id);
        return { id: row.id, version: row.version_no };
      },
      // Not Serializable: its snapshot predates the school lock wait and would
      // hide a revocation. The school lock and unique keys serialize decisions.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }
}

export async function requireAccessPolicy(
  tx: Prisma.TransactionClient,
  actor: AccessActor,
  family: AccessFamily,
  now: Date,
) {
  const row = await tx.lms_access_policy_versions.findFirst({
    where: { ...accessScope(actor), family },
    orderBy: { version_no: 'desc' },
  });
  if (!row || row.effective_from > now || row.effective_until <= now) {
    unavailable('LMS.ACCESS.POLICY_NOT_CONFIGURED');
  }
  return row;
}

export async function auditAccess(
  tx: Prisma.TransactionClient,
  actor: AccessActor,
  operation: string,
  id: string,
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.organizationId,
      user_id: actor.userId,
      action: operation,
      resource_type: 'LmsAccessDecision',
      resource_id: id,
      status: 'success',
    },
  });
}
