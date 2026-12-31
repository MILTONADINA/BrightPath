import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AccommodationActor } from './tertiary-accommodation.actor';

type Registration = {
  id: string;
  school: string;
  student: string;
  label: string;
};
// Registrations have no school column. Use the linked live learner and never
// treat an absent learner profile, period or school as tenant-wide access.
export function registrations(
  tx: Prisma.TransactionClient,
  actor: AccommodationActor,
  id?: string,
  after?: string,
) {
  if (!actor.schools.length) throw new NotFoundException();
  return tx.$queryRaw<Registration[]>(Prisma.sql`
 SELECT r.id, s.organization_id AS school, s.id AS student,
 concat(s.first_name,' ',s.last_name,' (',s.admission_number,') • ',p.name,' • ',r.registered_at) AS label
 FROM public.university_exam_registrations r
 JOIN public.students s ON s.id=r.student_id AND s.tenant_id=r.tenant_id
 JOIN public.university_exam_periods p ON p.id=r.exam_period_id AND p.tenant_id=r.tenant_id
 WHERE r.tenant_id=${actor.tenantId}::uuid AND r.status='approved'
 AND s.organization_id IN (${Prisma.join(actor.schools.map((s) => Prisma.sql`${s}::uuid`))})
 AND s.deleted_at IS NULL AND s.profile_id <> ${actor.actorId}::uuid
 ${id ? Prisma.sql`AND r.id=${id}::uuid` : Prisma.empty}
 ${after ? Prisma.sql`AND r.id>${after}::uuid` : Prisma.empty}
 ORDER BY r.id LIMIT 100 ${id ? Prisma.sql`FOR UPDATE OF r, s` : Prisma.empty}`);
}

// Both append-only tables predate school scoping. Bind the private request
// to its original school and student; never adopt an unscoped legacy row.
export async function lockedRegistration(
  tx: Prisma.TransactionClient,
  actor: AccommodationActor,
  id: string,
) {
  const [row] = await registrations(tx, actor, id);
  if (!row) throw new NotFoundException();
  return {
    where: { tenant_id: actor.tenantId, registration_id: row.id },
    prefix: `exam-v1:${row.school}:${row.student}:`,
  };
}

export async function latestRequest(
  tx: Prisma.TransactionClient,
  scope: Awaited<ReturnType<typeof lockedRegistration>>,
) {
  return tx.university_exam_arrangement_requests.findFirst({
    where: { ...scope.where, reason: { startsWith: scope.prefix } },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  });
}
