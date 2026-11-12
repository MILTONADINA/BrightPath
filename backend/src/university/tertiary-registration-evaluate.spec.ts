import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { TertiaryRegistrationEvaluateController } from './tertiary-registration-evaluate.controller';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-003 / FR-004 / US-88.3: one consistent read of the learner, window and
 * offerings, then one predicate per refusal, through the real controller and
 * service. The in-memory Prisma double records every write so a read-only
 * evaluation can be checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  students: Row[];
  semesters: Row[];
  offerings: Row[];
  reservations: Row[];
  aggregates: Row[];
  transitions: Row[];
  writes: number;
}

const TENANT = 'tenant-1';
const YEAR = 'year-1';
const STUDENT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = 'school-a';
const OFF_A = '22222222-2222-4222-8222-222222222222';
const OFF_B = '33333333-3333-4333-8333-333333333333';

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
    students: {
      findFirst: ({ where }: { where: Row }) =>
        state.students.find((s) => matches(s, where)) ?? null,
    },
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
          })),
    },
    tertiary_course_reservations: {
      findMany: ({ where }: { where: Row }) =>
        state.reservations
          .filter((r) => matches(r, where))
          .map((r) => ({ offering_id: r.offering_id })),
    },
    tertiary_registration_aggregates: {
      count: ({ where }: { where: Row }) =>
        state.aggregates.filter((a) => matches(a, where)).length,
    },
    tertiary_registration_transitions: {
      count: ({ where }: { where: Row }) =>
        state.transitions.filter((t) => matches(t, where)).length,
    },
  };
  return {
    tx,
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx),
  };
}

function freshState(): State {
  return {
    students: [
      {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        current_status: 'active',
        deleted_at: null,
      },
    ],
    semesters: [
      {
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date('2020-01-01'),
        add_drop_deadline: new Date('2099-12-31'),
      },
    ],
    offerings: [
      {
        id: OFF_A,
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester: 1,
        is_active: true,
        organization_id: SCHOOL,
        max_enrollment: 2,
      },
      {
        id: OFF_B,
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester: 1,
        is_active: true,
        organization_id: SCHOOL,
        max_enrollment: 2,
      },
    ],
    reservations: [],
    aggregates: [],
    transitions: [],
    writes: 0,
  };
}

const body = (overrides: Record<string, unknown> = {}) => ({
  student_id: STUDENT,
  academic_year_id: YEAR,
  semester: 1,
  offering_ids: [OFF_A, OFF_B],
  ...overrides,
});

// Predicates with no modelled source (prerequisite, corequisite, load,
// accommodation, timetable) must refuse, never default to passing.
const UNMODELLED = [
  'corequisite',
  'load',
  'accommodation',
  'prerequisite',
  'timetable_collision',
];

describe('FR-004 / US-88.3 per-predicate refusal before reservation', () => {
  let controller: TertiaryRegistrationEvaluateController;
  let state: State;

  async function build(): Promise<void> {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationEvaluateController],
      providers: [
        UniversityRegistrationEvaluateService,
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationEvaluateController);
  }

  const evaluate = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.evaluateRegistration(
      plainToInstance(EvaluateTertiaryRegistrationDto, body(overrides)),
      request,
    );

  beforeEach(build);

  it('FR-004 reports each unmodelled predicate per offering and never marks the learner eligible', async () => {
    const result = await evaluate();
    expect(result.status).toBe('evaluated');
    expect(result.eligible).toBe(false);
    expect(result.offerings.map((o) => o.offering_id).sort()).toEqual(
      [OFF_A, OFF_B].sort(),
    );
    for (const offering of result.offerings) {
      expect(offering.failing).toEqual(expect.arrayContaining(UNMODELLED));
      expect(offering.failing).not.toContain('window');
      expect(offering.failing).not.toContain('repeat');
      expect(offering.failing).not.toContain('membership');
      expect(offering.failing).not.toContain('authority');
    }
  });

  it('FR-004 refuses the window and membership predicates with the learner inactive and the window closed', async () => {
    state.students[0].current_status = 'withdrawn';
    state.semesters[0].registration_start = new Date('2020-01-01');
    state.semesters[0].add_drop_deadline = new Date('2020-02-01');
    const result = await evaluate();
    for (const offering of result.offerings) {
      expect(offering.failing).toEqual(
        expect.arrayContaining(['window', 'membership']),
      );
    }
  });

  it('FR-004 refuses repeat only for the offering the learner already holds', async () => {
    state.reservations.push({
      tenant_id: TENANT,
      student_id: STUDENT,
      offering_id: OFF_A,
      outcome: 'reserved',
    });
    const result = await evaluate();
    const a = result.offerings.find((o) => o.offering_id === OFF_A);
    const b = result.offerings.find((o) => o.offering_id === OFF_B);
    expect(a?.failing).toContain('repeat');
    expect(b?.failing).not.toContain('repeat');
  });

  it('FR-004 refuses authority when the learner belongs to a school outside the actor scope', async () => {
    state.students[0].organization_id = 'school-b';
    const result = await evaluate(
      {},
      universityTestRequest(TENANT, 'user-1', 'registrar', SCHOOL),
    );
    for (const offering of result.offerings) {
      expect(offering.failing).toContain('authority');
    }
  });

  it('FR-003 refuses an offering outside the actor school scope before any predicate is read', async () => {
    await expect(
      evaluate(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-z'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('FR-003 reads a learner from another tenant as not found', async () => {
    await expect(
      evaluate({}, universityTestRequest('tenant-2', 'user-1', 'registrar')),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-004 is read-only: evaluation performs no write to aggregates, reservations or offerings', async () => {
    const before = JSON.stringify(state);
    await evaluate();
    expect(JSON.stringify(state)).toBe(before);
    expect(state.aggregates).toHaveLength(0);
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-003 rejects more than 20 offerings at the validated DTO boundary', () => {
    const dto = plainToInstance(
      EvaluateTertiaryRegistrationDto,
      body({
        offering_ids: Array.from(
          { length: 21 },
          (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
        ),
      }),
    );
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });
});
