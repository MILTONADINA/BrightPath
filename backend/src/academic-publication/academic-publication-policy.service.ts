import { Injectable } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicPolicyActor } from './academic-publication-policy-actor.helper';
import { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';
import { findPendingDraft } from './policy-signer/pending-draft.helper';
import { runPolicyIntentOnce } from './policy-signer/policy-intent.helper';
import { assertSecondPerson } from './policy-signer/policy-signer.helper';
import {
  assertV1,
  auditPolicy,
  policyConflict,
  policyScope,
} from './policy-signer/policy-write.helper';

@Injectable()
export class AcademicPublicationPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Never substitutes template values for a school's signed policy. */
  async current(actor: AcademicPolicyActor) {
    const policy = await this.prisma.academic_publication_policies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        signed_at: { not: null },
        superseded_at: null,
      },
      orderBy: { version: 'desc' },
    });
    return { policy };
  }

  /** PPS-4: the draft awaiting a second person's signature, or null. */
  pendingDraft(actor: AcademicPolicyActor) {
    return findPendingDraft(this.prisma, actor);
  }

  /** D3/LB-07: prefill only. Never persists or signs a school policy. */
  template() {
    return {
      template: true as const,
      moderation_required: false,
      appeal_enabled: false,
      appeal_window_days: null,
      appeal_evidence_minimum: null,
      bulk_attendance_enabled: false,
      bulk_grade_draft_enabled: false,
    };
  }

  async draft(
    actor: AcademicPolicyActor,
    values: AcademicPublicationPolicyDraftDto,
    intentId: string,
  ) {
    assertV1(values);
    const body = {
      moderation_required: values.moderation_required,
      appeal_enabled: values.appeal_enabled,
      appeal_window_days: values.appeal_window_days,
      appeal_evidence_minimum: values.appeal_evidence_minimum,
      bulk_attendance_enabled: values.bulk_attendance_enabled,
      bulk_grade_draft_enabled: values.bulk_grade_draft_enabled,
    };
    return runPolicyIntentOnce(
      this.prisma,
      actor,
      'academic.policy.draft',
      intentId,
      body,
      async (tx) => {
        const latest = await tx.academic_publication_policies.findFirst({
          where: policyScope(actor),
          orderBy: { version: 'desc' },
        });
        const row = await tx.academic_publication_policies.create({
          data: {
            ...policyScope(actor),
            ...body,
            version: (latest?.version ?? 0) + 1,
            drafted_by: actor.actorId,
            signed_at: null,
            signed_by: null,
            superseded_at: null,
          },
        });
        await auditPolicy(tx, actor, row.id, 'academic.policy.draft');
        return row;
      },
    );
  }

  async sign(actor: AcademicPolicyActor, id: string, intentId: string) {
    return runPolicyIntentOnce(
      this.prisma,
      actor,
      'academic.policy.sign',
      intentId,
      { id },
      async (tx) => {
        const row = await tx.academic_publication_policies.findFirst({
          where: { ...policyScope(actor), id },
        });
        if (!row)
          throw new DomainException(
            ErrorCode.ACADEMIC_POLICY_NOT_FOUND,
            'Policy draft not found',
          );
        if (row.signed_at || row.superseded_at) throw policyConflict();
        assertSecondPerson(row, actor.actorId);
        assertV1(row);
        // Serializable predicate reads fence concurrent signs, including the
        // first policy (where there is no existing current row to lock).
        const current = await tx.academic_publication_policies.findFirst({
          where: {
            ...policyScope(actor),
            signed_at: { not: null },
            superseded_at: null,
          },
          orderBy: { version: 'desc' },
        });
        if (current && current.version >= row.version) throw policyConflict();
        const now = new Date();
        await tx.academic_publication_policies.updateMany({
          where: {
            ...policyScope(actor),
            signed_at: { not: null },
            superseded_at: null,
          },
          data: { superseded_at: now },
        });
        const updated = await tx.academic_publication_policies.updateMany({
          where: {
            ...policyScope(actor),
            id,
            signed_at: null,
            superseded_at: null,
          },
          data: { signed_at: now, signed_by: actor.actorId },
        });
        if (updated.count !== 1) throw policyConflict();
        await auditPolicy(tx, actor, id, 'academic.policy.sign');
        return { ...row, signed_at: now, signed_by: actor.actorId };
      },
    );
  }
}
