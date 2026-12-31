/**
 * Feature 06 FR-017 and FR-019 (J088, J104): two people, dated stays, and the
 * live stored grant that opens housing. The store evaluates each WHERE, so a
 * dropped tenant, school or window predicate lets a foreign row through.
 */
import { randomUUID } from 'node:crypto';
import {
  HOUSING_APPROVE,
  HOUSING_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { StoredExamGrants } from './stored-exam-grants';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryResidencyService } from './tertiary-residency.service';
import {
  AccommodationStore,
  ACTOR,
  enrolment,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  TENANT,
} from './tertiary-accommodation.spec-helper';
import type { Row } from '../common/testing/in-memory-where';

const SECOND = '30000000-0000-4000-8000-000000000002';
const drafter = { tenantId: TENANT, actorId: ACTOR, schools: [SCHOOL] };
const approver = { ...drafter, actorId: SECOND };

async function world(capacity = 1) {
  const store = AccommodationStore.seeded();
  const prisma = store.client as never;
  const hostels = new TertiaryHostelsService(prisma);
  const approvals = new TertiaryApprovalsService(prisma);
  const allocations = new TertiaryAllocationsService(prisma);
  const hostel = await hostels.create(drafter, {
    organization_id: SCHOOL,
    hostel_code: 'H1',
    hostel_name: 'North',
  });
  const room = await new TertiaryHostelRoomsService(prisma).add(
    drafter,
    hostel.id,
    { room_number: '1', capacity },
  );
  const stay = (n: number, from: string, to: string, bed = `B${n}`) =>
    allocations.allocate(drafter, {
      room_id: room.id,
      bed_number: bed,
      student_program_enrollment_id: enrolment(n),
      stay_starts_on: from,
      stay_ends_on: to,
    });
  return {
    store,
    hostels,
    approvals,
    allocations,
    residency: new TertiaryResidencyService(prisma),
    hostel,
    room,
    stay,
  };
}

