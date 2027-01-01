/**
 * What a draft names, read from the school's own rows. Nobody drafts or
 * publishes a record about themselves, and a second live record of one subject
 * is refused. The same reads run at draft and again at publication.
 */
import {
  ForbiddenException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import type { RecordFamily } from './records.families';

export interface RecordContext {
  tenantId: string;
  organizationId: string;
  userId: string;
}

export interface RecordFields {
  staff_id?: string;
  programme_key?: string;
  effective_from?: string;
  effective_to?: string;
  provider_code?: string;
  admitted_from?: string;
  student_id?: string;
  course_key?: string;
  passed?: boolean;
  course_version_id?: string;
  rule_version?: number;
}

export interface ResolvedRecord {
  subjectParts: (string | number)[];
  subjectName: string;
  content: Record<string, string | number | boolean>;
}

const logger = new Logger('UniversityRecords');

function missing(field: string): never {
  throw new UnprocessableEntityException({
    code: ErrorCode.VALIDATION_FAILED,
    message: `${field} is required for this record`,
  });
}

function ownCase(): never {
  logger.warn('record denied: own case');
  throw new ForbiddenException({
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: 'Nobody records or approves their own case',
  });
}

export const need = <T>(value: T | undefined | null, field: string): T =>
  value === undefined || value === null || value === ''
    ? missing(field)
    : value;

const leafOf = (ctx: RecordContext) => ({
  tenant_id: ctx.tenantId,
  organization_id: ctx.organizationId,
});

async function learner(
  tx: Prisma.TransactionClient,
  ctx: RecordContext,
  id: string,
) {
  const student = await tx.students.findFirst({
    where: { ...leafOf(ctx), id, deleted_at: null },
    select: { admission_number: true, profile_id: true },
  });
  if (!student) throw new NotFoundException('Not found');
  if (student.profile_id === ctx.userId) ownCase();
  return student;
}

async function courseExists(
  tx: Prisma.TransactionClient,
  ctx: RecordContext,
  courseKey: string,
) {
  const course = await tx.tertiary_course_versions.findFirst({
    where: { ...leafOf(ctx), course_key: courseKey },
    select: { id: true },
  });
  if (!course) throw new NotFoundException('Not found');
}

type Resolver = (
  tx: Prisma.TransactionClient,
  ctx: RecordContext,
  fields: RecordFields,
) => Promise<ResolvedRecord>;

const lecturerQualification: Resolver = async (tx, ctx, fields) => {
  const staffId = need(fields.staff_id, 'staff_id');
  const programme = need(fields.programme_key, 'programme_key');
  const from = need(fields.effective_from, 'effective_from');
  const to = fields.effective_to;
  if (to && to < from) missing('an effective_to on or after effective_from');
  const staff = await tx.staff.findFirst({
    where: { ...leafOf(ctx), id: staffId, deleted_at: null },
    select: { staff_number: true, user_id: true, profile_id: true },
  });
  const known = await tx.tertiary_programme_versions.findFirst({
    where: { ...leafOf(ctx), programme_key: programme },
    select: { id: true },
  });
  if (!staff || !known) throw new NotFoundException('Not found');
  if (staff.user_id === ctx.userId || staff.profile_id === ctx.userId)
    ownCase();
  return {
    subjectParts: [staffId, programme],
    subjectName: `${staff.staff_number} for ${programme}`,
    content: {
      staff_id: staffId,
      programme_key: programme,
      effective_from: from,
      ...(to ? { effective_to: to } : {}),
    },
  };
};

const deliveryProvider: Resolver = async (tx, ctx, fields) => {
  const code = need(fields.provider_code, 'provider_code');
  const from = need(fields.admitted_from, 'admitted_from');
  const live = await tx.tertiary_delivery_providers.findFirst({
    where: { ...leafOf(ctx), provider_code: code, revoked_at: null },
    select: { id: true },
  });
  if (live) alreadyLive();
  return {
    subjectParts: [code],
    subjectName: code,
    content: { provider_code: code, admitted_from: from },
  };
};

const achievementEvidence: Resolver = async (tx, ctx, fields) => {
  const studentId = need(fields.student_id, 'student_id');
  const courseKey = need(fields.course_key, 'course_key');
  const passed = need(fields.passed, 'passed');
  const student = await learner(tx, ctx, studentId);
  await courseExists(tx, ctx, courseKey);
  return {
    subjectParts: [studentId, courseKey],
    subjectName: `${student.admission_number} in ${courseKey}`,
    content: { student_id: studentId, course_key: courseKey, passed },
  };
};

/** The rule is the exact course version that names the prerequisite. */
const prerequisiteWaiver: Resolver = async (tx, ctx, fields) => {
  const studentId = need(fields.student_id, 'student_id');
  const versionId = need(fields.course_version_id, 'course_version_id');
  const courseKey = need(fields.course_key, 'course_key');
  const student = await learner(tx, ctx, studentId);
  const requiring = await tx.tertiary_course_versions.findFirst({
    where: { ...leafOf(ctx), id: versionId },
    select: { course_key: true, version: true, prerequisites: true },
  });
  if (!requiring || !requiring.prerequisites.includes(courseKey))
    throw new NotFoundException('Not found');
  const live = await tx.tertiary_prerequisite_waivers.findFirst({
    where: {
      ...leafOf(ctx),
      student_id: studentId,
      course_key: courseKey,
      rule_version: requiring.version,
      withdrawn_at: null,
    },
    select: { id: true },
  });
  if (live) alreadyLive();
  return {
    subjectParts: [studentId, courseKey, requiring.version],
    subjectName: `${student.admission_number}: ${courseKey} for ${requiring.course_key}`,
    content: {
      student_id: studentId,
      course_key: courseKey,
      course_version_id: versionId,
      rule_version: requiring.version,
    },
  };
};

function alreadyLive(): never {
  throw new UnprocessableEntityException({
    code: ErrorCode.VALIDATION_FAILED,
    message: 'A live record of this subject exists; withdraw it first',
  });
}

export const RECORD_RESOLVERS: Record<RecordFamily, Resolver> = {
  lecturer_qualification: lecturerQualification,
  delivery_provider: deliveryProvider,
  achievement_evidence: achievementEvidence,
  prerequisite_waiver: prerequisiteWaiver,
};
