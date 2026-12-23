import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  departmentScopeWhere,
  type DepartmentLeafScope,
} from './department-scope.helper';

/** More head or delegation rows than this are not examined, so none moves. */
const ROW_BOUND = 500;

type MoveClient = Pick<
  Prisma.TransactionClient,
  'staff' | 'staff_departments' | 'hod_assignments' | 'department_delegations'
>;

/**
 * Feature 30 FR-073: a department moves to another school only when nothing
 * it carries stays behind at a sibling school: its head, members, staff
 * records naming it, head assignments and delegations must all be people of
 * the school it moves to. Runs on the write's own transaction.
 */
export async function assertDepartmentMovable(
  tx: MoveClient,
  tenantId: string,
  departmentId: string,
  toSchool: string,
  head: string | null | undefined,
): Promise<void> {
  const elsewhere = { not: toSchool };
  const owned = { tenant_id: tenantId, department_id: departmentId };
  const [members, named, heads, delegations, headThere] = await Promise.all([
    tx.staff_departments.count({
      where: {
        ...owned,
        left_at: null,
        staff: { is: { organization_id: elsewhere } },
      },
    }),
    tx.staff.count({
      where: {
        tenant_id: tenantId,
        department: departmentId,
        deleted_at: null,
        organization_id: elsewhere,
      },
    }),
    tx.hod_assignments.findMany({
      where: owned,
      select: { user_id: true },
      take: ROW_BOUND + 1,
    }),
    tx.department_delegations.findMany({
      where: owned,
      select: { delegator_id: true, delegate_id: true },
      take: ROW_BOUND + 1,
    }),
    head
      ? tx.staff.findFirst({
          where: {
            id: head,
            tenant_id: tenantId,
            organization_id: toSchool,
          },
          select: { id: true },
        })
      : null,
  ]);
  const people = [
    ...new Set([
      ...heads.map((row) => row.user_id),
      ...delegations.flatMap((row) => [row.delegator_id, row.delegate_id]),
    ]),
  ];
  const there = people.length
    ? await tx.staff.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: toSchool,
          deleted_at: null,
          user_id: { in: people },
        },
        select: { user_id: true },
        take: people.length,
      })
    : [];
  if (
    members > 0 ||
    named > 0 ||
    (head && !headThere) ||
    heads.length > ROW_BOUND ||
    delegations.length > ROW_BOUND ||
    there.length < people.length
  ) {
    throw new ConflictException(
      'Cannot move department: its head, staff, head assignments or ' +
        'delegations belong to the school it is leaving. Remove or reassign ' +
        'them first.',
    );
  }
}

/**
 * The move check on the write's transaction: the department row is locked
 * first, so a child added meanwhile waits (its foreign key shares the lock),
 * and the head that stays is read from the locked row.
 */
export async function lockAndAssertMovable(
  tx: Prisma.TransactionClient,
  id: string,
  scope: DepartmentLeafScope,
  data: { school_id?: string; head_of_department_id?: string | null },
): Promise<void> {
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM public.departments
    WHERE id = ${id}::uuid AND tenant_id = ${scope.tenantId}::uuid
    FOR UPDATE
  `);
  const current = await tx.departments.findFirst({
    where: { id, ...departmentScopeWhere(scope) },
    select: { head_of_department_id: true },
  });
  await assertDepartmentMovable(
    tx,
    scope.tenantId,
    id,
    data.school_id as string,
    data.head_of_department_id !== undefined
      ? data.head_of_department_id
      : current?.head_of_department_id,
  );
}
