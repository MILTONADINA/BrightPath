import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { canonicalLmsId } from '../lms-canonical-id';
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
import { canonicalAccommodationDecision } from './access-inputs';
import { auditAccess, requireAccessPolicy } from './access-policy.service';
import {
  activeDecision,
  evidenceIsClear,
  policyAllows,
} from './decision-receipt';

export interface AccommodationTarget {
  studentId: string;
  rule: string;
  evidenceState: 'unknown' | 'clear';
  evidence: Prisma.InputJsonObject;
}
export interface AccommodationDecisionInput extends DecisionInput {
  target: AccommodationTarget;
  state: 'approved' | 'revoked';
}
export const accommodationOperation = 'lms.access.accommodation.decide';

/** Protected evidence never leaves this ceremony; consumers receive an opaque id. */
export class LmsAccommodationGrantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverPort = REFUSE_NAMED_APPROVER,
    private readonly admission: AccessAdmissionPort = REFUSE_ACCESS_ADMISSION,
  ) {}

  async decide(actor: AccessActor, typed: AccommodationDecisionInput) {
    assertDecision(typed);
    const input = canonicalAccommodationDecision(typed);
    if (!(await this.admission.isAdmitted(actor, accommodationOperation)))
      unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
    await assertApprover(
      this.approvers,
      actor,
      'lms_accommodation',
      input.target.studentId,
      input.requestedBy,
    );
    const request = canonical({ actor, input });
    return this.prisma.$transaction(
      async (tx) => {
        // First: it takes the school lock that every later read follows.
        await assertApprover(
          this.approvers,
          actor,
          'lms_accommodation',
          input.target.studentId,
          input.requestedBy,
          tx,
        );
        if (
          !(await this.admission.isAdmitted(actor, accommodationOperation, tx))
        )
          unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
        const scope = accessScope(actor);
        const prior = await tx.lms_accommodation_decisions.findFirst({
          where: { ...scope, intent_id: input.intentId },
        });
        if (prior) {
          assertReplay(prior.request, request);
          return this.view(prior);
        }
        const latest = await tx.lms_accommodation_decisions.findFirst({
          where: { ...scope, chain_id: input.target.studentId },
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
          'lms_accommodation',
          new Date(),
        );
        if (
          !policyAllows(policy.values, 'accommodationRules', input.target.rule)
        )
          unavailable('LMS.ACCESS.POLICY_DENIED');
        await requireAccessDraft(tx, actor, accommodationOperation, input);
        let recordRef: string | null = null;
        if (input.state === 'approved') {
          const existing = await tx.lms_accommodation_partitions.findFirst({
            where: { ...scope, owner_ref: input.target.studentId },
            orderBy: { version_no: 'desc' },
          });
          if (existing && !latest)
            unavailable('LMS.ACCESS.LEGACY_PARTITION_REQUIRES_REVIEW');
          const partition = await tx.lms_accommodation_partitions.create({
            data: {
              ...scope,
              owner_ref: input.target.studentId,
              operation_id: accommodationOperation,
              version_no: (existing?.version_no ?? 0) + 1,
              created_by: actor.userId,
              payload: {
                rule: input.target.rule,
                evidence_state: input.target.evidenceState,
                evidence: input.target.evidence,
                evidence_ref: input.evidenceRef,
                provenance_ref: input.provenanceRef,
                policy_id: policy.id,
              },
            },
          });
          recordRef = partition.id;
        } else if (!latest || latest.state === 'revoked')
          unavailable('LMS.ACCESS.GRANT_NOT_ACTIVE');
        const row = await tx.lms_accommodation_decisions.create({
          data: {
            ...decisionData(actor, input, accommodationOperation),
            request,
            chain_id: input.target.studentId,
            policy_id: policy.id,
            record_ref: recordRef,
            state: input.state,
          },
        });
        await auditAccess(tx, actor, accommodationOperation, row.id);
        return this.view(row);
      },
      // Read Committed so the grant recheck sees commits made during the lock wait.
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  /** Only for NEW evaluations. An in-flight attempt retains its original id. */
  async current(actor: AccessActor, learnerId: string, now = new Date()) {
    const studentId = canonicalLmsId(learnerId);
    if (
      !(await this.admission.isAdmitted(actor, 'lms.access.accommodation.read'))
    )
      unavailable('LMS.ACCESS.OPERATION_NOT_AVAILABLE');
    await assertApprover(
      this.approvers,
      actor,
      'lms_accommodation',
      studentId,
      studentId,
    );
    const row = await this.prisma.lms_accommodation_decisions.findFirst({
      where: { ...accessScope(actor), chain_id: studentId },
      orderBy: { version_no: 'desc' },
    });
    if (!row || !activeDecision(row, now))
      unavailable('LMS.ACCESS.GRANT_NOT_ACTIVE');
    if (!evidenceIsClear(row.request))
      unavailable('LMS.ACCESS.EVIDENCE_UNKNOWN');
    return this.view(row);
  }

  private view(row: {
    id: string;
    version_no: number;
    record_ref: string | null;
  }) {
    return {
      id: row.id,
      version: row.version_no,
      accommodationRef: row.record_ref,
    };
  }
}
