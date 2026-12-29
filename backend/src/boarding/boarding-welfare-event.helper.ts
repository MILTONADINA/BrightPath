import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';
import {
  hasLearnerWelfareCapability,
  holdsWelfareCapability,
} from './boarding-welfare-capability.helper';
import type {
  ListWelfareEventsQueryDto,
  RecordWelfareEventDto,
} from './dto/boarding-welfare.dto';

/** Page size for the welfare read (API conventions: at most 100). */
const EVENT_SELECT = {
  id: true,
  student_id: true,
  category: true,
  detail: true,
  escalation_status: true,
  recorded_by: true,
  created_at: true,
} as const;

/**
 * Records a welfare support event (BP-BOARDING-WELFARE-001, US-06.9 / FR-009).
 * It runs under the learner row lock, is written with its audit fact in the
 * same transaction, and is replayed by intent. Replay compares the stored
 * learner, category and detail; a different payload under the same intent is
 * INTENT_CONFLICT. The detail is never logged and is not hashed.
 */
export async function recordWelfareEvent(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  input: RecordWelfareEventDto,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const scopeWhere = boardingRecordOrganizationWhere(scope);
  const onDuty = await holdsWelfareCapability(
    prisma,
    tenantId,
    actorId,
    'WELFARE_WRITE',
    scope,
  );
  if (!onDuty) throw welfareCapabilityRequired();
  const student = await prisma.students.findFirst({
    where: { id: input.learner_id, ...boardingStudentWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Learner not found');

  return prisma.$transaction(async (tx) => {
    await lockLiveBoardingStudent(tx, student.id, tenantId);
    const allowed = await hasLearnerWelfareCapability(
      tx,
      tenantId,
      actorId,
      student.id,
      'WELFARE_WRITE',
      scope,
    );
    if (!allowed) throw welfareCapabilityRequired();
    const replay = await tx.boarding_welfare_events.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intent_id, ...scopeWhere },
      select: EVENT_SELECT,
    });
    if (replay) {
      if (
        replay.student_id === student.id &&
        replay.category === input.category &&
        replay.detail === input.detail
      ) {
        return replay;
      }
      throw new ConflictException({
        code: 'INTENT_CONFLICT',
        message: 'Intent id was used for another welfare event',
      });
    }
    const row = await tx.boarding_welfare_events.create({
      data: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
        student_id: student.id,
        intent_id: input.intent_id,
        category: input.category,
        detail: input.detail,
        recorded_by: actorId,
      },
      select: EVENT_SELECT,
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorId,
        action: 'boarding.welfare_event.record',
        resource_type: 'boarding_welfare_event',
        resource_id: row.id,
        changes: {
          student_id: student.id,
          organization_id: student.organization_id,
        },
        status: 'success',
      },
    });
    return row;
  });
}

/**
 * Restricted welfare projection (FR-009, BP-BOARDING-WELFARE-AC-001). The
 * caller needs the WELFARE_READ capability for this learner's placement
 * dormitory. An unknown, out-of-school or foreign-school learner gets the same
 * not-found answer; a learner in scope without the capability gets 403. Every
 * read writes a welfare-read audit fact that records only the count returned.
 */
export async function listWelfareEvents(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  query: ListWelfareEventsQueryDto,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  const student = await prisma.students.findFirst({
    where: { id: query.learner_id, ...boardingStudentWhere(tenantId, scope) },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Learner not found');
  const allowed = await hasLearnerWelfareCapability(
    prisma,
    tenantId,
    actorId,
    student.id,
    'WELFARE_READ',
    scope,
  );
  if (!allowed) throw welfareCapabilityRequired();

  const { limit, cursor, skip } = boardingPageArgs(query);
  const where = {
    tenant_id: tenantId,
    student_id: student.id,
    // FR-011: the learner's own school leaf (the learner was read in scope).
    organization_id: student.organization_id,
  };
  const [rows, total] = await Promise.all([
    prisma.boarding_welfare_events.findMany({
      where,
      select: EVENT_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.boarding_welfare_events.count({ where }),
  ]);
  const page = boardingPage(rows, limit, total);
  await prisma.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: 'boarding.welfare.read',
      resource_type: 'boarding_welfare_event',
      resource_id: student.id,
      changes: { returned: page.data.length },
      status: 'success',
    },
  });
  return page;
}

function welfareCapabilityRequired() {
  return new ForbiddenException('Welfare capability required for this learner');
}
