import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RegistrationTransitionDto } from './dto/tertiary-registration-transition.dto';
import { TertiaryRegistrationTransitionController } from './tertiary-registration-transition.controller';
import { TertiaryRegistrationSeatController } from './tertiary-registration-seat.controller';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-009 / BP-BLUEPRINT-0508-001: distinct idempotent versioned transitions
 * through the real controller and service. The in-memory Prisma double
 * implements only the calls the transition path makes and rolls the whole state
 * back when a transaction throws, so every refusal can be checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  offerings: Row[];
  semesters: Row[];
  reservations: Row[];
  transitions: Row[];
  aggregates: Row[];
  audit: Row[];
  seq: number;
}

const TENANT = 'tenant-1';
const YEAR = 'year-1';
const STUDENT = 'student-1';
const SCHOOL = 'school-a';
const DAY = 24 * 60 * 60 * 1000;

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && 'in' in (cond as object)) {
      return (cond as { in: unknown[] }).in.includes(row[key]);
    }
    return row[key] === cond;
  });
}

function buildPrisma(state: State) {
  const tx = {
    semesters: {
      findFirst: ({ where }: { where: Row }) =>
        state.semesters.find((s) => matches(s, where)) ?? null,
    },
    course_offerings: {
      findMany: ({ where }: { where: Row }) =>
        state.offerings
          .filter((o) => matches(o, where))
          .map((o) => ({
            id: o.id,
            organization_id: o.organization_id,
            max_enrollment: o.max_enrollment,
            current_enrollment: o.current_enrollment,
          })),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hit = state.offerings.filter((o) => matches(o, where));
        hit.forEach((o) => Object.assign(o, data));
        return { count: hit.length };
      },
    },
    tertiary_course_reservations: {
      findMany: ({ where }: { where: Row }) =>
        state.reservations
          .filter((r) => matches(r, where))
          .sort((a, b) => (a.created_at as number) - (b.created_at as number))
          .map((r) => ({ offering_id: r.offering_id, outcome: r.outcome })),
      groupBy: ({ where }: { where: Row }) => {
        const counts = new Map<string, number>();
        for (const r of state.reservations.filter((x) => matches(x, where))) {
          const key = r.offering_id as string;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
        return [...counts].map(([offering_id, n]) => ({
          offering_id,
          _count: { _all: n },
        }));
      },
      count: ({ where }: { where: Row }) =>
        state.reservations.filter((r) => matches(r, where)).length,
      create: ({ data }: { data: Row }) => {
        const row = {
          id: `res-${state.reservations.length + 1}`,
          outcome: 'reserved',
          created_at: state.seq++,
          ...data,
        };
        state.reservations.push(row);
        return row;
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hit = state.reservations.filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
    },
    tertiary_registration_transitions: {
      findFirst: ({ where }: { where: Row }) =>
        state.transitions.find((t) => matches(t, where)) ?? null,
      count: ({ where }: { where: Row }) =>
        state.transitions.filter((t) => matches(t, where)).length,
      create: ({ data }: { data: Row }) => {
        const row = { id: `tr-${state.transitions.length + 1}`, ...data };
        state.transitions.push(row);
        return row;
      },
    },
    tertiary_registration_aggregates: {
      count: ({ where }: { where: Row }) =>
        state.aggregates.filter((a) => matches(a, where)).length,
    },
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audit.push({ ...data });
        return data;
      },
    },
    $queryRaw: () => Promise.resolve([]),
  };
  return {
    tx,
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => {
      const before = structuredClone(state);
      try {
        return await fn(tx);
      } catch (error) {
        Object.assign(state, before);
        throw error;
      }
    },
  };
}

function offering(id: string, overrides: Row = {}): Row {
  return {
    id,
    tenant_id: TENANT,
    academic_year_id: YEAR,
    semester: 1,
    is_active: true,
    organization_id: SCHOOL,
    max_enrollment: 2,
    current_enrollment: 0,
    ...overrides,
  };
}

