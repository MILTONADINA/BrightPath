// API-PAGE-AC-002, the lists that paged on a bare row id: one case per query
// shape, through the real list function. The Prisma double evaluates `where`,
// positions a cursor as Prisma does and is wrapped as PrismaService wraps
// itself; no database.
import { BadRequestException } from '@nestjs/common';
import { listModerationQueue } from '../alumni/alumni-job-moderation-queue.helper';
import { tertiaryCursorArgs } from '../attendance/tertiary-attendance-decisions.helper';
import {
  encodeReconciliationCursor,
  listReconciliationItems,
} from '../boarding/boarding-reconciliation-items.helper';
import { BOARDING_DORMITORY_CAPABILITY } from './capabilities/boarding.capabilities';
import { findPendingGradesPage } from '../hod/hod-pending-grades.helper';
import { MiscEmailWhitelistService } from '../misc/misc-email-whitelist.service';
import { cursorArgs } from '../onboarding/onboarding-list-page.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ProcessingRestrictionService } from '../privacy-rights/processing-restriction.service';
import { RecruitmentOfferReadsService } from '../recruitment/recruitment-offer-reads.service';
import { fetchActiveSessionPage } from '../security/security-session-page.helper';
import { studentRecordPageArgs } from '../students/students-record-page.helper';
import { keysetPage } from '../tertiary/tertiary-db.helper';
import { readRegistrationPage } from '../tertiary/tertiary-graduation-read-query.helper';
import { applyCallerCursorScope } from './keyset-cursor-scope.helper';
import {
  type FakeRow,
  fakeTable,
} from './testing/scoped-cursor-fake.spec-helper';

