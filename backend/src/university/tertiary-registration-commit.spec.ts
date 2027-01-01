import { UniversityRegistrationAdmittedCommitService } from './university-registration-admitted-commit.service';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';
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
import { TertiaryRegistrationController } from './tertiary-registration.controller';
import { UniversityTertiaryRegistrationService } from './university-registration-commit.service';
import { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { universityTestRequest } from './university-test-context.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/*
 * FR-007 / BP-BLUEPRINT-0507-001: idempotent, versioned registration aggregate
 * with atomic per-course reservations, through the real controller and service.
 * The in-memory Prisma double implements only the calls the service makes and
 * rolls the whole state back when a transaction throws, so a refusal can be
 * checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  offerings: Row[];
  aggregates: Row[];
  reservations: Row[];
  // Feature 88 FR-008: one outcome row per requested course, the conditional
  // fee obligations and the commit audit row are written in the same tx.
  outcomes: Row[];
  obligations: Row[];
  audits: Row[];
}

const TENANT = 'tenant-1';
const YEAR = 'year-1';
const STUDENT = 'student-1';
const SCHOOL = 'school-a';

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
    tertiary_registration_aggregates: {
      findFirst: ({ where, include }: { where: Row; include?: Row }) => {
        const found = state.aggregates.find((a) => matches(a, where));
        if (!found) return null;
        return include?.tertiary_course_reservations
          ? {
              ...found,
              tertiary_course_reservations: state.reservations.filter(
                (r) => r.aggregate_id === found.id,
              ),
            }
          : found;
      },
      count: ({ where }: { where: Row }) =>
        state.aggregates.filter((a) => matches(a, where)).length,
      create: ({ data }: { data: Row }) => {
        const row = {
          id: `agg-${state.aggregates.length + 1}`,
          status: 'committed',
          created_at: new Date(),
          ...data,
        };
        state.aggregates.push(row);
        return row;
      },
    },
    tertiary_course_reservations: {
      groupBy: ({ where }: { where: Row }) => {
        const counts = new Map<string, number>();
        for (const r of state.reservations.filter((x) => matches(x, where))) {
          counts.set(
            r.offering_id as string,
            (counts.get(r.offering_id as string) ?? 0) + 1,
          );
        }
        return [...counts].map(([offering_id, n]) => ({
          offering_id,
          _count: { _all: n },
        }));
      },
      count: ({ where }: { where: Row }) =>
        state.reservations.filter((r) => matches(r, where)).length,
      findMany: ({ where }: { where: Row }) =>
        state.reservations.filter((r) => matches(r, where)),
      createMany: ({ data }: { data: Row[] }) => {
        for (const row of data) {
          state.reservations.push({
            id: `res-${state.reservations.length + 1}`,
            outcome: 'reserved',
            ...row,
          });
        }
        return { count: data.length };
      },
    },
    tertiary_registration_course_outcomes: {
      findMany: ({ where }: { where: Row }) =>
        state.outcomes.filter((o) => matches(o, where)),
      createMany: ({ data }: { data: Row[] }) => {
        state.outcomes.push(...data);
        return { count: data.length };
      },
    },
    tertiary_registration_fee_obligations: {
      findMany: ({ where }: { where: Row }) =>
        state.obligations.filter((o) => matches(o, where)),
      create: ({ data }: { data: Row }) => {
        const row = { id: `obl-${state.obligations.length + 1}`, ...data };
        state.obligations.push(row);
        return row;
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audits.push(data);
        return data;
      },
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
      update: ({ where, data }: { where: Row; data: Row }) => {
        const row = state.offerings.find((o) => o.id === where.id) as Row;
        Object.assign(row, data);
        return row;
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hit = state.offerings.filter((o) => matches(o, where));
        hit.forEach((o) => Object.assign(o, data));
        return { count: hit.length };
      },
    },
    tertiary_registration_transitions: {
      count: () => 0,
    },
    // J071: the own-record check of the admitted commit.
    students: { findFirst: () => Promise.resolve(null) },
    $queryRaw: () => Promise.resolve([]),
  };
  return {
    tx,
    $transaction: async (fn: (client: typeof tx) => Promise<unknown>) => {
      const before = JSON.parse(JSON.stringify(state)) as State;
      try {
        return await fn(tx);
      } catch (error) {
        state.offerings = before.offerings;
        state.aggregates = before.aggregates;
        state.reservations = before.reservations;
        state.outcomes = before.outcomes;
        state.obligations = before.obligations;
        state.audits = before.audits;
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

function freshState(): State {
  return {
    offerings: [offering('off-a'), offering('off-b')],
    aggregates: [],
    reservations: [],
    outcomes: [],
    obligations: [],
    audits: [],
  };
}

const body = (overrides: Record<string, unknown> = {}) => ({
  intent_id: 'intent-1',
  student_id: STUDENT,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 0,
  all_or_none: true,
  offering_ids: ['off-a', 'off-b'],
  ...overrides,
});

describe('FR-007 registration aggregate commit (BP-BLUEPRINT-0507-001)', () => {
  let controller: TertiaryRegistrationController;
  let state: State;

  async function build(): Promise<void> {
    state = freshState();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TertiaryRegistrationController],
      providers: [
        UniversityTertiaryRegistrationService,
        UniversityRegistrationAdmittedCommitService,
        // J071: the grant gate has its own route spec (submit.grant.http).
        {
          provide: UniversityRegistrationGrantGate,
          useValue: {
            require: () => Promise.resolve(),
            admit: () => Promise.resolve(),
          },
        },
        { provide: PrismaService, useValue: buildPrisma(state) },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(TertiaryRegistrationController);
  }

  const commit = (
    overrides: Record<string, unknown> = {},
    request = universityTestRequest(TENANT, 'user-1', 'registrar'),
  ) =>
    controller.commitRegistration(
      plainToInstance(CommitTertiaryRegistrationDto, body(overrides)),
      request,
    );

  beforeEach(build);

  it('FR-007 commits one aggregate, one reservation per course and projects enrolment counts', async () => {
    const result = await commit();
    expect(result.status).toBe('committed');
    expect(result.organization_id).toBe(SCHOOL);
    expect(result.reservations.map((r) => r.offering_id).sort()).toEqual([
      'off-a',
      'off-b',
    ]);
    expect(state.aggregates).toHaveLength(1);
    expect(state.aggregates[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      base_version: 0,
    });
    expect(state.reservations).toHaveLength(2);
    expect(
      state.offerings.find((o) => o.id === 'off-a')?.current_enrollment,
    ).toBe(1);
  });

  it('FR-007 replays the same intent without a second aggregate or reservation', async () => {
    await commit();
    const replay = await commit();
    expect(replay.status).toBe('replayed');
    expect(state.aggregates).toHaveLength(1);
    expect(state.reservations).toHaveLength(2);
  });

  it('FR-007 refuses a reused intent_id for a different request with no write', async () => {
    await commit();
    await expect(commit({ offering_ids: ['off-a'] })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(state.reservations).toHaveLength(2);
  });

  it('FR-007 refuses a stale base version and writes nothing', async () => {
    await commit();
    await expect(
      commit({ intent_id: 'intent-2', base_version: 0 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(state.aggregates).toHaveLength(1);
    expect(state.reservations).toHaveLength(2);
  });

  it('FR-007 is all-or-none: one full course reserves nothing', async () => {
    state.offerings[1].max_enrollment = 0;
    // Feature 88 FR-008: the refusal is the registered coded capacity
    // conflict (409) carrying per-course diagnostics.
    const error = await commit().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.TERTIARY_REGISTRATION_CAPACITY_CONFLICT,
    );
    expect((error as DomainException).getStatus()).toBe(409);
    expect(state.outcomes).toHaveLength(0);
    expect(state.aggregates).toHaveLength(0);
    expect(state.reservations).toHaveLength(0);
    expect(state.offerings[0].current_enrollment).toBe(0);
  });

  it('FR-007 refuses a legacy offering with no leaf school (coded, fail closed)', async () => {
    state.offerings[0].organization_id = null;
    const error = await commit().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect(
      JSON.stringify((error as UnprocessableEntityException).getResponse()),
    ).toContain('REGISTRATION_OFFERING_SCOPE_MISSING');
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-007 refuses offerings that span two schools', async () => {
    state.offerings[1].organization_id = 'school-b';
    await expect(commit()).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-007 refuses an offering with no declared capacity instead of defaulting it', async () => {
    state.offerings[0].max_enrollment = null;
    await expect(commit()).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-007 refuses a caller whose role row is scoped to another school', async () => {
    await expect(
      commit(
        {},
        universityTestRequest(TENANT, 'user-1', 'registrar', 'school-other'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-007 does not see offerings from another tenant', async () => {
    state.offerings[0].tenant_id = 'tenant-2';
    await expect(
      commit({}, universityTestRequest(TENANT, 'user-1', 'registrar')),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(state.reservations).toHaveLength(0);
  });

  it('FR-007 refuses a learner who already holds a seat in a requested offering', async () => {
    await commit();
    await expect(
      commit({ intent_id: 'intent-2', base_version: 1 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(state.reservations).toHaveLength(2);
  });

  it('FR-007 DTO rejects an empty or duplicated offering list', () => {
    const empty = validateSync(
      plainToInstance(
        CommitTertiaryRegistrationDto,
        body({ offering_ids: [] }),
      ),
    );
    const dup = validateSync(
      plainToInstance(
        CommitTertiaryRegistrationDto,
        body({ offering_ids: ['off-a', 'off-a'] }),
      ),
    );
    expect(empty.length).toBeGreaterThan(0);
    expect(dup.length).toBeGreaterThan(0);
  });
});
