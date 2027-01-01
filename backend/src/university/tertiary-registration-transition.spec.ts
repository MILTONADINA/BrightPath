import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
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
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { universityTestRequest } from './university-test-context.spec-helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import type { WiredTransitionKind } from './university-registration-transition-write.helper';
import { loadConsequenceOf } from './university-registration-transition-checks.helper';
import {
  isPeriodWindowOpen,
  localDayIn,
  resolveRegistrationWindow,
} from './university-registration-period-window.helper';
import type { RegistrationSources } from './university-registration-sources.helper';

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
  students: Row[];
  /** tertiary_registration_policies (declared load kinds and bounds). */
  policies: Row[];
  courseVersions: Row[];
  evidence: Row[];
  waivers: Row[];
  catalogue: Row[];
  publications: Row[];
  periods: Row[];
  seq: number;
}

const TENANT = 'tenant-1';
const YEAR = 'year-1';
const STUDENT = 'student-1';
const SCHOOL = 'school-a';
const DAY = 24 * 60 * 60 * 1000;

function cmp(a: unknown, b: unknown): number {
  const x = a instanceof Date ? a.getTime() : (a as number);
  const y = b instanceof Date ? b.getTime() : (b as number);
  return x - y;
}

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond instanceof Date) return cmp(row[key], cond) === 0;
    if (cond && typeof cond === 'object') {
      const c = cond as Record<string, unknown>;
      if ('in' in c) return (c.in as unknown[]).includes(row[key]);
      if ('has' in c) return ((row[key] as unknown[]) ?? []).includes(c.has);
      if ('lte' in c) return cmp(row[key], c.lte) <= 0;
      if ('not' in c) return (row[key] ?? null) !== c.not;
    }
    return (row[key] ?? null) === cond;
  });
}

function sortBy(rows: Row[], orderBy?: Record<string, 'asc' | 'desc'>): Row[] {
  if (!orderBy) return rows;
  const [[key, dir]] = Object.entries(orderBy);
  return [...rows].sort((a, b) =>
    dir === 'desc' ? cmp(b[key], a[key]) : cmp(a[key], b[key]),
  );
}

type Query = { where: Row; orderBy?: Record<string, 'asc' | 'desc'> };

function readTable(rows: () => Row[]) {
  return {
    findFirst: ({ where, orderBy }: Query) =>
      sortBy(
        rows().filter((r) => matches(r, where)),
        orderBy,
      )[0] ?? null,
    findMany: ({ where, orderBy }: Query) =>
      sortBy(
        rows().filter((r) => matches(r, where)),
        orderBy,
      ),
    count: ({ where }: Query) => rows().filter((r) => matches(r, where)).length,
  };
}

