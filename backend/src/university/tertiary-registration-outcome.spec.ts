import { UniversityRegistrationAdmittedCommitService } from './university-registration-admitted-commit.service';
import { UniversityRegistrationGrantGate } from './university-registration-grant.helper';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CommitTertiaryRegistrationDto } from './dto/tertiary-registration-commit.dto';
import { TertiaryRegistrationController } from './tertiary-registration.controller';
import { UniversityTertiaryRegistrationService } from './university-registration-commit.service';
import {
  TertiaryRegistrationFeePolicy,
  UnboundTertiaryRegistrationFeePolicy,
  planFeeObligations,
  type TertiaryFeePolicyBinding,
} from './university-registration-fee-policy';
import { planCourseOutcomes } from './university-registration-outcome.helper';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';

/*
 * FR-007 / FR-008 / US-88.5 / BP-BLUEPRINT-0507-001: truthful per-course and fee
 * outcomes of a registration commit, through the real controller and service.
 * The in-memory double rolls every write back when the transaction throws, so a
 * refusal is checked for zero rows of any kind.
 */

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const YEAR = 'year-1';
const LEARNER = 'learner-1';
const OTHER_LEARNER = 'learner-9';
const OFF_A = 'off-a';
const OFF_B = 'off-b';
const OFF_C = 'off-c';

const offering = (id: string, max: number) => ({
  id,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  academic_year_id: YEAR,
  semester: 1,
  is_active: true,
  max_enrollment: max,
  current_enrollment: 0,
});

function fixture(): Tables {
  return {
    // C is full: one seat, held by another learner.
    course_offerings: [
      offering(OFF_A, 5),
      offering(OFF_B, 5),
      offering(OFF_C, 1),
    ],
    tertiary_registration_aggregates: [
      {
        id: 'agg-other',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: OTHER_LEARNER,
        academic_year_id: YEAR,
        semester: 1,
        intent_id: 'intent-other',
        base_version: 0,
        status: 'committed',
        all_or_none: true,
        fee_decision: 'no_approved_fee_policy',
      },
    ],
    tertiary_course_reservations: [
      {
        id: 'res-other-c',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        aggregate_id: 'agg-other',
        offering_id: OFF_C,
        student_id: OTHER_LEARNER,
        outcome: 'reserved',
      },
    ],
    tertiary_registration_transitions: [],
    tertiary_registration_course_outcomes: [],
    tertiary_registration_fee_obligations: [],
    audit_logs: [],
  };
}

/** A bound fee policy double: obligations for A and C in one currency. */
const boundPolicy = (
  requirements: { offeringId: string; amount: string; currency: string }[] = [
    { offeringId: OFF_A, amount: '1500.50', currency: 'KES' },
    { offeringId: OFF_C, amount: '900', currency: 'KES' },
  ],
): TertiaryRegistrationFeePolicy => ({
  resolve: () =>
    Promise.resolve<TertiaryFeePolicyBinding>({
      bound: true,
      policyKey: 'FEE-TERTIARY',
      policyVersion: 3,
      requirements,
    }),
});

