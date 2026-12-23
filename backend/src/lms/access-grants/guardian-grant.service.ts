import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LMS_GUARDIAN_PURPOSE } from '../lms-content.helper';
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
  type DecisionInput,
  type AccessAdmissionPort,
  type NamedApproverPort,
} from './access-governance';
import { requireAccessDraft } from './access-draft-check';
import { canonicalGuardianDecision } from './access-inputs';
import { auditAccess, requireAccessPolicy } from './access-policy.service';
import {
  assertGuardianContext,
  canonicalGuardianTarget,
  guardianChain,
  type GuardianTarget,
} from './guardian-context';
import { policyAllows } from './decision-receipt';
import { authorizeGuardian } from './guardian-read';

export interface GuardianDecisionInput extends DecisionInput {
  target: GuardianTarget;
  state: 'approved' | 'revoked';
}
export const guardianOperation = 'lms.access.guardian.decide';

/** Separate guardian ceremony; no generic teacher/admin role confers authority. */
export class LmsGuardianGrantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverPort = REFUSE_NAMED_APPROVER,
    private readonly admission: AccessAdmissionPort = REFUSE_ACCESS_ADMISSION,
  ) {}

  async decide(actor: AccessActor, typed: GuardianDecisionInput) {
    assertDecision(typed);
    const input = canonicalGuardianDecision(typed);
    if (!(await this.admission.isAdmitted(actor, guardianOperation)))
      unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
    await assertApprover(
      this.approvers,
      actor,
      'lms_guardian_material',
      input.target.guardianUserId,
      input.requestedBy,
    );
    if (actor.userId === input.target.studentId)
      unavailable('LMS.ACCESS.SELF_APPROVAL_DENIED');
    const request = canonical({ actor, input });
    const chain = guardianChain(input.target);
    return this.prisma.$transaction(
      async (tx) => {
        // First: it takes the school lock that every later read follows.
        await assertApprover(
          this.approvers,
          actor,
          'lms_guardian_material',
          input.target.guardianUserId,
          input.requestedBy,
          tx,
        );
        if (!(await this.admission.isAdmitted(actor, guardianOperation, tx)))
          unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
        const scope = accessScope(actor);
        const prior = await tx.lms_guardian_grant_decisions.findFirst({
          where: { ...scope, intent_id: input.intentId },
        });
        if (prior) {
          assertReplay(prior.request, request);
          return { id: prior.id, version: prior.version_no };
        }
        const latest = await tx.lms_guardian_grant_decisions.findFirst({
          where: { ...scope, chain_id: chain },
          orderBy: { version_no: 'desc' },
        });
        assertBase(latest?.version_no ?? 0, input.baseVersion);
        const student = await tx.students.findFirst({
          where: {
            ...scope,
            id: input.target.studentId,
            deleted_at: null,
          },
          select: { id: true, profile_id: true },
        });
        if (!student) unavailable('LMS.ACCESS.SUBJECT_NOT_FOUND');
        if (student.profile_id === actor.userId)
          unavailable('LMS.ACCESS.SELF_APPROVAL_DENIED');
        const policy = await requireAccessPolicy(
          tx,
          actor,
          'lms_guardian_material',
          new Date(),
        );
        if (
          input.target.purpose !== LMS_GUARDIAN_PURPOSE ||
          !policyAllows(policy.values, 'purposes', input.target.purpose) ||
          !policyAllows(policy.values, 'projections', input.target.projection)
        )
          unavailable('LMS.ACCESS.POLICY_DENIED');
        await requireAccessDraft(tx, actor, guardianOperation, input);
        let recordRef: string | null = null;
        if (input.state === 'approved') {
          await assertGuardianContext(tx, actor, input.target);
          // Corrections append decisions; NEVER rewrite an earlier grant row.
          const grant = await tx.lms_material_guardian_grants.findFirst({
            where: {
              ...scope,
              material_id: input.target.materialId,
              student_id: input.target.studentId,
              guardian_user_id: input.target.guardianUserId,
              purpose: input.target.purpose,
              revoked_at: null,
            },
          });
          if (grant && !latest)
            unavailable('LMS.ACCESS.LEGACY_GRANT_REQUIRES_REVIEW');
          recordRef =
            grant?.id ??
            (
              await tx.lms_material_guardian_grants.create({
                data: {
                  ...scope,
                  material_id: input.target.materialId,
                  student_id: input.target.studentId,
                  guardian_user_id: input.target.guardianUserId,
                  purpose: input.target.purpose,
                  projection: input.target.projection,
                  release_profile_version: input.target.releaseProfileVersion,
                  granted_by: actor.userId,
                  operation_id: guardianOperation,
                },
              })
            ).id;
        } else if (!latest || latest.state === 'revoked')
          unavailable('LMS.ACCESS.GRANT_NOT_ACTIVE');
        const row = await tx.lms_guardian_grant_decisions.create({
          data: {
            ...decisionData(actor, input, guardianOperation),
            request,
            chain_id: chain,
            policy_id: policy.id,
            record_ref: recordRef,
            state: input.state,
          },
        });
        await auditAccess(tx, actor, guardianOperation, row.id);
        return { id: row.id, version: row.version_no };
      },
      // Read Committed so the grant recheck sees commits made during the lock wait.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  /** Must replace, not widen, the legacy guardian read; do not union both paths. */
  async authorize(
    actor: AccessActor,
    target: GuardianTarget,
    now = new Date(),
  ) {
    return authorizeGuardian(
      this.prisma,
      this.admission,
      actor,
      canonicalGuardianTarget(target),
      now,
    );
  }
}
