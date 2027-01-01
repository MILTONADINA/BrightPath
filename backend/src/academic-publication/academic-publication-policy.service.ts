import { checkAcademicWrite } from './academic-write-authority.helper';
import { Injectable, Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  type AcademicPolicyActor,
  policyScope as scope,
} from './academic-publication-policy-actor.helper';
import { auditPolicy } from './academic-publication-policy-audit.helper';
import { AcademicPublicationPolicyDraftDto } from './dto/academic-publication-policy.dto';

import {
  assertV1,
  conflict,
  refuseBeforeCommit,
} from './academic-publication-policy-validation.helper';

type PolicyApprovers = Pick<
  NamedApproverService,
  'requireNamedApproverInTransaction'
>;
type Db = Prisma.TransactionClient;

@Injectable()
export class AcademicPublicationPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(NamedApproverService) private readonly approvers: PolicyApprovers,
  ) {}

  /** Never substitutes template values for a school's signed policy. */
  async current(actor: AcademicPolicyActor) {
    const policy = await this.prisma.academic_publication_policies.findFirst({
      where: {
        ...scope(actor),
        signed_at: { not: null },
        superseded_at: null,
      },
      orderBy: { version: 'desc' },
    });
    return { policy };
  }

  /** The newest version when it is still an unsigned draft, else null. */
  async openDraft(actor: AcademicPolicyActor) {
    const latest = await this.prisma.academic_publication_policies.findFirst({
      where: scope(actor),
      orderBy: { version: 'desc' },
    });
    const open = latest && !latest.signed_at && !latest.superseded_at;
    return { policy: open ? latest : null };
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
  ) {
    assertV1(values);
    return this.transaction('ReadCommitted', async (tx) => {
      await checkAcademicWrite(tx, actor);
      const latest = await tx.academic_publication_policies.findFirst({
        where: scope(actor),
        orderBy: { version: 'desc' },
      });
      const row = await tx.academic_publication_policies.create({
        data: {
          ...scope(actor),
          version: (latest?.version ?? 0) + 1,
          moderation_required: values.moderation_required,
          appeal_enabled: values.appeal_enabled,
          appeal_window_days: values.appeal_window_days,
          appeal_evidence_minimum: values.appeal_evidence_minimum,
          bulk_attendance_enabled: values.bulk_attendance_enabled,
          bulk_grade_draft_enabled: values.bulk_grade_draft_enabled,
          drafted_by: actor.actorId,
          signed_at: null,
          signed_by: null,
          superseded_at: null,
        },
      });
      await auditPolicy(tx, actor, row.id, 'academic.policy.draft');
      return row;
    });
  }

  async sign(actor: AcademicPolicyActor, id: string) {
    // FR-026: read fresh after nomination locks; save and sign contend on the draft.
    return this.transaction('ReadCommitted', async (tx) => {
      const row = await tx.academic_publication_policies.findFirst({
        where: { ...scope(actor), id },
      });
      if (!row)
        throw new DomainException(
          ErrorCode.ACADEMIC_POLICY_NOT_FOUND,
          'Policy draft not found',
        );
      if (row.signed_at || row.superseded_at) throw conflict();
      // FR-025: a second person signs; no recorded drafter cannot prove one.
      if (!row.drafted_by)
        throw conflict('The author is unknown. Save a new draft.');
      if (row.drafted_by === actor.actorId)
        throw conflict('Another person than the drafter must sign this draft');
      assertV1(row);
      await this.approvers.requireNamedApproverInTransaction(
        tx,
        actor.tenantId,
        actor.organizationId,
        'academic.publication_policy',
        actor.actorId,
      );
      await checkAcademicWrite(tx, actor);
      // The id names immutable content. A correction always has a new id.
      const latest = await tx.academic_publication_policies.findFirst({
        where: scope(actor),
        orderBy: { version: 'desc' },
      });
      if (latest?.id !== id)
        throw conflict(
          'Only the newest draft can be signed. Reload the policy.',
        );
      const now = new Date();
      await tx.academic_publication_policies.updateMany({
        where: {
          ...scope(actor),
          signed_at: { not: null },
          superseded_at: null,
        },
        data: { superseded_at: now },
      });
      const updated = await tx.academic_publication_policies.updateMany({
        where: {
          ...scope(actor),
          id,
          version: row.version,
          drafted_by: row.drafted_by,
          bulk_attendance_enabled: row.bulk_attendance_enabled,
          bulk_grade_draft_enabled: row.bulk_grade_draft_enabled,
          moderation_required: false,
          appeal_enabled: false,
          appeal_window_days: null,
          appeal_evidence_minimum: null,
          signed_at: null,
          superseded_at: null,
        },
        data: { signed_at: now, signed_by: actor.actorId },
      });
      if (updated.count !== 1) throw conflict();
      await auditPolicy(tx, actor, id, 'academic.policy.sign');
      return { ...row, signed_at: now, signed_by: actor.actorId };
    });
  }

  private async transaction<T>(
    isolationLevel: Prisma.TransactionIsolationLevel,
    effect: (tx: Db) => Promise<T>,
  ): Promise<T> {
    try {
      const run = (tx: Db) => effect(tx).catch(refuseBeforeCommit);
      return await this.prisma.$transaction(run, { isolationLevel });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      )
        return refuseBeforeCommit(conflict());
      throw error;
    }
  }
}
