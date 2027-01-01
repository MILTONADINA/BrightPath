import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  DraftCourseOfferingDto,
  PublishCourseOfferingDraftDto,
} from './dto/tertiary-offering-draft.dto';
import { conflict, notFound } from './university-course-writer.helper';
import {
  offeringAct,
  type OfferingActor,
} from './university-offering-act.helper';
import { draftViews } from './university-offering-draft-read.helper';
import {
  assertDraftable,
  assertTargetOpen,
  liveCourseSchool,
  publishOfferingRow,
} from './university-offering-draft-write.helper';

/**
 * Feature 89 FR-021.6, FR-021.7: one person drafts an offering of a published
 * course, another publishes it. Only publishing writes `course_offerings`, so
 * no reader of offerings ever sees a draft.
 */
@Injectable()
export class UniversityOfferingDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(actor: OfferingActor, dto: DraftCourseOfferingDto) {
    const id = await offeringAct(
      this.prisma,
      actor,
      {
        name: 'offering.draft',
        duty: 'tertiary.course_offering.draft',
        organizationId: dto.organization_id,
        intentId: dto.intent_id,
        content: [
          dto.university_course_id,
          dto.academic_year_id,
          dto.semester,
          dto.target_offering_id ?? null,
          dto.expected_revision ?? null,
        ],
      },
      (tx) => this.writeDraft(tx, actor, dto),
    );
    return this.view(actor, dto.organization_id, id);
  }

  private async writeDraft(
    tx: Prisma.TransactionClient,
    actor: OfferingActor,
    dto: DraftCourseOfferingDto,
  ): Promise<string> {
    const { tenantId, userId } = actor;
    const org = dto.organization_id;
    await liveCourseSchool(tx, tenantId, org, dto.university_course_id);
    const target = dto.target_offering_id ?? null;
    if (target) await assertTargetOpen(tx, tenantId, org, target, dto);
    const identity = {
      university_course_id: dto.university_course_id,
      academic_year_id: dto.academic_year_id,
      semester: dto.semester,
    };
    const open = await tx.course_offering_drafts.findFirst({
      where: { tenant_id: tenantId, state: 'draft', ...identity },
    });
    if (open) {
      if (open.organization_id !== org || open.target_offering_id !== target)
        throw conflict('OFFERING_DRAFT_EXISTS', 'Another draft is open');
      if (open.revision !== dto.expected_revision)
        throw conflict('STALE_OFFERING_DRAFT', 'The draft changed since read');
      await tx.course_offering_drafts.update({
        where: { id: open.id, tenant_id: tenantId, state: 'draft' },
        data: {
          revision: open.revision + 1,
          editor_ids: [...new Set([...open.editor_ids, userId])],
          updated_at: new Date(),
        },
      });
      await this.audit(tx, actor, org, open.id, 'draft_changed');
      return open.id;
    }
    if (dto.expected_revision !== undefined)
      throw conflict('STALE_OFFERING_DRAFT', 'The draft changed since read');
    await assertDraftable(tx, tenantId, dto, target);
    const row = await tx.course_offering_drafts.create({
      data: {
        ...identity,
        tenant_id: tenantId,
        organization_id: org,
        target_offering_id: target,
        state: 'draft',
        revision: 1,
        editor_ids: [userId],
      },
    });
    await this.audit(tx, actor, org, row.id, 'drafted');
    return row.id;
  }

  async publish(
    actor: OfferingActor,
    draftId: string,
    dto: PublishCourseOfferingDraftDto,
  ) {
    const org = dto.organization_id;
    await offeringAct(
      this.prisma,
      actor,
      {
        name: 'offering.publish',
        duty: 'tertiary.course_offering.publish',
        organizationId: org,
        intentId: dto.intent_id,
        content: [draftId, dto.expected_revision],
      },
      async (tx) => {
        const draft = await tx.course_offering_drafts.findFirst({
          where: {
            id: draftId,
            tenant_id: actor.tenantId,
            organization_id: org,
          },
        });
        if (!draft) throw notFound('Draft');
        if (draft.state !== 'draft')
          throw conflict('OFFERING_DRAFT_NOT_OPEN', 'No open draft');
        if (draft.editor_ids.includes(actor.userId))
          throw new ForbiddenException({
            code: 'OFFERING_PUBLISHER_IS_DRAFTER',
            message: 'A person who wrote or changed a draft cannot publish it',
          });
        if (draft.revision !== dto.expected_revision)
          throw conflict(
            'STALE_OFFERING_DRAFT',
            'The draft changed since read',
          );
        await publishOfferingRow(tx, actor, draft);
        await this.audit(tx, actor, org, draft.id, 'published');
        return draft.id;
      },
    );
    return this.view(actor, org, draftId);
  }

  private async view(actor: OfferingActor, org: string, id: string) {
    const row = await this.prisma.course_offering_drafts.findFirst({
      where: { id, tenant_id: actor.tenantId, organization_id: org },
    });
    if (!row) throw notFound('Draft');
    const [view] = await draftViews(this.prisma, actor.tenantId, actor.userId, [
      row,
    ]);
    return view;
  }

  private audit(
    tx: Prisma.TransactionClient,
    actor: OfferingActor,
    org: string,
    id: string,
    act: 'drafted' | 'draft_changed' | 'published',
  ) {
    return writeAuditWithFact(tx, {
      data: {
        tenant_id: actor.tenantId,
        user_id: actor.userId,
        school_id: org,
        action: `tertiary.course_offering.${act}`,
        resource_type: 'course_offering_draft',
        resource_id: id,
        status: 'success',
      },
    });
  }
}
