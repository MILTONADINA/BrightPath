import type { PrismaService } from '../../prisma/prisma.service';
import type { RecordChoiceDto, RecordChoiceKind } from './record-choices.dto';

export interface ChoiceScope {
  tenantId: string;
  schoolId: string;
  cursor?: string;
  take: number;
}

type Read = (
  prisma: PrismaService,
  scope: ChoiceScope,
) => Promise<RecordChoiceDto[]>;

const page = ({ cursor, take }: ChoiceScope) => ({
  orderBy: { id: 'asc' as const },
  take,
  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
});

const named = (id: string, ...parts: (string | null | undefined)[]) => ({
  id,
  display_name: parts.filter(Boolean).join(' ').trim() || 'Unnamed',
  position: null as string | null,
});

/**
 * SR-011, FR-020: id, name and position only. Subjects and sports teams carry
 * no school column: the tenant is their scope.
 */
export const RECORD_CHOICE_READS: Readonly<Record<RecordChoiceKind, Read>> = {
  async staff(prisma, scope) {
    const rows = await prisma.staff.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        deleted_at: null,
      },
      select: {
        id: true,
        designation: true,
        users: { select: { first_name: true, last_name: true } },
      },
      ...page(scope),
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
      },
      select: { id: true, first_name: true, last_name: true },
      ...page(scope),
    });
    return rows.map((row) => named(row.id, row.first_name, row.last_name));
  },
  async department(prisma, scope) {
    const rows = await prisma.departments.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.schoolId,
        is_active: true,
      },
      select: { id: true, name: true },
      ...page(scope),
    });
    return rows.map((row) => named(row.id, row.name));
  },
  async subject(prisma, scope) {
    const rows = await prisma.subjects.findMany({
      where: { tenant_id: scope.tenantId, is_active: true },
      select: { id: true, name: true },
      ...page(scope),
    });
    return rows.map((row) => named(row.id, row.name));
  },
  async team(prisma, scope) {
    const rows = await prisma.sports_teams.findMany({
      where: { tenant_id: scope.tenantId, is_active: true },
      select: { id: true, name: true },
      ...page(scope),
    });
    return rows.map((row) => named(row.id, row.name));
  },
};
