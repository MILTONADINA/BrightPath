import type { PrismaService } from '../../prisma/prisma.service';
import type { RecordChoiceDto, RecordChoiceKind } from './record-choices.dto';

export interface ChoiceScope {
  tenantId: string;
  schoolId: string;
  cursor?: string;
  q?: string;
  ids?: string[];
  take: number;
}

type Read = (
  prisma: PrismaService,
  scope: ChoiceScope,
) => Promise<RecordChoiceDto[]>;

const byId = { id: 'asc' as const };

/** Keyset and asked rows: they only narrow the scope above them. */
const narrowed = ({ cursor, ids }: ChoiceScope) =>
  cursor || ids
    ? { id: { ...(cursor ? { gt: cursor } : {}), ...(ids ? { in: ids } : {}) } }
    : {};

/** Each word, up to five, ignoring case. */
const words = (q?: string) =>
  (q ?? '').split(/\s+/).filter(Boolean).slice(0, 5);

const has = (word: string) => ({
  contains: word,
  mode: 'insensitive' as const,
});

// Not an `OR:` key at this indent: the error-code census reads one as a reason.
const personNamed = (word: string) => {
  const either = [{ first_name: has(word) }, { last_name: has(word) }];
  return { OR: either };
};

const titled = (q?: string) => ({
  AND: words(q).map((word) => ({ name: has(word) })),
});

const named = (id: string, ...parts: (string | null | undefined)[]) => ({
  id,
  display_name: parts.filter(Boolean).join(' ').trim() || 'Unnamed',
  position: null as string | null,
});

/**
 * SR-011, FR-020: id, name and position only. Sports teams carry no school
 * column: the tenant is their scope. A subject a school's own subject version
 * wrote is that school's; the others are the tenant's.
 */
export const RECORD_CHOICE_READS: Readonly<Record<RecordChoiceKind, Read>> = {
  async staff(prisma, scope) {
    const rows = await prisma.staff.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        deleted_at: null,
        ...narrowed(scope),
        AND: words(scope.q).map((word) => ({ users: personNamed(word) })),
      },
      select: {
        id: true,
        designation: true,
        users: { select: { first_name: true, last_name: true } },
      },
      orderBy: byId,
      take: scope.take,
    });
    return rows.map((row) => ({
      ...named(row.id, row.users.first_name, row.users.last_name),
      position: row.designation,
    }));
  },
  async learner(prisma, scope) {
    const rows = await prisma.students.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        deleted_at: null,
        ...narrowed(scope),
        AND: words(scope.q).map(personNamed),
      },
      select: { id: true, first_name: true, last_name: true },
      orderBy: byId,
      take: scope.take,
    });
    return rows.map((row) => named(row.id, row.first_name, row.last_name));
  },
  async department(prisma, scope) {
    const rows = await prisma.departments.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        is_active: true,
        ...narrowed(scope),
        ...titled(scope.q),
      },
      select: { id: true, name: true },
      orderBy: byId,
      take: scope.take,
    });
    return rows.map((row) => named(row.id, row.name));
  },
  async subject(prisma, scope) {
    const rows = await prisma.subjects.findMany({
      where: {
        tenant_id: scope.tenantId,
        is_active: true,
        OR: [
          { source_organization_id: null },
          { source_organization_id: scope.schoolId },
        ],
        ...narrowed(scope),
        ...titled(scope.q),
      },
      select: { id: true, name: true },
      orderBy: byId,
      take: scope.take,
    });
    return rows.map((row) => named(row.id, row.name));
  },
  async team(prisma, scope) {
    const rows = await prisma.sports_teams.findMany({
      where: {
        tenant_id: scope.tenantId,
        is_active: true,
        ...narrowed(scope),
        ...titled(scope.q),
      },
      select: { id: true, name: true },
      orderBy: byId,
      take: scope.take,
    });
    return rows.map((row) => named(row.id, row.name));
  },
};