function buildPrisma(state: State) {
  const tx = {
    tertiary_semester_links: readTable(() => [
      { tenant_id: TENANT, organization_id: SCHOOL, semester_id: 'sem' },
    ]),
    semesters: {
      findFirst: ({ where }: { where: Row }) =>
        state.semesters.find((s) => matches(s, where)) ?? null,
    },
    students: readTable(() => state.students),
    tertiary_registration_policies: readTable(() => state.policies),
    tertiary_course_versions: readTable(() => state.courseVersions),
    tertiary_achievement_evidence: readTable(() => state.evidence),
    tertiary_prerequisite_waivers: readTable(() => state.waivers),
    tertiary_catalogue_publications: readTable(() => state.catalogue),
    tertiary_offering_publications: readTable(() => state.publications),
    tertiary_academic_period_versions: readTable(() => state.periods),
    course_offerings: {
      findMany: ({ where }: { where: Row }) =>
        state.offerings
          .filter((o) => matches(o, where))
          .map((o) => ({
            id: o.id,
            organization_id: o.organization_id,
            max_enrollment: o.max_enrollment,
            current_enrollment: o.current_enrollment,
            courses: { course_code: o.course_code },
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
    ...auditFactsFake(),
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
    course_code: id === 'off-a' ? 'CS101' : 'CS102',
    ...overrides,
  };
}

function courseVersion(code: string, overrides: Row = {}): Row {
  return {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    course_key: code,
    version: 1,
    prerequisites: [],
    corequisites: [],
    load_units: {},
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
        id: 'sem',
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
        organization_id: SCHOOL,
        student_id: STUDENT,
        academic_year_id: YEAR,
        semester: 1,
        intent_id: 'commit-0',
      },
    ],
    audit: [],
    students: [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
        current_status: 'active',
      },
    ],
    // A configured policy declaring no load kinds: no bound applies until a test declares one.
    policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        effective_from: new Date(now - 60 * DAY),
        load_limits: {},
      },
    ],
    courseVersions: [courseVersion('CS101'), courseVersion('CS102')],
    evidence: [],
    waivers: [],
    catalogue: [],
    publications: [],
    periods: [],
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

/** Admission is proved by the grant HTTP spec; these specs decide the seats. */
const permissiveGate = {
  require: () => Promise.resolve(),
  admit: () => Promise.resolve(),
} as unknown as UniversityRegistrationGrantGate;

describe('FR-011 correct transition (BP-BLUEPRINT-0508-CORRECT-001)', () => {
  let controller: TertiaryRegistrationTransitionController;
  let state: State;

  async function build(semesterOverrides: Row = {}): Promise<void> {
    state = freshState(semesterOverrides);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationTransitionController],
      providers: [
        UniversityRegistrationTransitionService,
        { provide: UniversityRegistrationGrantGate, useValue: permissiveGate },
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
      load_consequence: [],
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

    expect(retry).toEqual({
      ...first,
      status: 'replayed',
      load_consequence: null,
    });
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
        { provide: UniversityRegistrationGrantGate, useValue: permissiveGate },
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
      load_consequence: [],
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

    expect(retry).toEqual({
      ...first,
      status: 'replayed',
      load_consequence: null,
    });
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
        { provide: UniversityRegistrationGrantGate, useValue: permissiveGate },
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
      load_consequence: [],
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

    expect(retry).toEqual({
      ...first,
      status: 'replayed',
      load_consequence: null,
    });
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
        { provide: UniversityRegistrationGrantGate, useValue: permissiveGate },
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
      load_consequence: [],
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

    expect(retry).toEqual({
      ...first,
      status: 'replayed',
      load_consequence: null,
    });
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
        { provide: UniversityRegistrationGrantGate, useValue: permissiveGate },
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
      load_consequence: [],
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

    expect(retry).toEqual({
      ...first,
      status: 'replayed',
      load_consequence: null,
    });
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

/*
 * FR-009 / FR-010 / FR-011 / FR-012 / FR-013 / FR-014 / US-88.6
 * (BP-BLUEPRINT-0508-001 and its ADD/CORRECT/DROP/SWAP/WITHDRAW children):
 * every transition revalidates prerequisite, co-requisite, repeat, load and
 * timetable consequences of the offering held afterwards, inside the same
 * Serializable transaction and before any write, under the effective-dated
 * window. Restoring the exact predicate restores the valid result.
 */
describe('FR-009 FR-010 FR-011 FR-012 FR-013 FR-014 US-88.6 transitions revalidate prerequisite, load and timetable under the effective period window', () => {
  let state: State;
  let service: UniversityRegistrationTransitionService;
  const context = () =>
    universityAuthorizationContext(
      universityTestRequest(TENANT, 'user-1', 'registrar'),
    );

  beforeEach(() => {
    state = freshState();
    service = new UniversityRegistrationTransitionService(
      buildPrisma(state) as unknown as PrismaService,
      permissiveGate,
    );
  });

  const bodyFor = (
    kind: WiredTransitionKind,
    overrides: Record<string, unknown> = {},
  ) => {
    const gains = kind === 'add';
    const moves = kind === 'swap' || kind === 'correct';
    return body({
      intent_id: `${kind}-rv-1`,
      offering_id: gains ? 'off-b' : 'off-a',
      target_offering_id: moves ? 'off-b' : undefined,
      // add/swap/correct observe the empty off-b; drop/withdraw observe off-a (1 seat).
      capacity_version: gains || moves ? 0 : 1,
      ...overrides,
    });
  };

  const run = (
    kind: WiredTransitionKind,
    overrides: Record<string, unknown> = {},
  ) => service.transition(kind, context(), bodyFor(kind, overrides) as never);

  async function refusal(promise: Promise<unknown>): Promise<Row> {
    try {
      await promise;
    } catch (error) {
      return (error as { getResponse: () => Row }).getResponse();
    }
    throw new Error('expected the transition to be refused');
  }

  const version = (code: string) =>
    state.courseVersions.find((v) => v.course_key === code) as Row;

  const passed = (code: string): Row => ({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: STUDENT,
    course_key: code,
    achievement_version: 1,
    grade_state: 'published',
    passed: true,
    transfer_equivalency_id: null,
    transfer_corrected: false,
  });

  const heldBy = (offeringId: string) =>
    state.reservations.filter(
      (r) =>
        r.student_id === STUDENT &&
        r.offering_id === offeringId &&
        r.outcome === 'reserved',
    ).length;

  describe.each(['add', 'swap', 'correct'] as const)(
    'FR-010 FR-011 FR-013 %s revalidates the offering it gains',
    (kind) => {
      it(`${kind} refuses an unmet prerequisite before any write, then succeeds once the prerequisite is met`, async () => {
        version('CS102').prerequisites = ['MA100'];
        const before = JSON.stringify(state);

        const refused = await refusal(run(kind));
        expect(refused).toMatchObject({
          code: 'REGISTRATION_PREDICATE_REFUSED',
          offering_id: 'off-b',
        });
        expect(refused.predicates).toContain('prerequisite');
        expect(JSON.stringify(state)).toBe(before);

        state.evidence.push(passed('MA100'));
        const applied = await run(kind);
        expect(applied.status).toBe('applied');
        expect(heldBy('off-b')).toBe(1);
      });

      it(`${kind} refuses an unmet co-requisite and succeeds once it is passed`, async () => {
        version('CS102').corequisites = ['LAB1'];
        expect((await refusal(run(kind))).predicates).toContain('corequisite');
        expect(state.transitions).toHaveLength(0);

        state.evidence.push(passed('LAB1'));
        expect((await run(kind)).status).toBe('applied');
      });

      it(`${kind} refuses a declared load bound the gained course would exceed, then succeeds once the bound is restored`, async () => {
        state.policies[0].load_limits = { credit: 5 };
        version('CS101').load_units = { credit: 3 };
        version('CS102').load_units = { credit: 6 };
        const before = JSON.stringify(state);

        const refused = await refusal(run(kind));
        expect(refused.predicates).toContain('load');
        expect(JSON.stringify(state)).toBe(before);

        version('CS102').load_units = { credit: 2 };
        const applied = await run(kind);
        expect(applied.status).toBe('applied');
        // add keeps CS101 (3 + 2); swap/correct release CS101 (0 + 2).
        expect(applied.load_consequence).toEqual([
          {
            kind: 'credit',
            limit: 5,
            before: 3,
            after: kind === 'add' ? 5 : 2,
            decided: true,
          },
        ]);
      });

      it(`${kind} refuses a gained course with no declared unit for a declared load kind (deny by default)`, async () => {
        state.policies[0].load_limits = { contact_hours: 20 };
        version('CS101').load_units = { contact_hours: 4 };
        expect((await refusal(run(kind))).predicates).toContain('load');
        expect(state.transitions).toHaveLength(0);
      });

      it(`${kind} refuses when no registration policy is configured for the school`, async () => {
        state.policies = [];
        expect(await refusal(run(kind))).toMatchObject({
          code: 'REGISTRATION_POLICY_UNCONFIGURED',
        });
        expect(state.transitions).toHaveLength(0);
      });

      it(`${kind} refuses an unauthorised timetable collision with another held seat, then succeeds once the slots no longer overlap`, async () => {
        const now = Date.now();
        state.offerings.push(offering('off-c', { course_code: 'CS103' }));
        state.courseVersions.push(courseVersion('CS103'));
        state.reservations.push({
          id: 'res-c',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          aggregate_id: 'agg-0',
          transition_id: null,
          offering_id: 'off-c',
          student_id: STUDENT,
          outcome: 'reserved',
          created_at: 0,
        });
        const slot = (offeringId: string, startHour: number): Row => ({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          offering_id: offeringId,
          period_key: 'S1-2026',
          period_version: 1,
          slot_starts_at: new Date(now + startHour * 3_600_000),
          slot_ends_at: new Date(now + (startHour + 2) * 3_600_000),
        });
        // Feature 88 FR-010: every offering a transition touches is bound to
        // one published period version, including the seat given up (off-a,
        // a non-overlapping slot), or the window resolves CLOSED_UNBOUND.
        state.publications.push(
          slot('off-b', 10),
          slot('off-c', 11),
          slot('off-a', 2),
        );
        state.periods.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          period_key: 'S1-2026',
          version: 1,
          timezone: 'UTC',
          registration_start: new Date(now - 10 * DAY),
          registration_end: new Date(now + 10 * DAY),
          add_drop_end: new Date(now + 10 * DAY),
        });
        const before = JSON.stringify(state);

        const refused = await refusal(run(kind));
        expect(refused.predicates).toContain('timetable_collision');
        expect(JSON.stringify(state)).toBe(before);

        state.publications[1] = slot('off-c', 20);
        expect((await run(kind)).status).toBe('applied');
      });
    },
  );

  it('FR-013 swap counts load with the source seat released: a like-for-like swap at the bound applies', async () => {
    state.policies[0].load_limits = { credit: 3 };
    version('CS101').load_units = { credit: 3 };
    version('CS102').load_units = { credit: 3 };

    const result = await run('swap');

    expect(result.status).toBe('applied');
    expect(result.load_consequence).toEqual([
      { kind: 'credit', limit: 3, before: 3, after: 3, decided: true },
    ]);
    // An add of the same course would exceed the bound (3 + 3 > 3).
    const addState = freshState();
    addState.policies[0].load_limits = { credit: 3 };
    (addState.courseVersions[0] as Row).load_units = { credit: 3 };
    (addState.courseVersions[1] as Row).load_units = { credit: 3 };
    const addService = new UniversityRegistrationTransitionService(
      buildPrisma(addState) as unknown as PrismaService,
      permissiveGate,
    );
    await expect(
      addService.transition('add', context(), bodyFor('add') as never),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('FR-013 swap never leaves both or neither seat when a predicate refuses', async () => {
    version('CS102').prerequisites = ['MA100'];
    await refusal(run('swap'));
    expect(heldBy('off-a')).toBe(1);
    expect(heldBy('off-b')).toBe(0);
  });

  it('FR-010 add refuses a learner whose membership has ended and succeeds once it is current', async () => {
    state.students[0].current_status = 'withdrawn';
    expect((await refusal(run('add'))).predicates).toContain('membership');

    state.students[0].current_status = 'active';
    expect((await run('add')).status).toBe('applied');
  });

  it.each(['drop', 'withdraw'] as const)(
    'FR-012 FR-014 %s refuses a learner who is not in the school of the offering',
    async (kind) => {
      state.students[0].organization_id = 'school-other';
      expect((await refusal(run(kind))).predicates).toContain('authority');
      expect(state.transitions).toHaveLength(0);
    },
  );

  it.each(['drop', 'withdraw'] as const)(
    'FR-012 FR-014 %s keeps the seat row as history, reports the recomputed load and needs no prerequisite or slot check',
    async (kind) => {
      state.policies[0].load_limits = { credit: 6 };
      version('CS101').load_units = { credit: 3 };
      version('CS101').prerequisites = ['NEVER-PASSED'];
      state.students[0].current_status = 'withdrawn';

      const result = await run(kind);

      expect(result.status).toBe('applied');
      expect(result.load_consequence).toEqual([
        { kind: 'credit', limit: 6, before: 3, after: 0, decided: true },
      ]);
      expect(state.reservations.find((r) => r.id === 'res-held')).toMatchObject(
        { outcome: kind === 'withdraw' ? 'withdrawn' : 'dropped' },
      );
      expect(state.audit[0]).toMatchObject({
        action: `tertiary.registration.${kind}`,
        changes: expect.objectContaining({
          load_consequence: [
            { kind: 'credit', limit: 6, before: 3, after: 0, decided: true },
          ],
        }) as unknown,
      });
    },
  );

  it('FR-012 drop still applies with no configured policy and reports no load kinds', async () => {
    state.policies = [];
    const result = await run('drop');
    expect(result.status).toBe('applied');
    expect(result.load_consequence).toEqual([]);
  });

  it('BP-BLUEPRINT-0508-001 FR-009: add, drop, swap, withdraw and correct are distinct idempotent versioned transitions that each revalidate before any write', async () => {
    const kinds = ['add', 'drop', 'swap', 'withdraw', 'correct'] as const;
    const identities = new Set<unknown>();
    for (const kind of kinds) {
      state = freshState();
      service = new UniversityRegistrationTransitionService(
        buildPrisma(state) as unknown as PrismaService,
        permissiveGate,
      );
      const applied = await run(kind);
      expect(applied).toMatchObject({
        status: 'applied',
        kind,
        membership_version: 2,
        transition_id: `rtx:${STUDENT}:${kind}:${kind}-rv-1`,
      });
      identities.add(applied.transition_id);
      expect(state.transitions).toEqual([
        expect.objectContaining({ kind, from_version: 1, to_version: 2 }),
      ]);
      expect(state.audit).toEqual([
        expect.objectContaining({ action: `tertiary.registration.${kind}` }),
      ]);
      const snapshot = JSON.stringify(state);
      const retry = await run(kind);
      expect(retry).toMatchObject({
        status: 'replayed',
        transition_id: applied.transition_id,
      });
      expect(JSON.stringify(state)).toBe(snapshot);
    }
    expect(identities.size).toBe(kinds.length);

    // Revalidation: a changed prerequisite consequence refuses add with no write.
    state = freshState();
    service = new UniversityRegistrationTransitionService(
      buildPrisma(state) as unknown as PrismaService,
      permissiveGate,
    );
    version('CS102').prerequisites = ['MA100'];
    const before = JSON.stringify(state);
    expect((await refusal(run('add'))).predicates).toContain('prerequisite');
    expect(JSON.stringify(state)).toBe(before);
  });

  it('US-88.6 FR-010 retry returns the same transition identity after a revalidated add and writes nothing', async () => {
    version('CS102').prerequisites = ['MA100'];
    state.evidence.push(passed('MA100'));
    const first = await run('add');
    const snapshot = JSON.stringify(state);

    const retry = await run('add');

    expect(retry.status).toBe('replayed');
    expect(retry.transition_id).toBe(first.transition_id);
    expect(retry.load_consequence).toBeNull();
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  describe('FR-009 effective-dated window', () => {
    const now = Date.now();
    const publish = (offeringId: string, version = 1) =>
      state.publications.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: offeringId,
        period_key: 'S1-2026',
        period_version: version,
        slot_starts_at: null,
        slot_ends_at: null,
      });
    const period = (overrides: Row = {}) =>
      state.periods.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: 'S1-2026',
        version: 1,
        timezone: 'Africa/Nairobi',
        registration_start: new Date(now - 10 * DAY),
        registration_end: new Date(now - 5 * DAY),
        add_drop_end: new Date(now + 5 * DAY),
        ...overrides,
      });

    it("FR-010 a published offering is judged by its bound period version's add/drop interval, not the closed semester", async () => {
      state.semesters[0].add_drop_deadline = new Date(now - 3 * DAY);
      publish('off-b');
      period();

      expect((await run('add')).status).toBe('applied');
    });

    it('FR-010 a published offering whose period add/drop interval ended refuses although the semester is open', async () => {
      publish('off-b');
      period({ add_drop_end: new Date(now - 2 * DAY) });

      expect(await refusal(run('add'))).toMatchObject({
        code: 'REGISTRATION_WINDOW_CLOSED',
      });
      expect(state.transitions).toHaveLength(0);
    });

    it('FR-010 a publication whose bound period version is missing is closed (deny by default)', async () => {
      publish('off-b', 7);
      period();

      expect(await refusal(run('add'))).toMatchObject({
        code: 'REGISTRATION_WINDOW_CLOSED',
      });
    });

    it('FR-013 a swap mixing an unpublished and a published offering keeps the window closed (deny by default)', async () => {
      state.semesters[0].add_drop_deadline = new Date(now - 3 * DAY);
      publish('off-b');
      period();

      expect(await refusal(run('swap'))).toMatchObject({
        code: 'REGISTRATION_WINDOW_CLOSED',
      });
    });

    it('FR-009 reports the deciding source, period key and version', async () => {
      publish('off-b');
      period();
      const tx = buildPrisma(state).tx as never;
      const at = new Date(now);

      await expect(
        resolveRegistrationWindow(tx, {
          tenantId: TENANT,
          organizationId: SCHOOL,
          offeringIds: ['off-b'],
          semester: null,
          phase: 'add_drop',
          now: at,
        }),
      ).resolves.toEqual({
        open: true,
        source: 'period_version',
        periodKey: 'S1-2026',
        periodVersion: 1,
      });
      await expect(
        resolveRegistrationWindow(tx, {
          tenantId: TENANT,
          organizationId: SCHOOL,
          offeringIds: ['off-a'],
          semester: state.semesters[0] as never,
          phase: 'add_drop',
          now: at,
        }),
      ).resolves.toEqual({
        open: true,
        source: 'semester',
        periodKey: null,
        periodVersion: null,
      });
      // The registration phase ends at registration_end, before add/drop ends.
      await expect(
        resolveRegistrationWindow(tx, {
          tenantId: TENANT,
          organizationId: SCHOOL,
          offeringIds: ['off-b'],
          semester: null,
          phase: 'registration',
          now: at,
        }),
      ).resolves.toMatchObject({ open: false, source: 'period_version' });
    });

    it("FR-009 judges the period's last add/drop day in the period's own timezone", () => {
      const row = {
        period_key: 'S1-2026',
        version: 1,
        timezone: 'Africa/Nairobi',
        registration_start: new Date('2026-09-01T00:00:00Z'),
        registration_end: new Date('2026-09-05T00:00:00Z'),
        add_drop_end: new Date('2026-09-10T00:00:00Z'),
      };
      const lateEvening = new Date('2026-09-10T22:00:00Z');
      expect(localDayIn('Africa/Nairobi', lateEvening)).toBe('2026-09-11');
      expect(isPeriodWindowOpen(row, 'add_drop', lateEvening)).toBe(false);
      expect(
        isPeriodWindowOpen(
          { ...row, timezone: 'UTC' },
          'add_drop',
          lateEvening,
        ),
      ).toBe(true);
      expect(
        isPeriodWindowOpen(
          { ...row, timezone: 'Not/AZone' },
          'add_drop',
          lateEvening,
        ),
      ).toBe(false);
    });
  });

  it('FR-009 load consequence marks an undeclared unit as undecided', () => {
    const sources = {
      loadLimits: { credit: 6 },
      held: [{ offeringId: 'off-a', code: 'CS101' }],
      requested: [{ offeringId: 'off-b', code: 'CS102' }],
      rules: new Map([
        [
          'CS101',
          {
            code: 'CS101',
            version: 1,
            prerequisites: [],
            corequisites: [],
            loadUnits: { credit: 3 },
          },
        ],
      ]),
    } as unknown as RegistrationSources;

    expect(loadConsequenceOf(sources, null, 'off-b', 'CS102')).toEqual([
      { kind: 'credit', limit: 6, before: 3, after: 3, decided: false },
    ]);
  });
});
