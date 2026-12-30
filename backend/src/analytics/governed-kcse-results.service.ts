/**
 * Feature 55 GR-09 (audit J116): the product writer of national exam results,
 * entered by a staff member of the school and published by a person it named.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { refusal } from '../release-control/governed/governed.errors';
import {
  REFUSING_SCHOOL_AUTHORITY,
  SCHOOL_RECORD_AUTHORITY,
  SchoolRecordAuthority,
  SchoolScope,
} from '../release-control/governed/governed.ports';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import type { GovernedDb } from '../release-control/governed/governed.stores';
import {
  requireApprover,
  requireDrafter,
  requireReader,
} from '../release-control/governed/school-record-authority';
import type { DraftKcseResultDto } from './dto/governed-kcse-results.dto';
import {
  EXAM_RESULT_FAMILY as FAMILY,
  ExamResultContent,
  examResultKey,
  isExamResultContent,
} from './governed-kcse-rows.helper';
import { storedContent } from '../release-control/governed/governed.content';

/** The learner is current in this school; the subject is the tenant's. */
async function assertSubjectOfResult(
  db: GovernedDb,
  scope: SchoolScope,
  content: Pick<ExamResultContent, 'studentId' | 'subjectId'>,
): Promise<void> {
  const student = await db.students.findFirst({
    where: {
      id: content.studentId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!student) throw refusal('EXAM_RESULT_LEARNER_UNKNOWN');
  const subject = await db.subjects.findFirst({
    where: { id: content.subjectId, tenant_id: scope.tenantId },
    select: { id: true },
  });
  if (!subject) throw refusal('EXAM_RESULT_SUBJECT_UNKNOWN');
}

@Injectable()
export class KcseResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: GovernedRecords,
    @Optional()
    @Inject(SCHOOL_RECORD_AUTHORITY)
    private readonly authority: SchoolRecordAuthority = REFUSING_SCHOOL_AUTHORITY,
  ) {}

  async draft(
    scope: SchoolScope,
    actorId: string,
    intentId: string,
    dto: DraftKcseResultDto,
  ) {
    await requireDrafter(this.authority, scope, actorId, FAMILY);
    await assertSubjectOfResult(this.prisma, scope, dto);
    const content: ExamResultContent = {
      action: dto.action,
      // Stored as the database reports them: lower case.
      studentId: dto.studentId.toLowerCase(),
      subjectId: dto.subjectId.toLowerCase(),
      year: dto.year,
      meanScore: dto.meanScore ?? null,
      grade: dto.grade ?? null,
      points: dto.points ?? null,
      stream: dto.stream ?? null,
    };
    return this.records.draft({
      scope,
      family: FAMILY,
      recordKey: examResultKey(dto.year, dto.studentId, dto.subjectId),
      content: { ...content },
      actorId,
      intentId,
    });
  }

  async publish(
    scope: SchoolScope,
    actorId: string,
    intentId: string,
    draftId: string,
  ) {
    await requireApprover(this.authority, scope, actorId, FAMILY);
    return this.records.publish(
      { scope, family: FAMILY, draftId, actorId, intentId },
      // Re-checked: the learner may have left since the draft was saved.
      (tx, draft) =>
        assertSubjectOfResult(
          tx,
          scope,
          storedContent(draft.content, isExamResultContent),
        ),
      (tx) => requireApprover(this.authority, scope, actorId, FAMILY, tx),
    );
  }

  async list(
    scope: SchoolScope,
    actorId: string,
    query: { limit?: number; after?: string },
  ) {
    await requireReader(this.authority, scope, actorId, FAMILY);
    return this.records.list(scope, FAMILY, query);
  }
}