async function setup(
  fees: TertiaryRegistrationFeePolicy = new UnboundTertiaryRegistrationFeePolicy(),
) {
  const tables = fixture();
  const prisma = buildTertiaryPrisma(tables);
  const moduleRef = await Test.createTestingModule({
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
      { provide: PrismaService, useValue: prisma },
      { provide: TertiaryRegistrationFeePolicy, useValue: fees },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const controller = moduleRef.get(TertiaryRegistrationController);
  const asRegistrar = (school: string | null = SCHOOL) =>
    universityTestRequest(TENANT, 'registrar-1', 'registrar', school);
  const body = (intent: string, over: Record<string, unknown> = {}) =>
    ({
      intent_id: intent,
      student_id: LEARNER,
      academic_year_id: YEAR,
      semester: 1,
      base_version: 0,
      offering_ids: [OFF_A, OFF_B, OFF_C],
      all_or_none: true,
      ...over,
    }) as CommitTertiaryRegistrationDto;
  const commit = (intent: string, over: Record<string, unknown> = {}) =>
    controller.commitRegistration(body(intent, over), asRegistrar());
  return { tables, controller, asRegistrar, body, commit };
}

type Harness = Awaited<ReturnType<typeof setup>>;

async function refusal(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return (
      error as {
        getResponse: () => {
          code?: string;
          details?: { diagnostics?: unknown; reason?: string } | null;
        };
      }
    ).getResponse();
  }
  return undefined;
}

/** Rows written for LEARNER (the other learner's fixture rows are excluded). */
const learnerRows = (h: Harness) =>
  h.tables.tertiary_registration_aggregates.filter(
    (a) => a.student_id === LEARNER,
  ).length +
  h.tables.tertiary_course_reservations.filter((r) => r.student_id === LEARNER)
    .length +
  h.tables.tertiary_registration_course_outcomes.length +
  h.tables.tertiary_registration_fee_obligations.length +
  h.tables.audit_logs.length;

const releaseSeatC = (h: Harness) => {
  h.tables.tertiary_course_reservations[0].outcome = 'dropped';
};

describe('FR-007 / FR-008 / US-88.5 registration commit outcomes (BP-BLUEPRINT-0507-001)', () => {
  it('FR-007 the commit DTO requires the explicit all_or_none boolean', () => {
    const base = {
      intent_id: 'i-1',
      student_id: '00000000-0000-4000-8000-000000000001',
      academic_year_id: '00000000-0000-4000-8000-000000000002',
      semester: 1,
      base_version: 0,
      offering_ids: ['00000000-0000-4000-8000-000000000003'],
    };
    const missing = validateSync(
      plainToInstance(CommitTertiaryRegistrationDto, base),
    );
    expect(missing.map((e) => e.property)).toContain('all_or_none');
    const notBoolean = validateSync(
      plainToInstance(CommitTertiaryRegistrationDto, {
        ...base,
        all_or_none: 'yes',
      }),
    );
    expect(notBoolean.map((e) => e.property)).toContain('all_or_none');
    expect(
      validateSync(
        plainToInstance(CommitTertiaryRegistrationDto, {
          ...base,
          all_or_none: false,
        }),
      ),
    ).toHaveLength(0);
  });

  it('FR-007 a partial intent commits only courses with seats and persists a typed outcome for every requested course', async () => {
    const h = await setup();
    const result = await h.commit('intent-partial', { all_or_none: false });
    expect(result).toMatchObject({
      status: 'partial',
      aggregate_status: 'partial',
      all_or_none: false,
      complete: false,
    });
    expect(result.reservations.map((r) => r.offering_id)).toEqual([
      OFF_A,
      OFF_B,
    ]);
    expect(result.course_outcomes).toEqual([
      { offering_id: OFF_A, outcome: 'committed', reason: null },
      { offering_id: OFF_B, outcome: 'committed', reason: null },
      { offering_id: OFF_C, outcome: 'not_committed', reason: 'capacity_full' },
    ]);
    const outcomes = h.tables.tertiary_registration_course_outcomes;
    expect(outcomes).toHaveLength(3);
    expect(outcomes.every((o) => o.tenant_id === TENANT)).toBe(true);
    expect(outcomes.every((o) => o.organization_id === SCHOOL)).toBe(true);
    expect(outcomes.find((o) => o.offering_id === OFF_C)).toMatchObject({
      outcome: 'not_committed',
      reason: 'capacity_full',
    });
    // The full course gets no seat and its projection is untouched.
    expect(
      h.tables.tertiary_course_reservations.filter(
        (r) => r.student_id === LEARNER,
      ),
    ).toHaveLength(2);
    expect(
      h.tables.course_offerings.find((o) => o.id === OFF_C)?.current_enrollment,
    ).toBe(0);
  });

  it('FR-007 with no approved fee policy creates no obligation and says so', async () => {
    const h = await setup();
    const result = await h.commit('intent-nofee', { all_or_none: false });
    expect(result.fee).toEqual({
      decision: 'no_approved_fee_policy',
      obligations: [],
    });
    expect(h.tables.tertiary_registration_fee_obligations).toHaveLength(0);
    expect(
      h.tables.tertiary_registration_aggregates.find(
        (a) => a.intent_id === 'intent-nofee',
      ),
    ).toMatchObject({ fee_decision: 'no_approved_fee_policy' });
  });

  it('FR-007 writes one in-transaction audit row with counts and no fee amounts', async () => {
    const h = await setup(boundPolicy());
    await h.commit('intent-audit', { all_or_none: false });
    expect(h.tables.audit_logs).toHaveLength(1);
    const [audit] = h.tables.audit_logs;
    expect(audit).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      action: 'tertiary.registration.committed',
    });
    expect(JSON.stringify(audit.changes)).not.toContain('1500');
  });

  it('FR-007 every new read and write is predicated on tenant and leaf school', async () => {
    const h = await setup();
    // A same-tenant reservation in another school must not consume a seat here.
    h.tables.tertiary_course_reservations.push({
      id: 'res-foreign',
      tenant_id: TENANT,
      organization_id: OTHER_SCHOOL,
      aggregate_id: 'agg-foreign',
      offering_id: OFF_A,
      student_id: 'learner-x',
      outcome: 'reserved',
    });
    h.tables.course_offerings[0].max_enrollment = 1;
    const result = await h.commit('intent-scope', {
      offering_ids: [OFF_A, OFF_B],
    });
    expect(result.status).toBe('committed');
    expect(result.complete).toBe(true);
  });

  it('FR-008 an all-or-none intent with one full course returns 409 with per-course diagnostics and commits zero rows of any kind', async () => {
    const h = await setup(boundPolicy());
    const refused = await refusal(h.commit('intent-aon-1'));
    expect(refused?.code).toBe('TERTIARY.REGISTRATION.CAPACITY_CONFLICT');
    expect(refused?.details?.diagnostics).toEqual([
      { offering_id: OFF_A, reason: 'committed_nothing' },
      { offering_id: OFF_B, reason: 'committed_nothing' },
      { offering_id: OFF_C, reason: 'capacity_full' },
    ]);
    expect(learnerRows(h)).toBe(0);
    expect(h.tables.course_offerings.map((o) => o.current_enrollment)).toEqual([
      0, 0, 0,
    ]);
  });

  it('FR-008 a partial intent with no free seat anywhere refuses with diagnostics and writes nothing', async () => {
    const h = await setup();
    const refused = await refusal(
      h.commit('intent-none', { offering_ids: [OFF_C], all_or_none: false }),
    );
    expect(refused?.code).toBe('TERTIARY.REGISTRATION.CAPACITY_CONFLICT');
    expect(refused?.details?.diagnostics).toEqual([
      { offering_id: OFF_C, reason: 'capacity_full' },
    ]);
    expect(learnerRows(h)).toBe(0);
  });

  it('FR-008 after a seat is released a separately authorised corrected intent commits all courses atomically with their conditional fee identities', async () => {
    const h = await setup(boundPolicy());
    await refusal(h.commit('intent-aon-1'));
    releaseSeatC(h);
    const corrected = await h.commit('intent-aon-2');
    expect(corrected).toMatchObject({
      status: 'committed',
      aggregate_status: 'committed',
      all_or_none: true,
      complete: true,
    });
    expect(corrected.reservations.map((r) => r.offering_id)).toEqual([
      OFF_A,
      OFF_B,
      OFF_C,
    ]);
    expect(corrected.fee.decision).toBe('obligation_recorded');
    expect(
      corrected.fee.obligations.map((o) => [
        o.offering_id,
        o.amount,
        o.currency,
        o.status,
      ]),
    ).toEqual([
      [OFF_A, '1500.5', 'KES', 'conditional'],
      [OFF_C, '900', 'KES', 'conditional'],
    ]);
    // Exactly the declared capacity: one seat each, C now at its single seat.
    expect(
      h.tables.course_offerings.find((o) => o.id === OFF_C)?.current_enrollment,
    ).toBe(1);
  });

  it('FR-008 a lost response replays the same committed set, outcomes and fee identities with no second write', async () => {
    const h = await setup(boundPolicy());
    releaseSeatC(h);
    const first = await h.commit('intent-lost');
    const rowsAfterFirst = learnerRows(h);
    const again = await h.commit('intent-lost');
    expect(again.status).toBe('replayed');
    expect(again.aggregate_status).toBe('committed');
    expect(again.aggregate_id).toBe(first.aggregate_id);
    expect(again.reservations).toEqual(first.reservations);
    expect(again.course_outcomes).toEqual(first.course_outcomes);
    expect(again.fee).toEqual(first.fee);
    expect(learnerRows(h)).toBe(rowsAfterFirst);
  });

  it('FR-008 the same intent with a different flag or course set is refused as a reused intent', async () => {
    const h = await setup();
    await h.commit('intent-reuse', { all_or_none: false });
    const flipped = await refusal(h.commit('intent-reuse'));
    expect(flipped?.code).toBe('INTENT_ID_REUSED');
    const other = await refusal(
      h.commit('intent-reuse', { all_or_none: false, offering_ids: [OFF_A] }),
    );
    expect(other?.code).toBe('INTENT_ID_REUSED');
  });

  it('FR-008 a replay from a caller outside the aggregate school is refused', async () => {
    const h = await setup();
    await h.commit('intent-scope-replay', { all_or_none: false });
    const refused = await refusal(
      h.controller.commitRegistration(
        h.body('intent-scope-replay', { all_or_none: false }),
        h.asRegistrar(OTHER_SCHOOL),
      ),
    );
    expect(refused?.code).toBe('REGISTRATION_SCHOOL_SCOPE_REFUSED');
  });

  it('US-88.5 several courses with one capacity conflict and a fee rule return truthful per-course state, an exact obligation only for committed courses and no paid status', async () => {
    const h = await setup(boundPolicy());
    const result = await h.commit('intent-us885', { all_or_none: false });
    expect(result.complete).toBe(false);
    expect(
      result.course_outcomes.map((o) => [o.offering_id, o.outcome]),
    ).toEqual([
      [OFF_A, 'committed'],
      [OFF_B, 'committed'],
      [OFF_C, 'not_committed'],
    ]);
    // The policy requires A and C; C was not committed, so only A gets an obligation.
    expect(result.fee.decision).toBe('obligation_recorded');
    expect(result.fee.obligations).toHaveLength(1);
    expect(result.fee.obligations[0]).toMatchObject({
      offering_id: OFF_A,
      amount: '1500.5',
      currency: 'KES',
      status: 'conditional',
    });
    const stored = h.tables.tertiary_registration_fee_obligations;
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      fee_policy_key: 'FEE-TERTIARY',
      fee_policy_version: 3,
      status: 'conditional',
    });
    expect(JSON.stringify(result)).not.toMatch(/paid/i);
    expect(JSON.stringify(stored)).not.toMatch(/paid/i);
  });

  it('US-88.5 all-or-none with C full commits nothing; the corrected intent after release commits A, B and C; the lost response reconciles that set', async () => {
    const h = await setup(boundPolicy());
    const refused = await refusal(h.commit('intent-us885-1'));
    expect(refused?.code).toBe('TERTIARY.REGISTRATION.CAPACITY_CONFLICT');
    expect(learnerRows(h)).toBe(0);
    releaseSeatC(h);
    const corrected = await h.commit('intent-us885-2');
    expect(corrected.status).toBe('committed');
    const replay = await h.commit('intent-us885-2');
    expect(replay).toEqual({ ...corrected, status: 'replayed' });
    expect(
      h.tables.tertiary_course_reservations.filter(
        (r) => r.student_id === LEARNER,
      ),
    ).toHaveLength(3);
  });

  it('US-88.5 a fee binding that mixes currencies or carries a bad amount refuses the whole commit with zero rows', async () => {
    const mixed = await setup(
      boundPolicy([
        { offeringId: OFF_A, amount: '10', currency: 'KES' },
        { offeringId: OFF_B, amount: '10', currency: 'UGX' },
      ]),
    );
    const refusedMixed = await refusal(
      mixed.commit('intent-mixed', { all_or_none: false }),
    );
    expect(refusedMixed?.code).toBe('TERTIARY.REGISTRATION.FEE_POLICY_INVALID');
    expect(refusedMixed?.details?.reason).toBe('fee_currency_mixed');
    expect(learnerRows(mixed)).toBe(0);

    const bad = await setup(
      boundPolicy([{ offeringId: OFF_A, amount: '1e3', currency: 'KES' }]),
    );
    const refusedBad = await refusal(
      bad.commit('intent-bad', { all_or_none: false }),
    );
    expect(refusedBad?.details?.reason).toBe('fee_amount_invalid');
    expect(learnerRows(bad)).toBe(0);
  });

  it('US-88.5 pure plans: unbound policy decides no_approved_fee_policy; all-or-none diagnostics name every course', () => {
    expect(
      planFeeObligations({ bound: false }, [OFF_A], [OFF_A]),
    ).toMatchObject({ ok: true, decision: 'no_approved_fee_policy' });
    expect(
      planFeeObligations(
        { bound: true, policyKey: 'P', policyVersion: 1, requirements: [] },
        [OFF_A],
        [OFF_A],
      ),
    ).toMatchObject({ ok: true, decision: 'not_required', obligations: [] });
    expect(
      planCourseOutcomes(
        'i',
        [
          { offeringId: OFF_B, seatsRemaining: 1 },
          { offeringId: OFF_A, seatsRemaining: 0 },
        ],
        true,
      ),
    ).toEqual({
      status: 'refused',
      diagnostics: [
        { offering_id: OFF_A, reason: 'capacity_full' },
        { offering_id: OFF_B, reason: 'committed_nothing' },
      ],
    });
  });
});