const id = (n: number) =>
  `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
// Sorts before every own id, so an id-ordered list would leak behind it.
const FOREIGN = 'aaaaaaaa-0000-4000-7000-000000000001';
const UNKNOWN = '99999999-9999-4999-8999-999999999999';
const at = (day: number) => new Date(Date.UTC(2026, 10, day));

/** Three own rows, newest first, and one foreign row between the first two. */
function rows(own: Record<string, unknown>): FakeRow[] {
  const row = (rowId: string, day: number) => ({
    ...own,
    id: rowId,
    created_at: at(day),
    last_active_at: at(day),
  });
  return [
    row(id(1), 9),
    { ...row(FOREIGN, 8), tenant_id: 'tenant-b' },
    row(id(2), 7),
    row(id(3), 5),
  ];
}

function wrapped<T extends object>(tables: T): PrismaService {
  return applyCallerCursorScope(tables) as never;
}

const ids = (list: ReadonlyArray<{ id: string }>) => list.map((r) => r.id);

/** Both ids are refused alike: an empty page would read as the list's end. */
async function refusesBoth(page: (cursor: string) => Promise<unknown>) {
  const refused = new BadRequestException('Invalid pagination cursor');
  await expect(page(FOREIGN)).rejects.toThrow(refused);
  await expect(page(UNKNOWN)).rejects.toThrow(refused);
}

describe('API-PAGE-AC-002: a foreign id and an unknown id answer alike', () => {
  it('inline cursor (active sessions)', async () => {
    const prisma = wrapped({
      profiles: { findFirst: async () => ({ id: 'user' }) },
      user_sessions: fakeTable(
        rows({
          user_id: 'user',
          tenant_id: 'tenant-a',
          is_active: true,
          ended_at: null,
        }),
      ),
    });
    const page = (cursor: string) =>
      fetchActiveSessionPage(prisma, 'user', 'tenant-a', { cursor });
    await refusesBoth(page);
  });

  it.each([
    ['tertiaryCursorArgs', (c: string) => tertiaryCursorArgs(5, c)],
    ['onboarding cursorArgs', (c: string) => cursorArgs({ cursor: c })],
    [
      'studentRecordPageArgs',
      (c: string) => studentRecordPageArgs({ cursor: c }).cursorArgs,
    ],
  ])('shared args builder %s', async (_name, build) => {
    const client = applyCallerCursorScope({
      items: fakeTable(rows({ tenant_id: 'tenant-a' })),
    });
    const page = (cursor: string) =>
      client.items.findMany({
        where: { tenant_id: 'tenant-a' },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...build(cursor),
      });
    await refusesBoth(page);
    expect(ids(await page(id(2)))).toEqual([id(3)]);
  });

  it('shared page runner (tertiary keysetPage)', async () => {
    const client = applyCallerCursorScope({
      items: fakeTable(rows({ tenant_id: 'tenant-a' })),
    });
    const page = (after: string) =>
      keysetPage(
        (window) =>
          client.items.findMany({
            where: { tenant_id: 'tenant-a' },
            ...window,
          }),
        5,
        after,
      );
    await refusesBoth(page);
    expect(ids((await page(id(2))).data)).toEqual([id(3)]);
  });

  it('a list that used an array transaction (email whitelist)', async () => {
    // Prisma refuses a scoped (non-Prisma) promise in `$transaction([...])`.
    const $transaction = jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    );
    const service = new MiscEmailWhitelistService(
      wrapped({
        $transaction,
        profiles: { findUnique: async () => ({ tenant_id: 'tenant-a' }) },
        email_whitelist: fakeTable(
          rows({
            tenant_id: 'tenant-a',
            is_active: true,
            email_pattern: 'a@school.test',
            description: null,
          }),
        ),
      }),
    );
    const page = (after: string) => service.list('user', { after });
    await refusesBoth(page);
    expect(ids((await page(id(2))).data)).toEqual([id(3)]);
    expect($transaction).not.toHaveBeenCalled();
  });
});

const SCHOOL = 'school-1';
const DORM = 'dorm-1';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

const leave = (leaveId: string, day: number) => ({
  id: leaveId,
  tenant_id: 'tenant-a',
  student_id: 'learner',
  status: 'departed',
  leave_end: at(day),
  sign_out_time: at(1),
  sign_out_by: 'staff',
  sign_in_time: null,
  sign_in_by: null,
  students: { organization_id: SCHOOL },
});

/** The reconciliation scan over fakes; `leaves` are the overdue-return source. */
function reconciliation(discrepancies: FakeRow[], leaves: FakeRow[]) {
  const exeats = fakeTable(leaves);
  // The fake models flat filters only: drop the date and relation filters.
  const flat = (where: Record<string, unknown>) => {
    const { leave_end: _end, students: _school, ...rest } = where;
    return rest;
  };
  return wrapped({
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
      findMany: async () => [{ student_id: 'learner', dormitory_id: DORM }],
    },
    boarding_occupancy_observations: fakeTable([]),
    boarding_return_discrepancies: fakeTable(discrepancies),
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
  });
}

const reconcile = (prisma: PrismaService, after: string) =>
  listReconciliationItems(prisma, 'tenant-a', 'actor', { after }, scope);

describe('API-PAGE-AC-002: a list with its own cursor codec', () => {
  it('boarding reconciliation answers a foreign id as an unknown one', async () => {
    const discrepancy = (rowId: string, tenant: string, day: number) => ({
      id: rowId,
      tenant_id: tenant,
      organization_id: SCHOOL,
      exeat_id: 'leave',
      kind: 'DUPLICATE_RETURN',
      observed_at: at(day),
      recorded_by: 'staff',
      status: 'open',
      created_at: at(day),
    });
    const prisma = reconciliation(
      [
        discrepancy(id(1), 'tenant-a', 1),
        discrepancy(FOREIGN, 'tenant-b', 2),
        discrepancy(id(2), 'tenant-a', 3),
        discrepancy(id(3), 'tenant-a', 4),
      ],
      [{ ...leave('leave', 1), status: 'returned' }],
    );
    const page = async (cursor: string) =>
      reconcile(
        prisma,
        encodeReconciliationCursor({
          source: 'RETURN_DISCREPANCY',
          id: cursor,
          exclusive: true,
        }),
      );
    // Refused, not answered empty: empty would read as the end of the source.
    const refused = new BadRequestException('Invalid pagination cursor');
    await expect(page(FOREIGN)).rejects.toThrow(refused);
    await expect(page(UNKNOWN)).rejects.toThrow(refused);
    expect(ids((await page(id(1))).data)).toEqual([id(2), id(3)]);
  });
});

/** The row a caller holds changes workflow state before the next page. */
describe('API-PAGE-AC-002: a re-stated cursor row still positions its list', () => {
  const stays = async (
    table: FakeRow[],
    change: Record<string, unknown>,
    page: (cursor: string) => Promise<string[]>,
  ) => {
    Object.assign(
      table.find((r) => r.id === id(2))!,
      change,
    );
    expect(await page(id(2))).toEqual([id(3)]);
  };

  it('a revoked session (ended_at)', async () => {
    const table = rows({
      user_id: 'user',
      tenant_id: 'tenant-a',
      is_active: true,
      ended_at: null,
    });
    const prisma = wrapped({
      profiles: { findFirst: async () => ({ id: 'user' }) },
      user_sessions: fakeTable(table),
    });
    await stays(table, { is_active: false, ended_at: at(20) }, async (cursor) =>
      ids(
        (await fetchActiveSessionPage(prisma, 'user', 'tenant-a', { cursor }))
          .items,
      ),
    );
  });

  it('a lifted processing restriction (lifted_at)', async () => {
    const table = rows({
      tenant_id: 'tenant-a',
      organization_id: SCHOOL,
      lifted_at: null,
    });
    const service = new ProcessingRestrictionService(
      wrapped({ processing_restrictions: fakeTable(table) }),
    );
    await stays(table, { lifted_at: at(20) }, async (cursor) =>
      ids(
        (
          await service.list(
            { tenantId: 'tenant-a', userId: 'user', scope },
            { active_only: true, cursor },
          )
        ).data,
      ),
    );
  });

  it('a moderated job posting (moderation_state)', async () => {
    const table = rows({
      tenant_id: 'tenant-a',
      organization_id: SCHOOL,
      moderation_state: 'PENDING',
      audience_graduation_years: [],
      audience_programme_ids: [],
      expires_at: at(30),
    }).map((r, index) => ({ ...r, created_at: at(index + 1) }));
    const none = { findMany: async () => [] };
    const deps = {
      prisma: wrapped({
        alumni_job_postings: fakeTable(table),
        alumni_job_destination_validations: none,
        alumni_job_moderation_decisions: none,
        alumni_job_reports: { groupBy: async () => [] },
      }),
      ports: {
        flagEnabled: async () => true,
        hasCapability: async () => true,
      },
    };
    await stays(table, { moderation_state: 'APPROVED' }, async (cursor) =>
      ids(
        (
          await listModerationQueue(
            deps as never,
            { tenantId: 'tenant-a', userId: 'user' },
            { organization_id: SCHOOL, cursor },
          )
        ).items,
      ),
    );
  });

  it('a verified grade (verified_at)', async () => {
    const table = rows({ tenant_id: 'tenant-a', verified_at: null }).map(
      (r, index) => ({ ...r, created_at: at(index + 1) }),
    );
    const prisma = wrapped({ grades: fakeTable(table) });
    await stays(table, { verified_at: at(20) }, async (cursor) =>
      ids(
        await findPendingGradesPage(
          prisma,
          { tenant_id: 'tenant-a', verified_at: null },
          { cursor },
        ),
      ),
    );
  });

  it('a moved recruitment offer (state filter)', async () => {
    const table = rows({
      tenant_id: 'tenant-a',
      organization_id: SCHOOL,
      state: 'ISSUED',
      compensation_min: 1,
      compensation_max: 2,
      start_date: at(1),
      issued_at: at(1),
    }).map((r, index) => ({ ...r, application_id: index, version_no: 1 }));
    const service = new RecruitmentOfferReadsService(
      wrapped({ recruitment_offers: fakeTable(table) }),
    );
    await stays(table, { state: 'ACCEPTED' }, async (cursor) =>
      ids(
        (
          await service.list(
            { tenantId: 'tenant-a', userId: 'user', scope },
            { state: 'ISSUED', after: cursor },
          )
        ).data,
      ),
    );
  });

  it('a moved ceremony registration (state filter)', async () => {
    const table = rows({
      tenant_id: 'tenant-a',
      organization_id: SCHOOL,
      ceremony_id: 'ceremony',
      state: 'registered',
    }).sort((a, b) => a.id.localeCompare(b.id));
    const none = { findMany: async () => [] };
    const prisma = wrapped({
      tertiary_ceremony_registrations: fakeTable(table),
      tertiary_ceremony_registration_events: none,
      tertiary_ceremony_attendance: none,
    });
    await stays(table, { state: 'withdrawn' }, async (cursor) =>
      ids(
        (
          await readRegistrationPage(
            prisma,
            { tenantId: 'tenant-a', organizationId: SCHOOL } as never,
            'ceremony',
            { state: 'registered', after: cursor } as never,
          )
        ).data,
      ),
    );
  });

  it('a returned overdue leave (sign_in_time)', async () => {
    const table = [
      leave(id(1), 1),
      leave(id(2), 2),
      leave(id(3), 3),
    ] as FakeRow[];
    const prisma = reconciliation([], table);
    const after = encodeReconciliationCursor({
      source: 'OVERDUE_RETURN',
      id: id(2),
      exclusive: true,
    });
    Object.assign(table[1], { sign_in_time: at(20) });
    expect(ids((await reconcile(prisma, after)).data)).toEqual([id(3)]);
  });
});
