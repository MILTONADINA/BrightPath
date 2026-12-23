// API-PAGE-AC-002, the boarding reconciliation list: a resume row that is no
// longer in the caller's set must not read as the end of its source. The Prisma
// double is wrapped as PrismaService wraps itself; no database.
import { BadRequestException } from '@nestjs/common';
import { BOARDING_DORMITORY_CAPABILITY } from '../common/capabilities/boarding.capabilities';
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import {
  type FakeRow,
  fakeTable,
} from '../common/testing/scoped-cursor-fake.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  encodeReconciliationCursor,
  listReconciliationItems,
  type ReconciliationPosition,
} from './boarding-reconciliation-items.helper';

const TENANT = 'tenant-a';
const SCHOOL = 'school-1';
const DORM = 'dorm-1';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const id = (n: number) =>
  `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const UNKNOWN = '99999999-9999-4999-8999-999999999999';
const at = (day: number) => new Date(Date.UTC(2026, 10, day));

const observation = (n: number, learner: string): FakeRow => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: learner,
  uncertain: true,
  location: 'Hall A',
  physical_state: 'PRESENT',
  observed_at: at(n),
  observed_by: 'staff',
  created_at: at(n),
});

const leave = (n: number, learner: string): FakeRow => ({
  id: id(n),
  tenant_id: TENANT,
  student_id: learner,
  status: 'departed',
  leave_end: at(n),
  sign_out_time: at(1),
  sign_out_by: 'staff',
  sign_in_time: null,
  sign_in_by: null,
  students: { organization_id: SCHOOL },
});

/** Both learners start placed; `move` takes one out of the caller's set. */
function world(observations: FakeRow[], leaves: FakeRow[]) {
  const placed = new Set(['learner-x', 'learner-y']);
  const seen = fakeTable(observations);
  const exeats = fakeTable(leaves);
  // The fake models flat filters only: drop the date and relation filters.
  const flat = (where: Record<string, unknown>) => {
    const { leave_end: _end, students: _school, ...rest } = where;
    return rest;
  };
  const prisma = applyCallerCursorScope({
    boarding_placement_assignments: {
      findMany: async () => [
        {
          dormitory_id: DORM,
          organization_id: SCHOOL,
          capability: BOARDING_DORMITORY_CAPABILITY.OCCUPANCY,
        },
      ],
    },
    boarding_welfare_assignments: { findMany: async () => [] },
    dormitories: {
      findMany: async () => [{ id: DORM, organization_id: SCHOOL }],
    },
    bed_allocations: {
      findMany: async () =>
        [...placed].map((student_id) => ({ student_id, dormitory_id: DORM })),
    },
    boarding_occupancy_observations: {
      findMany: seen.findMany,
      // The cursor lookup is the `AND` shape; the other call asks for the
      // certain counterpart of an item, and there is none here.
      findFirst: async (args: { where: Record<string, unknown> }) =>
        'AND' in args.where ? seen.findFirst(args) : null,
    },
    boarding_return_discrepancies: fakeTable([]),
    exeat_requests: {
      findMany: async (args: { where: Record<string, unknown> }) =>
        'students' in args.where && !('leave_end' in args.where)
          ? leaves
          : exeats.findMany({ ...args, where: flat(args.where) }),
      findFirst: async (args: {
        where: { AND: Record<string, unknown>[] };
      }) => {
        const [where, anchor] = args.where.AND;
        return exeats.findFirst({ where: { AND: [flat(where), anchor] } });
      },
    },
    boarding_departures: { findMany: async () => [] },
    boarding_reconciliation_resolutions: { findMany: async () => [] },
  }) as never as PrismaService;
  return {
    move: (learner: string) => placed.delete(learner),
    list: (after?: string) =>
      listReconciliationItems(
        prisma,
        TENANT,
        'actor',
        { limit: 1, after },
        SCOPE,
      ),
  };
}

const after = (
  source: ReconciliationPosition['source'],
  rowId: string,
  exclusive: boolean,
) => encodeReconciliationCursor({ source, id: rowId, exclusive });

const ids = (list: ReadonlyArray<{ id: string }>) => list.map((r) => r.id);

describe('API-PAGE-AC-002: a reconciliation resume row that left the set', () => {
  it('occupancy observations: refused, never read as the end of the source', async () => {
    const api = world(
      [observation(1, 'learner-x'), observation(2, 'learner-y')],
      [],
    );
    const first = await api.list();
    expect(ids(first.data)).toEqual([id(1)]);
    api.move('learner-x');
    // The first page's cursor names learner-y's row, which is still listed.
    expect(ids((await api.list(first.meta.nextCursor!)).data)).toEqual([id(2)]);

    // A cursor on learner-x's row is what a page ending there hands back.
    await expect(
      api.list(after('OCCUPANCY_OBSERVATION', id(1), true)),
    ).rejects.toThrow(new BadRequestException('Invalid pagination cursor'));
    // Restarting from the first page finds what remains.
    expect(ids((await api.list()).data)).toEqual([id(2)]);
  });

  it('overdue returns: refused, never an empty last page', async () => {
    const api = world([], [leave(1, 'learner-x'), leave(2, 'learner-y')]);
    const first = await api.list();
    expect(ids(first.data)).toEqual([id(1)]);
    api.move('learner-y');

    // The first page's cursor names learner-y's leave: the first unseen row.
    await expect(api.list(first.meta.nextCursor!)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('an id that names no row is refused the same way', async () => {
    const api = world([observation(1, 'learner-x')], []);
    await expect(
      api.list(after('OCCUPANCY_OBSERVATION', UNKNOWN, true)),
    ).rejects.toThrow(new BadRequestException('Invalid pagination cursor'));
  });
});
