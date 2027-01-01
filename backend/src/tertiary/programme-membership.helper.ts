import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { stateConflict, tertiaryClock } from './tertiary-db.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

import { resolvePair, type CaseIdentity } from './programme-identity.helper';

export async function openMembership(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  admission: CaseIdentity,
  learnerRef: string,
  enrolmentId: string,
) {
  const pair = await resolvePair(tx, ctx, admission);
  if (pair.reason !== null) throw stateConflict(pair.reason);
  const { learner, programme } = pair;
  if (learner.id !== learnerRef)
    throw stateConflict('The learner differs from the accepted offer.');
  if (
    learner.profile_id === ctx.actorId ||
    admission.applicant_user_id === ctx.actorId
  )
    throw new ForbiddenException('Another grant holder must enrol you.');
  const scope = scopeWhere(ctx);
  const ids = { student_id: learner.id, program_id: programme.id };
  const active = await tx.student_program_enrollments.findFirst({
    where: { tenant_id: ctx.tenantId, ...ids, status: 'active' },
    select: { id: true },
  });
  if (active)
    throw stateConflict('This learner is already active in this programme.');
  // Legacy course and hostel relations require programs.id. Never alias by code.
  const legacy = await tx.programs.findFirst({
    where: {
      ...scope,
      OR: [{ id: programme.id }, { program_code: programme.code }],
    },
    select: { id: true, program_code: true, is_active: true },
  });
  if (
    legacy &&
    (legacy.id !== programme.id ||
      legacy.program_code !== programme.code ||
      !legacy.is_active)
  )
    throw stateConflict(
      'The programme identity conflicts with an existing record.',
    );
  if (!legacy)
    await tx.programs.create({
      data: {
        ...scope,
        id: programme.id,
        is_active: true,
        program_code: programme.code,
        program_name: programme.name,
        program_type: programme.program_type,
        duration_years: programme.duration_years,
      },
    });
  const start = new Date(
    await resolveTenantLocalDate(tx, ctx.tenantId, tertiaryClock.now()),
  );
  const year = start.getUTCFullYear();
  await tx.student_program_enrollments.create({
    data: {
      tenant_id: ctx.tenantId,
      ...ids,
      tertiary_enrolment_id: enrolmentId,
      start_date: start,
      admission_year: year,
      expected_completion_year:
        year + Math.ceil(Number(programme.duration_years)),
      registration_number: enrolmentId,
      status: 'active',
    },
  });
}

export async function closeMembership(
  tx: Prisma.TransactionClient,
  ctx: TertiaryCtx,
  ref: string,
  end_date: Date,
) {
  if (!isUUID(ref)) return;
  const student = await tx.students.findFirst({
    where: { ...scopeWhere(ctx), id: ref },
    select: { id: true },
  });
  if (!student) return;
  const where = {
    tenant_id: ctx.tenantId,
    student_id: student.id,
    status: 'active',
    tertiary_enrolment_id: { not: null },
  };
  const rows = await tx.student_program_enrollments.findMany({
    where,
    select: { id: true, tertiary_enrolment_id: true },
    take: 2,
  });
  if (rows.length > 1)
    throw stateConflict('A discontinuation must identify one programme.');
  if (rows.length === 1) {
    const id = rows[0].tertiary_enrolment_id;
    if (
      !id ||
      !(await tx.tertiary_enrolments.findFirst({
        where: { ...scopeWhere(ctx), id, learner_ref: ref },
        select: { id: true },
      }))
    )
      throw stateConflict('The enrolment is not in this school.');
    const changed = await tx.student_program_enrollments.updateMany({
      where: { ...where, id: rows[0].id },
      data: { end_date, status: 'withdrawn', updated_at: tertiaryClock.now() },
    });
    if (changed.count !== 1)
      throw stateConflict('The active programme changed. Refresh and retry.');
  }
}
