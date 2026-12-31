/**
 * Feature 06 FR-017 and FR-019 (J088, J104): two people, dated stays, and the
 * live stored grant that opens housing. The store evaluates each WHERE, so a
 * dropped tenant, school or window predicate lets a foreign row through.
 */
import { randomUUID } from 'node:crypto';
import { ExecutionContext, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAccommodationModule } from './tertiary-accommodation.module';
import {
  HOUSING_APPROVE,
  HOUSING_DRAFT,
  HOUSING_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { StoredExamGrants } from './stored-exam-grants';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryHostelChangesService } from './tertiary-hostel-changes.service';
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
  seen,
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
    const { approvals, hostel, stay, store } = await world();
    expect(hostel.awaiting_approval).toBe(true);
    await expect(stay(1, '2026-01-10', '2026-02-10')).rejects.toThrow(
      'The hostel is not approved yet.',
    );
    await expect(
      approvals.hostel(drafter, hostel.id, seen(store, hostel.id)),
    ).rejects.toThrow('cannot approve it');
    await expect(
      approvals.hostel(approver, hostel.id, seen(store, hostel.id)),
    ).resolves.not.toHaveProperty('awaiting_approval', true);
  });

  it('starts no draft stay, and the drafter cannot approve it', async () => {
    const { approvals, residency, hostel, stay, store } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
    const draft = await stay(1, '2026-01-10', '2026-02-10');
    await expect(
      residency.checkIn(approver, draft.id, { check_in_date: '2026-01-10' }),
    ).rejects.toThrow('The stay is not approved yet.');
    await expect(approvals.allocation(drafter, draft.id, 0)).rejects.toThrow(
      'cannot approve it',
    );
    await approvals.allocation(approver, draft.id, 0);
    await expect(
      residency.checkIn(approver, draft.id, { check_in_date: '2026-01-10' }),
    ).resolves.toMatchObject({ status: 'checked_in' });
  });

  it('refuses an overlapping stay, a full room and a closed hostel', async () => {
    const { approvals, hostel, stay, store } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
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
  });

  it('refuses a stay in a closed hostel', async () => {
    const { approvals, hostels, hostel, stay, store } = await world();
    await hostels.retire(drafter, hostel.id);
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
    await expect(stay(1, '2026-01-10', '2026-02-10')).rejects.toThrow(
      'The hostel is retired.',
    );
  });

  it('gives the last place to one of two concurrent requests', async () => {
    const { approvals, hostel, stay, store } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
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

  function grantStore(rows: Row[], revoked: string[] = []) {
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
    return db;
  }

  function reader(rows: Row[], revoked: string[] = []) {
    const db = grantStore(rows, revoked);
    return new StoredExamGrants(db as never);
  }

  async function allocationRoute() {
    const { store, room, approvals, hostel } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
    const rows: Row[] = [];
    const session = { elevated: true, support: false, label: false };
    const moduleRef = await Test.createTestingModule({
      imports: [TertiaryAccommodationModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ ...store.client, ...grantStore(rows) })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{ user: object }>();
          req.user = {
            sub: ACTOR,
            tenant_id: TENANT,
            role: session.label ? 'teacher' : undefined,
            impersonationSessionId: session.support ? 'support' : undefined,
          };
          attachSnapshot(req, {
            subjectId: ACTOR,
            tenantId: TENANT,
            assurance: session.elevated ? 'aal2' : 'aal1',
            leafSchoolId: null,
            userActive: true,
            tenantActive: true,
            subscriptionActive: true,
            revoked: false,
            capabilities: new Set(),
            takenAt: new Date().toISOString(),
          });
          return true;
        },
      })
      .compile();
    const app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    const server: App = app.getHttpServer();
    const path = '/tertiary/hostel-allocations';
    const allocate = () =>
      request(server)
        .post(path)
        .send({
          room_id: room.id,
          bed_number: 'B1',
          student_program_enrollment_id: enrolment(1),
          stay_starts_on: '2026-01-10',
          stay_ends_on: '2026-02-10',
        });
    return { app, server, path, allocate, rows, session, store };
  }

  const draft = grant({ operations: [HOUSING_DRAFT] });
  it.each<[string, Row[]]>([
    ['no grant', []],
    ['role label', []],
    ['staff membership only', [staff]],
    ['another tenant', [staff, { ...draft, tenant_id: OTHER_TENANT }]],
    ['another school', [staff, { ...draft, organization_id: SIBLING }]],
    ['support', [staff, draft]],
  ])('refuses HTTP allocation: %s', async (reason, grants) => {
    const { app, rows, session, allocate, store } = await allocationRoute();
    try {
      rows.push(...grants);
      session.support = reason === 'support';
      session.label = reason === 'role label';
      await allocate().expect(403);
      expect(store.rows.hostel_allocations).toHaveLength(0);
    } finally {
      await app.close();
    }
  });

  it('retries HTTP allocation after step-up once and refuses self-approval', async () => {
    const { app, rows, session, allocate, store, server, path } =
      await allocationRoute();
    try {
      rows.push(staff, draft);
      session.elevated = false;
      await allocate().expect(403);
      expect(store.rows.hostel_allocations).toHaveLength(0);
      session.elevated = true;
      await allocate().expect(201);
      await allocate().expect(201);
      expect(store.rows.hostel_allocations).toHaveLength(1);
      rows.push(grant({ operations: [HOUSING_APPROVE] }));
      const id = String(store.rows.hostel_allocations[0].id);
      await request(server)
        .post(`${path}/${id}/approve`)
        .send({ version: 0 })
        .expect(403);
      expect(store.rows.hostel_allocations[0].approved_by).toBeFalsy();
    } finally {
      await app.close();
    }
  });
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

  it('gives a draft or approve route nothing under a read or draft grant', async () => {
    const held = (capability: string) =>
      reader([grant({ operations: [capability] })]);
    const draft = 'tertiary.accommodation.draft' as const;
    const approve = 'tertiary.accommodation.approve' as const;
    const read = held('tertiary.accommodation.read');
    for (const wanted of [draft, approve]) {
      await expect(
        read.schoolsWith(TENANT, ACTOR, wanted, true),
      ).resolves.toEqual([]);
    }
    await expect(
      held(draft).schoolsWith(TENANT, ACTOR, approve, true),
    ).resolves.toEqual([]);
  });

  it('asks for the second factor', async () => {
    await expect(
      reader([staff, grant()]).schoolsWith(TENANT, ACTOR, HOUSING_READ, false),
    ).rejects.toThrow('second factor');
  });
});

