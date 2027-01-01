import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCompensationOrder,
  contentOf,
  mergeContent,
  projectRequisition,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import {
  approvedPolicyVersion,
  createDraftRow,
  editDraftRow,
  markPublished,
  reloadScoped,
  requirePublishable,
} from './recruitment-requisition-write.helper';
import {
  auditRecruitmentRow,
  runRecruitmentIntent,
} from './recruitment-intent.helper';
import {
  assertRecruitmentGrantNow,
  refuseOwnRecord,
} from './recruitment-live-grant.helper';
import { supersedePublishedRow } from './recruitment-supersession.helper';
import type {
  CreateRecruitmentRequisitionDto,
  EditRecruitmentRequisitionDto,
  PublishRecruitmentRequisitionDto,
  SupersedeRecruitmentRequisitionDto,
} from './recruitment-requisition.dto';

/**
 * BPA-RECRUITMENT requisition versions (features/feature-32-recruitment.md
 * FR-007..FR-010). Every mutation runs in one transaction with its durable
 * intent and audit row; a refused verdict writes nothing.
 */
@Injectable()
export class RecruitmentRequisitionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async create(actor: RequisitionActor, dto: CreateRecruitmentRequisitionDto) {
    const { intent_id, organization_id, ...body } = dto;
    const content = mergeContent({}, body);
    assertCompensationOrder(content);
    const row = await runRecruitmentIntent(
      this.prisma,
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.create',
        payload: { organization_id, ...content },
      },
      async (tx) => {
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          organization_id,
        );
        const created = await createDraftRow(
          tx,
          actor,
          organization_id,
          content,
          policy,
        );
        await auditRecruitmentRow(this.audit, tx, actor, 'CREATE', created);
        return created;
      },
    );
    return projectRequisition(row);
  }

  async edit(
    actor: RequisitionActor,
    id: string,
    dto: EditRecruitmentRequisitionDto,
  ) {
    const { intent_id, expected_revision, ...body } = dto;
    const row = await runRecruitmentIntent(
      this.prisma,
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.edit',
        payload: { expected_revision, ...body },
        requisitionId: id,
      },
      async (tx) => {
        const current = await reloadScoped(tx, actor, id);
        const content = mergeContent(contentOf(current), body);
        assertCompensationOrder(content);
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          current.organization_id,
        );
        const edited = await editDraftRow(
          tx,
          actor,
          current,
          expected_revision,
          content,
          policy,
        );
        await auditRecruitmentRow(this.audit, tx, actor, 'UPDATE', edited);
        return edited;
      },
    );
    return projectRequisition(row);
  }

  async publish(
    actor: RequisitionActor,
    id: string,
    dto: PublishRecruitmentRequisitionDto,
  ) {
    const { intent_id, reviewed_revision } = dto;
    const row = await runRecruitmentIntent(
      this.prisma,
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.publish',
        payload: { reviewed_revision },
        requisitionId: id,
        beforeReplay: (tx, stored) =>
          assertRecruitmentGrantNow(
            tx,
            actor,
            stored.organization_id,
            'recruitment.requisition.publish',
          ),
      },
      async (tx) => {
        const current = await reloadScoped(tx, actor, id);
        await assertRecruitmentGrantNow(
          tx,
          actor,
          current.organization_id,
          'recruitment.requisition.publish',
        );
        const authored = await tx.recruitment_operation_intents.findFirst({
          where: {
            tenant_id: actor.tenantId,
            requisition_id: id,
            actor_user_id: actor.userId,
            operation: { in: ['requisition.create', 'requisition.edit'] },
          },
          select: { requisition_id: true },
        });
        refuseOwnRecord(authored !== null);
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          current.organization_id,
        );
        const approved = requirePublishable(
          actor,
          current,
          reviewed_revision,
          policy,
        );
        const published = await markPublished(
          tx,
          actor,
          current,
          reviewed_revision,
          approved,
        );
        await auditRecruitmentRow(this.audit, tx, actor, 'UPDATE', published);
        return published;
      },
    );
    return projectRequisition(row);
  }

  /**
   * FR-010: retire the published version (retained) and publish its successor
   * in one transaction. Never submits applications, decides applicants or
   * dispatches outreach; the body is the reviewed successor content.
   */
  async supersede(
    actor: RequisitionActor,
    id: string,
    dto: SupersedeRecruitmentRequisitionDto,
  ) {
    const { intent_id, ...body } = dto;
    const row = await runRecruitmentIntent(
      this.prisma,
      actor,
      {
        intentId: intent_id,
        operation: 'requisition.supersede',
        payload: body,
        requisitionId: id,
      },
      async (tx) => {
        const prior = await reloadScoped(tx, actor, id);
        const content = mergeContent(contentOf(prior), body);
        assertCompensationOrder(content);
        const policy = await approvedPolicyVersion(
          tx,
          actor.tenantId,
          prior.organization_id,
        );
        const successor = await supersedePublishedRow(
          tx,
          actor,
          prior,
          content,
          policy,
        );
        await auditRecruitmentRow(this.audit, tx, actor, 'UPDATE', prior);
        await auditRecruitmentRow(this.audit, tx, actor, 'CREATE', successor);
        return successor;
      },
    );
    return projectRequisition(row);
  }
}