describe('FR-019 two people and dated stays (J088, J104)', () => {
  it('places nobody in a draft hostel and lets only a second person approve', async () => {
    const { approvals, hostel, stay } = await world();
    expect(hostel.awaiting_approval).toBe(true);
    await expect(stay(1, '2026-01-10', '2026-02-10')).rejects.toThrow(
      'The hostel is not approved yet.',
    );
    await expect(approvals.hostel(drafter, hostel.id)).rejects.toThrow(
      'cannot approve it',
    );
    await expect(
      approvals.hostel(approver, hostel.id),
    ).resolves.not.toHaveProperty('awaiting_approval', true);
  });

  it('starts no draft stay, and the drafter cannot approve it', async () => {
    const { approvals, residency, hostel, stay } = await world();
    await approvals.hostel(approver, hostel.id);
    const draft = await stay(1, '2026-01-10', '2026-02-10');
    await expect(
      residency.checkIn(approver, draft.id, { check_in_date: '2026-01-10' }),
    ).rejects.toThrow('The stay is not approved yet.');
    await expect(approvals.allocation(drafter, draft.id)).rejects.toThrow(
      'cannot approve it',
    );
    await approvals.allocation(approver, draft.id);
    await expect(
      residency.checkIn(approver, draft.id, { check_in_date: '2026-01-10' }),
    ).resolves.toMatchObject({ status: 'checked_in' });
  });

  it('refuses an overlapping stay, a full room and a closed hostel', async () => {
    const { approvals, hostels, hostel, stay } = await world();
    await approvals.hostel(approver, hostel.id);
    await stay(1, '2026-01-10', '2026-02-10');
    await expect(stay(1, '2026-02-10', '2026-03-10', 'B9')).rejects.toThrow(
      'already has a stay over some of those days',
    );
    await expect(stay(2, '2026-02-01', '2026-03-10')).rejects.toThrow(
      'The room is full over those days.',
    );
    await expect(stay(2, '2026-03-01', '2026-03-10')).resolves.toBeDefined();
    await expect(stay(3, '2026-05-10', '2026-05-01')).rejects.toThrow(
      'ends before it starts',
    );
    await expect(hostels.retire(approver, hostel.id)).rejects.toThrow();
  });

  it('refuses a stay in a closed hostel', async () => {
    const { approvals, hostels, hostel, stay } = await world();
    await approvals.hostel(approver, hostel.id);
    await hostels.retire(approver, hostel.id);
    await expect(stay(1, '2026-01-10', '2026-02-10')).rejects.toThrow(
      'The hostel is retired.',
    );
  });

  it('gives the last place to one of two concurrent requests', async () => {
    const { approvals, hostel, stay, store } = await world();
    await approvals.hostel(approver, hostel.id);
    const results = await Promise.allSettled([
      stay(1, '2026-01-10', '2026-02-10'),
      stay(2, '2026-01-10', '2026-02-10'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(store.rows.hostel_allocations).toHaveLength(1);
  });
});

/** The filters the grant reader sends; an unknown one fails the test. */
function granted(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key] ?? null;
    if (key === 'AND') return (cond as Row[]).every((c) => granted(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => granted(row, c));
    if (cond === null || typeof cond !== 'object') return value === cond;
    const [[operator, wanted]] = Object.entries(cond as Row);
    if (operator === 'in') return (wanted as unknown[]).includes(value);
    if (operator === 'has') return (value as unknown[]).includes(wanted);
    if (operator === 'isEmpty') return !(value as unknown[]).length === wanted;
    if (operator === 'lte') return (value as Date) <= (wanted as Date);
    if (operator === 'gt')
      return value !== null && (value as Date) > (wanted as Date);
    throw new Error(`Unsupported operator ${operator} on ${key}`);
  });
}

describe('FR-017 the live stored grant opens housing (J088, J104)', () => {
  const NOW = Date.now();
  const DAY = 86_400_000;
  const grant = (over: Row = {}): Row => ({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: ACTOR,
    scope_kind: 'SCHOOL',
    status: 'ACTIVE',
    role: null,
    delegable: false,
    operations: [HOUSING_READ],
    purposes: [],
    mfa_condition: 'REQUIRED',
    effective_from: new Date(NOW - DAY),
    effective_to: null,
    ...over,
  });
  const staff = grant({ role: 'teacher', operations: [] });

  function reader(rows: Row[], revoked: string[] = []) {
    const find = (table: Row[]) => (args: { where: Row; take?: number }) =>
      Promise.resolve(table.filter((r) => granted(r, args.where)));
    const orgs = [SCHOOL, SIBLING].map((id) => ({
      id,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
      parent_id: null,
    }));
    const db = {
      access_grants: { findMany: find(rows) },
      access_grant_revocations: {
        findMany: find(
          revoked.map((grant_id) => ({ tenant_id: TENANT, grant_id })),
        ),
      },
      organizations: {
        findMany: find(orgs),
        findFirst: () => Promise.resolve(orgs[0]),
      },
      profiles: {
        findFirst: () =>
          Promise.resolve({ status: 'active', archived_at: null }),
      },
    };
    return new StoredExamGrants(db as never);
  }
  const ask = (rows: Row[], revoked?: string[], tenant = TENANT) =>
    reader(rows, revoked).schoolsWith(tenant, ACTOR, HOUSING_READ, true);

  it('admits a live grant of the school and nothing else', async () => {
    await expect(ask([staff, grant()])).resolves.toEqual([SCHOOL]);
  });

  it.each([
    ['future', { effective_from: new Date(NOW + DAY) }],
    ['ended', { effective_to: new Date(NOW - 1000) }],
    ['the other grant', { operations: [HOUSING_APPROVE] }],
    ['an exam grant', { operations: ['exam.arrangements.read'] }],
  ])('refuses a %s grant', async (_name, over) => {
    await expect(ask([staff, grant(over)])).resolves.toEqual([]);
  });

  it('refuses a revoked grant, a role label alone and another tenant', async () => {
    const held = grant();
    await expect(ask([staff, held], [held.id as string])).resolves.toEqual([]);
    await expect(ask([staff])).resolves.toEqual([]);
    await expect(ask([staff, grant()], [], OTHER_TENANT)).resolves.toEqual([]);
  });

  it('answers only the school the grant names', async () => {
    const there = { organization_id: SIBLING };
    await expect(
      ask([
        staff,
        grant(there),
        grant({ ...there, role: 'teacher', operations: [] }),
      ]),
    ).resolves.not.toContain(SCHOOL);
  });

  it('asks for the second factor', async () => {
    await expect(
      reader([staff, grant()]).schoolsWith(TENANT, ACTOR, HOUSING_READ, false),
    ).rejects.toThrow('second factor');
  });
});
