import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  LocalePolicyHoldPeoplePageDto,
  LocalePolicyHoldPeopleQueryDto,
} from './dto/locale-policy-legal-hold-people.dto';

interface SchoolKey {
  tenantId: string;
  organizationId: string;
}

/**
 * Feature 24 LH-3: the paged pick list of the hold screen. A learner is named
 * by the learner record id, a staff member by the account id; the erasure,
 * rights-case and deletion readers match those. Names only.
 */
export async function holdPeople(
  prisma: PrismaService,
  school: SchoolKey,
  query: LocalePolicyHoldPeopleQueryDto,
): Promise<LocalePolicyHoldPeoplePageDto> {
  const limit = query.limit ?? 50;
  const where = {
    tenant_id: school.tenantId,
    organization_id: school.organizationId,
    deleted_at: null,
    ...(query.after ? { id: { gt: query.after } } : {}),
  };
  const page = { orderBy: { id: 'asc' as const }, take: limit + 1 };
  const rows =
    query.kind === 'learner'
      ? (
          await prisma.students.findMany({
            where,
            select: { id: true, first_name: true, last_name: true },
            ...page,
          })
        ).map((row) => ({
          id: row.id,
          subject_ref: row.id,
          name: `${row.first_name} ${row.last_name}`,
        }))
      : (
          await prisma.staff.findMany({
            where,
            select: {
              id: true,
              user_id: true,
              profiles: { select: { full_name: true } },
            },
            ...page,
          })
        ).map((row) => ({
          id: row.id,
          subject_ref: row.user_id,
          name: row.profiles?.full_name ?? 'Name not recorded',
        }));
  const shown = rows.slice(0, limit);
  return {
    data: shown.map(({ subject_ref, name }) => ({ subject_ref, name })),
    next_cursor: rows.length > limit ? shown[shown.length - 1].id : null,
  };
}

/**
 * LH-4: is the held person the actor? A learner record that links the actor's
 * account counts, whichever of the two references the hold names.
 */
export async function isOwnSubject(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subjectRef: string,
  actorId: string,
): Promise<boolean> {
  if (subjectRef === actorId) return true;
  const own = await tx.students?.findFirst({
    where: { id: subjectRef, tenant_id: tenantId, profile_id: actorId },
    select: { id: true },
  });
  return Boolean(own);
}
