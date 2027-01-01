import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertDraftSubject,
  assertDraftTarget,
  takeEffect,
} from './conduct-assignment-effect.helper';
import {
  conductDigest,
  recordAssignmentAudit,
} from './conduct-assignment-record.helper';
import type {
  ConductDraftKind,
  DecideConductAssignmentDto,
  DraftConductAssignmentDto,
} from './conduct-assignment.dto';
import {
  conflict,
  decidable,
  denied,
  named,
  notFound,
  otherContent,
  same,
  transition,
} from './conduct-assignment-decide.helper';
import {
  provenNoEffectOnRefusal,
  type ConductActor,
} from './conduct-live-approver.helper';

/**
 * Feature 60 FR-028 / FR-029: one named person drafts, another approves the
 * version they read; either named person ends. Every step reads the actor's
 * live nomination under the school lock of the writing transaction.
 */
@Injectable()
export class ConductAssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: NamedApproverService,
  ) {}

  draft(actor: ConductActor, school: string, dto: DraftConductAssignmentDto) {
    const digest = conductDigest(actor, school, 'draft', null, dto);
    return this.write(async (tx) => {
      await named(this.approver, tx, actor, school, dto.kind);
      const prior = await tx.conduct_assignment_proposals.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) otherContent();
        return { id: prior.id, version: 1 };
      }
      if (same(actor.principalId, dto.principal_id)) denied();
      await assertDraftSubject(tx, actor, school, dto.principal_id);
      const target = await assertDraftTarget(tx, actor, school, dto);
      const row = await tx.conduct_assignment_proposals.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: school,
          kind: dto.kind,
          subject_user_id: dto.principal_id,
          ...target,
          reason_code: dto.reason_code,
          drafted_by: actor.principalId,
          drafted_at: new Date(),
          version: 1,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: { id: true, version: true },
      });
      await recordAssignmentAudit(tx, actor, school, dto.kind, 'drafted', row);
      return row;
    });
  }

  approve(
    actor: ConductActor,
    school: string,
    id: string,
    dto: DecideConductAssignmentDto,
  ) {
    const digest = conductDigest(actor, school, 'approve', id, dto);
    return this.write(async (tx) => {
      const row = await decidable(this.approver, tx, actor, school, id);
      if (row.approve_intent_id === dto.intent_id) {
        if (row.approve_digest !== digest) otherContent();
        return { id, version: dto.expected_version + 1 };
      }
      if (
        same(actor.principalId, row.drafted_by) ||
        same(actor.principalId, row.subject_user_id)
      )
        denied();
      if (row.version !== dto.expected_version || row.approved_at) conflict();
      const newest = await tx.conduct_assignment_proposals.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: school,
          kind: row.kind,
          ...(row.kind === 'PURPOSE'
            ? {
                subject_user_id: row.subject_user_id,
                partition: row.partition,
              }
            : { measure_id: row.measure_id }),
        },
        orderBy: [{ drafted_at: 'desc' }, { id: 'desc' }],
        select: { id: true },
      });
      if (newest?.id !== row.id) conflict('CONDUCT.DRAFT.SUPERSEDED');
      const nomination = await named(
        this.approver,
        tx,
        actor,
        school,
        row.kind as ConductDraftKind,
      );
      const grantId = await takeEffect(tx, actor, school, row, nomination.id);
      await transition(
        tx,
        actor,
        school,
        row,
        { approved_at: null },
        {
          approved_by: actor.principalId,
          approved_at: new Date(),
          approve_intent_id: dto.intent_id,
          approve_digest: digest,
          grant_id: grantId,
        },
      );
      const receipt = { id, version: row.version + 1 };
      const kind = row.kind as ConductDraftKind;
      await recordAssignmentAudit(tx, actor, school, kind, 'approved', receipt);
      return receipt;
    });
  }

  /** Ends a learner's safety responsibility at once; one named person does it. */
  endResponsibility(
    actor: ConductActor,
    school: string,
    id: string,
    dto: DecideConductAssignmentDto,
  ) {
    const digest = conductDigest(actor, school, 'end', id, dto);
    return this.write(async (tx) => {
      const row = await decidable(this.approver, tx, actor, school, id);
      if (row.kind !== 'MEASURE' || !row.approved_at) notFound();
      if (row.end_intent_id === dto.intent_id) {
        if (row.end_digest !== digest) otherContent();
        return { id, version: dto.expected_version + 1 };
      }
      if (same(actor.principalId, row.subject_user_id)) denied();
      if (row.version !== dto.expected_version || row.ended_at) conflict();
      await transition(
        tx,
        actor,
        school,
        row,
        { ended_at: null },
        {
          ended_by: actor.principalId,
          ended_at: new Date(),
          end_intent_id: dto.intent_id,
          end_digest: digest,
        },
      );
      const next = { id, version: row.version + 1 };
      await recordAssignmentAudit(tx, actor, school, 'MEASURE', 'ended', next);
      return next;
    });
  }

  private async write<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await provenNoEffectOnRefusal(() =>
        this.prisma.$transaction(work),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        conflict();
      if (error instanceof UnprocessableEntityException)
        Object.assign(error, { provenNoEffect: true as const });
      throw error;
    }
  }
}