function freshState(semesterOverrides: Row = {}): State {
  const now = Date.now();
  return {
    offerings: [
      offering('off-a', { current_enrollment: 1 }),
      offering('off-b'),
    ],
    semesters: [
      {
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date(now - 2 * DAY),
        add_drop_deadline: new Date(now + 30 * DAY),
        ...semesterOverrides,
      },
    ],
    reservations: [
      {
        id: 'res-held',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        aggregate_id: 'agg-0',
        transition_id: null,
        offering_id: 'off-a',
        student_id: STUDENT,
        outcome: 'reserved',
        created_at: 0,
      },
    ],
    transitions: [],
    aggregates: [
      {
        id: 'agg-0',
        tenant_id: TENANT,
        student_id: STUDENT,
        academic_year_id: YEAR,
        semester: 1,
        intent_id: 'commit-0',
      },
    ],
    audit: [],
    seq: 1,
  };
}

const body = (overrides: Record<string, unknown> = {}) => ({
  intent_id: 'correct-1',
  student_id: STUDENT,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 1,
  offering_id: 'off-a',
  target_offering_id: 'off-b',
  capacity_version: 0,
  ...overrides,
});

describe('FR-011 correct transition (BP-BLUEPRINT-0508-CORRECT-001)', () => {
  let controller: TertiaryRegistrationTransitionController;
  let state: State;

  async function build(semesterOverrides: Row = {}): Promise<void> {
    state = freshState(semesterOverrides);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationTransitionController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationTransitionController);
  }

  const correct = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.correctRegistration(
      plainToInstance(RegistrationTransitionDto, body(overrides)),
      request,
    );

  const heldIn = (offeringId: string) =>
    state.reservations.filter(
      (r) => r.offering_id === offeringId && r.outcome === 'reserved',
    ).length;

  beforeEach(() => build());

  it('FR-011 moves a held seat to the replacement offering as one versioned transition with audit', async () => {
    const result = await correct();

    expect(result).toEqual({
      status: 'applied',
      transition_id: `rtx:${STUDENT}:correct:correct-1`,
      kind: 'correct',
      offering_id: 'off-a',
      target_offering_id: 'off-b',
      membership_version: 2,
      late_override: null,
    });
    expect(state.transitions).toHaveLength(1);
    expect(state.transitions[0]).toMatchObject({
      kind: 'correct',
      from_version: 1,
      to_version: 2,
      target_offering_id: 'off-b',
    });
    expect(state.reservations.find((r) => r.id === 'res-held')).toMatchObject({
      outcome: 'dropped',
    });
    expect(heldIn('off-b')).toBe(1);
    expect(state.offerings.find((o) => o.id === 'off-a')).toMatchObject({
      current_enrollment: 0,
    });
    expect(state.offerings.find((o) => o.id === 'off-b')).toMatchObject({
      current_enrollment: 1,
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.registration.correct',
        tenant_id: TENANT,
        user_id: 'user-1',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-011 retry with the same intent returns the same transition identity and writes nothing', async () => {
    const first = await correct();
    const snapshot = JSON.stringify(state);

    const retry = await correct();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a reused intent_id for a different request with no write', async () => {
    await correct();
    const snapshot = JSON.stringify(state);

    await expect(
      correct({ target_offering_id: 'off-c' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a stale base version and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(correct({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_REGISTRATION_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a closed window and writes nothing', async () => {
    await build({ add_drop_deadline: new Date(Date.now() - 3 * DAY) });
    const snapshot = JSON.stringify(state);

    await expect(correct()).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    await expect(correct()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_WINDOW_CLOSED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a full target offering and keeps the held seat', async () => {
    state.offerings.find((o) => o.id === 'off-b')!.max_enrollment = 0;
    const snapshot = JSON.stringify(state);

    await expect(correct()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_FULL' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(heldIn('off-a')).toBe(1);
  });

  it('FR-011 refuses when the target capacity changed since the caller read it', async () => {
    const snapshot = JSON.stringify(state);

    await expect(correct({ capacity_version: 3 })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_CHANGED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a correction when the learner holds no seat in the offering given up', async () => {
    state.reservations[0].outcome = 'dropped';
    const snapshot = JSON.stringify(state);

    await expect(correct()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_SEAT_NOT_HELD' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a correction with no target offering and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      correct({ target_offering_id: undefined }),
    ).rejects.toMatchObject({
      response: { code: 'REGISTRATION_INVALID_TARGET' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 refuses a caller whose role row is scoped to another school', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      correct(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-011 DTO rejects a correction without a capacity version', () => {
    const dto = plainToInstance(
      RegistrationTransitionDto,
      body({ capacity_version: undefined }),
    );
    expect(validateSync(dto).map((e) => e.property)).toContain(
      'capacity_version',
    );
  });
});

describe('FR-012 drop transition (BP-BLUEPRINT-0508-DROP-001)', () => {
  let controller: TertiaryRegistrationTransitionController;
  let state: State;

  beforeEach(async () => {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationTransitionController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationTransitionController);
  });

  // The held seat is on off-a, whose enrolled count is 1 in the fixture.
  const drop = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.dropRegistration(
      plainToInstance(
        RegistrationTransitionDto,
        body({
          intent_id: 'drop-1',
          target_offering_id: undefined,
          capacity_version: 1,
          ...overrides,
        }),
      ),
      request,
    );

  it('FR-012 drops the held seat, keeps its row as history and releases capacity', async () => {
    const result = await drop();

    expect(result).toEqual({
      status: 'applied',
      transition_id: `rtx:${STUDENT}:drop:drop-1`,
      kind: 'drop',
      offering_id: 'off-a',
      target_offering_id: null,
      membership_version: 2,
      late_override: null,
    });
    expect(state.reservations).toHaveLength(1);
    expect(state.reservations[0]).toMatchObject({
      id: 'res-held',
      outcome: 'dropped',
    });
    expect(state.offerings.find((o) => o.id === 'off-a')).toMatchObject({
      current_enrollment: 0,
    });
    expect(state.transitions).toEqual([
      expect.objectContaining({ kind: 'drop', from_version: 1, to_version: 2 }),
    ]);
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.registration.drop',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-012 retry with the same intent returns the same transition identity and writes nothing', async () => {
    const first = await drop();
    const snapshot = JSON.stringify(state);

    const retry = await drop();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-012 refuses a reused intent_id that names a different offering with no write', async () => {
    await drop();
    const snapshot = JSON.stringify(state);

    await expect(drop({ offering_id: 'off-b' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-012 refuses a stale base version and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(drop({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_REGISTRATION_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-012 refuses a closed window and writes nothing', async () => {
    state.semesters[0].add_drop_deadline = new Date(Date.now() - 3 * DAY);
    const snapshot = JSON.stringify(state);

    await expect(drop()).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-012 refuses when the offering changed capacity since the caller read it', async () => {
    const snapshot = JSON.stringify(state);

    await expect(drop({ capacity_version: 0 })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_CHANGED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(state.reservations[0].outcome).toBe('reserved');
  });

  it('FR-012 refuses to drop a seat the learner does not hold and writes nothing', async () => {
    state.reservations[0].outcome = 'withdrawn';
    const snapshot = JSON.stringify(state);

    await expect(drop()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_SEAT_NOT_HELD' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-012 refuses a caller whose role row is scoped to another school', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      drop(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('FR-014 withdraw transition (BP-BLUEPRINT-0508-WITHDRAW-001)', () => {
  let controller: TertiaryRegistrationTransitionController;
  let state: State;

  beforeEach(async () => {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationTransitionController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationTransitionController);
  });

  // The enrolled seat is on off-a, whose enrolled count is 1 in the fixture.
  const withdraw = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.withdrawRegistration(
      plainToInstance(
        RegistrationTransitionDto,
        body({
          intent_id: 'withdraw-1',
          target_offering_id: undefined,
          capacity_version: 1,
          ...overrides,
        }),
      ),
      request,
    );

  it('FR-014 withdraws, keeps the enrolment row as withdrawn history and releases capacity', async () => {
    const result = await withdraw();

    expect(result).toEqual({
      status: 'applied',
      transition_id: `rtx:${STUDENT}:withdraw:withdraw-1`,
      kind: 'withdraw',
      offering_id: 'off-a',
      target_offering_id: null,
      membership_version: 2,
      late_override: null,
    });
    expect(state.reservations).toHaveLength(1);
    expect(state.reservations[0]).toMatchObject({
      id: 'res-held',
      outcome: 'withdrawn',
    });
    expect(state.offerings.find((o) => o.id === 'off-a')).toMatchObject({
      current_enrollment: 0,
    });
    expect(state.transitions).toEqual([
      expect.objectContaining({
        kind: 'withdraw',
        from_version: 1,
        to_version: 2,
      }),
    ]);
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.registration.withdraw',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-014 retry with the same intent returns the same transition identity and writes nothing', async () => {
    const first = await withdraw();
    const snapshot = JSON.stringify(state);

    const retry = await withdraw();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-014 refuses a stale base version and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(withdraw({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_REGISTRATION_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-014 refuses a closed window and writes nothing', async () => {
    state.semesters[0].add_drop_deadline = new Date(Date.now() - 3 * DAY);
    const snapshot = JSON.stringify(state);

    await expect(withdraw()).rejects.toBeInstanceOf(
      UnprocessableEntityException,
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-014 refuses when the offering changed capacity since the caller read it', async () => {
    const snapshot = JSON.stringify(state);

    await expect(withdraw({ capacity_version: 0 })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_CHANGED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(state.reservations[0].outcome).toBe('reserved');
  });

  it('FR-014 refuses a second withdrawal of an already withdrawn seat and keeps the history', async () => {
    await withdraw();
    const snapshot = JSON.stringify(state);

    await expect(
      withdraw({
        intent_id: 'withdraw-2',
        base_version: 2,
        capacity_version: 0,
      }),
    ).rejects.toMatchObject({
      response: { code: 'REGISTRATION_SEAT_NOT_HELD' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(state.reservations).toHaveLength(1);
  });

  it('FR-014 refuses a caller whose role row is scoped to another school', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      withdraw(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('FR-010 add transition (BP-BLUEPRINT-0508-ADD-001)', () => {
  let controller: TertiaryRegistrationSeatController;
  let state: State;

  beforeEach(async () => {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationSeatController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationSeatController);
  });

  // Adds a seat in off-b, which is empty in the fixture (live enrolled count 0).
  const add = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.addRegistration(
      plainToInstance(
        RegistrationTransitionDto,
        body({
          intent_id: 'add-1',
          offering_id: 'off-b',
          target_offering_id: undefined,
          capacity_version: 0,
          ...overrides,
        }),
      ),
      request,
    );

  it('FR-010 adds a seat as a versioned transition and keeps the prior membership', async () => {
    const result = await add();

    expect(result).toEqual({
      status: 'applied',
      transition_id: `rtx:${STUDENT}:add:add-1`,
      kind: 'add',
      offering_id: 'off-b',
      target_offering_id: null,
      membership_version: 2,
      late_override: null,
    });
    expect(state.reservations.find((r) => r.id === 'res-held')).toMatchObject({
      outcome: 'reserved',
    });
    expect(state.reservations).toHaveLength(2);
    expect(state.reservations[1]).toMatchObject({
      offering_id: 'off-b',
      student_id: STUDENT,
      outcome: 'reserved',
      transition_id: 'tr-1',
    });
    expect(state.offerings.find((o) => o.id === 'off-b')).toMatchObject({
      current_enrollment: 1,
    });
    expect(state.transitions).toEqual([
      expect.objectContaining({ kind: 'add', from_version: 1, to_version: 2 }),
    ]);
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.registration.add',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-010 retry with the same intent returns the same transition identity and writes nothing', async () => {
    const first = await add();
    const snapshot = JSON.stringify(state);

    const retry = await add();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a reused intent_id that names a different offering with no write', async () => {
    await add();
    const snapshot = JSON.stringify(state);

    await expect(add({ offering_id: 'off-a' })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a seat the learner already holds with no write', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      add({ offering_id: 'off-a', capacity_version: 1 }),
    ).rejects.toMatchObject({
      response: { code: 'REGISTRATION_ALREADY_RESERVED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a full offering without partial capacity or enrolment effects', async () => {
    state.offerings.find((o) => o.id === 'off-b')!.max_enrollment = 0;
    const snapshot = JSON.stringify(state);

    await expect(add()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_FULL' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a stale base version and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(add({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_REGISTRATION_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a closed window and writes nothing', async () => {
    state.semesters[0].add_drop_deadline = new Date(Date.now() - 3 * DAY);
    const snapshot = JSON.stringify(state);

    await expect(add()).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a concurrent capacity change on the target offering', async () => {
    const snapshot = JSON.stringify(state);

    await expect(add({ capacity_version: 3 })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_CHANGED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-010 refuses a caller whose role row is scoped to another school', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      add(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe('FR-013 swap transition (BP-BLUEPRINT-0508-SWAP-001)', () => {
  let controller: TertiaryRegistrationSeatController;
  let state: State;

  beforeEach(async () => {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationSeatController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationSeatController);
  });

  // Gives up the held seat in off-a for off-b (live enrolled count 0).
  const swap = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.swapRegistration(
      plainToInstance(
        RegistrationTransitionDto,
        body({
          intent_id: 'swap-1',
          offering_id: 'off-a',
          target_offering_id: 'off-b',
          capacity_version: 0,
          ...overrides,
        }),
      ),
      request,
    );

  const heldSeats = () =>
    state.reservations.filter(
      (r) => r.outcome === 'reserved' && r.student_id === STUDENT,
    );

  it('FR-013 swaps the seat atomically: exactly one seat is held afterwards and the prior seat stays as history', async () => {
    const result = await swap();

    expect(result).toEqual({
      status: 'applied',
      transition_id: `rtx:${STUDENT}:swap:swap-1`,
      kind: 'swap',
      offering_id: 'off-a',
      target_offering_id: 'off-b',
      membership_version: 2,
      late_override: null,
    });
    expect(heldSeats().map((r) => r.offering_id)).toEqual(['off-b']);
    expect(state.reservations.find((r) => r.id === 'res-held')).toMatchObject({
      outcome: 'dropped',
    });
    expect(state.offerings.find((o) => o.id === 'off-a')).toMatchObject({
      current_enrollment: 0,
    });
    expect(state.offerings.find((o) => o.id === 'off-b')).toMatchObject({
      current_enrollment: 1,
    });
    expect(state.audit).toEqual([
      expect.objectContaining({
        action: 'tertiary.registration.swap',
        school_id: SCHOOL,
      }),
    ]);
  });

  it('FR-013 retry with the same intent returns the same transition identity and writes nothing', async () => {
    const first = await swap();
    const snapshot = JSON.stringify(state);

    const retry = await swap();

    expect(retry).toEqual({ ...first, status: 'replayed' });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a full target with no partial effect: the learner keeps the held seat', async () => {
    state.offerings.find((o) => o.id === 'off-b')!.max_enrollment = 0;
    const snapshot = JSON.stringify(state);

    await expect(swap()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_FULL' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
    expect(heldSeats().map((r) => r.offering_id)).toEqual(['off-a']);
  });

  it('FR-013 refuses a missing target offering with no write', async () => {
    const snapshot = JSON.stringify(state);

    await expect(swap({ target_offering_id: undefined })).rejects.toMatchObject(
      {
        response: { code: 'REGISTRATION_INVALID_TARGET' },
      },
    );
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a target equal to the offering given up', async () => {
    const snapshot = JSON.stringify(state);

    await expect(swap({ target_offering_id: 'off-a' })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_INVALID_TARGET' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a stale base version and writes nothing', async () => {
    const snapshot = JSON.stringify(state);

    await expect(swap({ base_version: 0 })).rejects.toMatchObject({
      response: { code: 'STALE_REGISTRATION_BASE' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a closed window and writes nothing', async () => {
    state.semesters[0].add_drop_deadline = new Date(Date.now() - 3 * DAY);
    const snapshot = JSON.stringify(state);

    await expect(swap()).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a concurrent capacity change on the target offering', async () => {
    const snapshot = JSON.stringify(state);

    await expect(swap({ capacity_version: 2 })).rejects.toMatchObject({
      response: { code: 'REGISTRATION_CAPACITY_CHANGED' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a swap of a seat the learner does not hold', async () => {
    state.reservations[0].outcome = 'dropped';
    const snapshot = JSON.stringify(state);

    await expect(swap()).rejects.toMatchObject({
      response: { code: 'REGISTRATION_SEAT_NOT_HELD' },
    });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it('FR-013 refuses a caller whose role row is scoped to another school', async () => {
    const snapshot = JSON.stringify(state);

    await expect(
      swap(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});