describe('FR-019 an approved hostel changes only by two people (J088)', () => {
  const EDITOR = {
    ...drafter,
    actorId: '30000000-0000-4000-8000-000000000003',
  };

  async function approvedWorld() {
    const made = await world(2);
    await made.approvals.hostel(
      approver,
      made.hostel.id,
      seen(made.store, made.hostel.id),
    );
    const changes = new TertiaryHostelChangesService(
      made.store.client as never,
    );
    const rooms = new TertiaryHostelRoomsService(made.store.client as never);
    return { ...made, changes, rooms };
  }

  it('excludes everybody who edited a draft from approving it', async () => {
    const { approvals, hostels, hostel, store } = await world();
    await hostels.amend(EDITOR, hostel.id, { location: 'East' });
    await expect(
      approvals.hostel(EDITOR, hostel.id, seen(store, hostel.id)),
    ).rejects.toThrow('cannot approve it');
    await expect(
      approvals.hostel(drafter, hostel.id, seen(store, hostel.id)),
    ).rejects.toThrow('cannot approve it');
    await expect(
      approvals.hostel(approver, hostel.id, seen(store, hostel.id)),
    ).resolves.toBeDefined();
  });

  it('refuses every direct change to an approved hostel', async () => {
    const { hostels, rooms, hostel, room } = await approvedWorld();
    const direct = [
      () => hostels.amend(drafter, hostel.id, { location: 'East' }),
      () => hostels.retire(drafter, hostel.id),
      () => rooms.add(drafter, hostel.id, { room_number: '2', capacity: 1 }),
      () => rooms.close(drafter, hostel.id, room.id),
    ];
    for (const call of direct) {
      await expect(call()).rejects.toThrow('propose the change');
    }
  });

  it('keeps the approved version until a different person decides', async () => {
    const { changes, store, hostel } = await approvedWorld();
    const change = await changes.propose(drafter, hostel.id, {
      kind: 'room_add',
      room_number: '2',
      capacity: 1,
    });
    expect(store.rows.hostel_rooms).toHaveLength(1);
    await expect(
      changes.decide(drafter, change.id, true, change.version),
    ).rejects.toThrow('cannot approve it');
    await expect(
      changes.propose(EDITOR, hostel.id, {
        kind: 'room_add',
        room_number: '2',
        capacity: 3,
      }),
    ).rejects.toThrow('already waiting');
    await changes.decide(approver, change.id, true, change.version);
    expect(store.rows.hostel_rooms).toHaveLength(2);
    await expect(
      changes.decide(approver, change.id, true, change.version),
    ).rejects.toThrow('already decided');
  });

  it('refuses a proposal made on an outdated hostel', async () => {
    const { changes, hostel } = await approvedWorld();
    const first = await changes.propose(drafter, hostel.id, {
      kind: 'amend',
      location: 'East',
    });
    const second = await changes.propose(drafter, hostel.id, {
      kind: 'retire',
    });
    await changes.decide(approver, first.id, true, first.version);
    await expect(
      changes.decide(approver, second.id, true, second.version),
    ).rejects.toThrow('has changed since');
  });

  it('will not close a hostel or room with living learners and gives the number', async () => {
    const { changes, approvals, residency, stay, hostel, room } =
      await approvedWorld();
    const draft = await stay(1, '2026-01-10', '2026-02-10');
    await approvals.allocation(approver, draft.id, 0);
    await residency.checkIn(approver, draft.id, {
      check_in_date: '2026-01-10',
    });
    for (const dto of [
      { kind: 'retire' as const },
      { kind: 'room_close' as const, room_id: room.id },
    ]) {
      const change = await changes.propose(drafter, hostel.id, dto);
      await expect(
        changes.decide(approver, change.id, true, change.version),
      ).rejects.toThrow('still has 1 ');
    }
  });
});

