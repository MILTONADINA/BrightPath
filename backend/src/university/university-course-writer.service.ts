import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CreateCourseCatalogueDraftDto,
  EditCourseCatalogueDraftDto,
} from './dto/university-course-catalogue.dto';
import {
  assertCodeFree,
  assertDepartmentStill,
  conflict,
  courseAudit,
  courseFields,
  draftView,
  type CourseActor,
} from './university-course-writer.helper';
import { createDraftTarget } from './university-course-draft-target.helper';
import {
  discardDraft,
  publishDraft,
  retireCourse,
} from './university-course-publication.helper';

/**
 * Feature 88 FR-025: the ONE writer of `university_courses` and its versions.
 * A course row is the current published version; a draft lives only in the
 * version table until a second person publishes it. Every write is one
 * serializable transaction with its audit row.
 */
@Injectable()
export class UniversityCourseWriterService {
  constructor(private readonly prisma: PrismaService) {}

  createDraft(actor: CourseActor, dto: CreateCourseCatalogueDraftDto) {
    return this.write(async (tx) => {
      const prior = await tx.university_course_versions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (
          !actor.schools.includes(prior.organization_id) ||
          prior.editor_ids[0] !== actor.userId ||
          (dto.course_id && dto.course_id !== prior.course_id)
        )
          throw conflict('INTENT_ID_REUSED', 'intent_id was already used');
        return draftView(prior, actor.userId);
      }
      const receipt = await tx.university_course_discards.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
        select: { organization_id: true, author_id: true },
      });
      if (receipt) {
        if (
          receipt.author_id !== actor.userId ||
          !actor.schools.includes(receipt.organization_id)
        )
          throw conflict('INTENT_ID_REUSED', 'intent_id was already used');
        throw conflict(
          'COURSE_DRAFT_DISCARDED',
          'This draft was discarded. Start a new draft.',
        );
      }
      const courseId = dto.course_id ?? randomUUID();
      const target = await createDraftTarget(tx, actor, dto, courseId);
      await assertCodeFree(
        tx,
        actor.tenantId,
        target.organizationId,
        dto.code,
        courseId,
      );
      const row = await tx.university_course_versions.create({
        data: {
          ...courseFields(dto),
          tenant_id: actor.tenantId,
          organization_id: target.organizationId,
          course_id: courseId,
          department_id: target.departmentId,
          version: target.version,
          state: 'draft',
          editor_ids: [actor.userId],
          intent_id: dto.intent_id,
        },
      });
      await courseAudit(
        tx,
        actor,
        'draft_created',
        target.organizationId,
        courseId,
        { version: row.version, code: row.code },
      );
      return draftView(row, actor.userId);
    });
  }

  editDraft(
    actor: CourseActor,
    draftId: string,
    dto: EditCourseCatalogueDraftDto,
  ) {
    return this.write(async (tx) => {
      const draft = await tx.university_course_versions.findFirst({
        where: {
          id: draftId,
          tenant_id: actor.tenantId,
          organization_id: { in: [...actor.schools] },
          state: 'draft',
        },
      });
      if (!draft) throw conflict('COURSE_DRAFT_NOT_OPEN', 'No open draft');
      if (draft.revision !== dto.expected_revision)
        throw conflict('STALE_COURSE_DRAFT', 'The draft changed since read');
      await assertDepartmentStill(tx, actor, draft);
      await assertCodeFree(
        tx,
        actor.tenantId,
        draft.organization_id,
        dto.code,
        draft.course_id,
      );
      const row = await tx.university_course_versions.update({
        where: {
          id: draft.id,
          tenant_id: actor.tenantId,
          organization_id: draft.organization_id,
          state: 'draft',
        },
        data: {
          ...courseFields(dto),
          revision: draft.revision + 1,
          editor_ids: [...new Set([...draft.editor_ids, actor.userId])],
          updated_at: new Date(),
        },
      });
      await courseAudit(
        tx,
        actor,
        'draft_edited',
        draft.organization_id,
        draft.course_id,
        { version: row.version, revision: row.revision },
      );
      return draftView(row, actor.userId);
    });
  }

  publish(actor: CourseActor, draftId: string, expectedRevision: number) {
    return this.write((tx) =>
      publishDraft(tx, actor, draftId, expectedRevision),
    );
  }

  discard(actor: CourseActor, draftId: string) {
    return this.write((tx) => discardDraft(tx, actor, draftId));
  }

  retire(actor: CourseActor, courseId: string) {
    return this.write((tx) => retireCourse(tx, actor, courseId));
  }

  private async write<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      )
        throw conflict(
          'COURSE_CHANGED_CONCURRENTLY',
          'The course changed concurrently; re-read and retry',
        );
      throw error;
    }
  }
}