describe('FR-019 authors and the reviewed version (J088, J104)', () => {
  const EDITOR = {
    ...drafter,
    actorId: '30000000-0000-4000-8000-000000000003',
  };

  it('keeps the drafter of an older draft excluded after another edits it', async () => {
    const { approvals, hostels, hostel, store } = await world();
    store.rows.hostel_authors.length = 0;
    await hostels.amend(EDITOR, hostel.id, { location: 'East' });
    const version = seen(store, hostel.id);
    for (const author of [drafter, EDITOR]) {
      await expect(
        approvals.hostel(author, hostel.id, version),
      ).rejects.toThrow('cannot approve it');
    }
    await expect(
      approvals.hostel(approver, hostel.id, version),
    ).resolves.toBeDefined();
  });

  it('refuses an approval of a draft that changed after it was read', async () => {
    const { approvals, hostels, hostel, store } = await world();
    const read = seen(store, hostel.id);
    await hostels.amend(drafter, hostel.id, { location: 'East' });
    await expect(approvals.hostel(approver, hostel.id, read)).rejects.toThrow(
      'changed since you opened it',
    );
  });

  it('refuses a stay or change approval naming another version', async () => {
    const { approvals, hostel, stay, store } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
    const draft = await stay(1, '2026-01-10', '2026-02-10');
    await expect(approvals.allocation(approver, draft.id, 7)).rejects.toThrow(
      'changed since you opened it',
    );
    const changes = new TertiaryHostelChangesService(store.client as never);
    const change = await changes.propose(drafter, hostel.id, {
      kind: 'amend',
      location: '',
    });
    expect(change.summary).toBe('location: cleared');
    await expect(
      changes.decide(approver, change.id, true, change.version + 1),
    ).rejects.toThrow('changed since you opened it');
  });

  it('shows everything a new room would be and refuses foreign fields', async () => {
    const { approvals, hostel, store } = await world();
    await approvals.hostel(approver, hostel.id, seen(store, hostel.id));
    const changes = new TertiaryHostelChangesService(store.client as never);
    const room = await changes.propose(drafter, hostel.id, {
      kind: 'room_add',
      room_number: '2',
      capacity: 1,
      floor: 0,
      block: 'B',
      room_type: 'single',
    });
    expect(room.summary).toBe(
      'add room 2 (1 places), floor: 0, block: B, type: single',
    );
    await expect(
      changes.propose(drafter, hostel.id, { kind: 'retire', capacity: 3 }),
    ).rejects.toThrow('does not belong');
  });
});
