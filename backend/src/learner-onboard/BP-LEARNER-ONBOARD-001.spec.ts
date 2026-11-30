import 'reflect-metadata';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { ENROLMENT_FORBIDDEN_EFFECTS } from '../enrolment-create/enrolment-side-effect.guard';
import { ChildConsentPolicyService } from '../students/child-consent-policy.service';
import { CHILD_CONSENT_SETTING_CATEGORY } from '../students/child-consent-policy.types';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import { LearnerOnboardService } from './learner-onboard.service';
import { LearnerOnboardController } from './learner-onboard.controller';
import { LearnerOnboardDto } from './dto/learner-onboard.dto';
import { LearnerOnboardResultDto } from './dto/learner-onboard-result.dto';
import {
  RESPONSE_DTO_KEY,
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import {
  EXISTING_LEARNER_PREREQUISITE_KIND,
  LEARNER_ONBOARD_WRITE_SURFACE,
  type LearnerOnboardInput,
  reconcileDecision,
} from './learner-onboard.helper';

/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1, OWNER_DECISIONS_2026-10-07.md:713): one learner,
 * typed by the school administrator; validate then commit; the school learner number is
 * the unique key; a name-only match never merges; minimum data only; the membership is
 * created through the BP-ENROLMENT-CREATE-001 rules. The fake transaction matches every
 * `where`, so a dropped tenant or school predicate changes the outcome.
 */

const TENANT_A = '00000000-0000-4000-8000-00000000000a';
const TENANT_B = '00000000-0000-4000-8000-00000000000b';
const SCHOOL_A = '10000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '10000000-0000-4000-8000-00000000000b';
const ADMIN = '20000000-0000-4000-8000-000000000001';
const COHORT = '30000000-0000-4000-8000-000000000001';
const CALENDAR = '30000000-0000-4000-8000-0000000000ca';
const INTENT = '40000000-0000-4000-8000-000000000001';
const OTHER_INTENT = '40000000-0000-4000-8000-000000000002';

type Row = Record<string, unknown>;
type State = Record<string, Row[]>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const actual = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { not?: unknown; in?: unknown[] };
      if ('not' in c) return actual !== c.not;
      if (Array.isArray(c.in)) return c.in.includes(actual);
    }
    return actual === cond;
  });
}

function seed(): State {
  return {
    enrolment_prerequisite_policy_versions: [
      {
        id: 'pol-a',
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        status: 'published',
        configuration: {
          prerequisite_kinds: [
            'ACCEPTED_OFFER',
            EXISTING_LEARNER_PREREQUISITE_KIND,
          ],
        },
      },
    ],
    academic_cohort_versions: [
      {
        id: COHORT,
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        status: 'published',
        calendar_version_id: CALENDAR,
      },
    ],
    students: [],
    enrolment_prerequisite_records: [],
    enrolment_memberships: [],
    tenant_settings: [],
    parental_consents: [],
  };
}

/** A tenant child-consent policy row exactly as tenant_settings stores it. */
function consentPolicy(settings: Row): Row {
  return {
    id: 'cp-a',
    tenant_id: TENANT_A,
    setting_category: CHILD_CONSENT_SETTING_CATEGORY,
    settings: { enabled: true, minor_age_threshold: 18, ...settings },
  };
}

function learner(over: Row): Row {
  return {
    id: `st-${Math.random().toString(16).slice(2)}`,
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    admission_number: 'ADM-1',
    first_name: 'Amina',
    middle_name: null,
    last_name: 'Okafor',
    date_of_birth: new Date('2015-03-15T00:00:00.000Z'),
    gender: 'female',
    current_status: 'active',
    deleted_at: null,
    ...over,
  };
}

let seq = 0;

/**
 * A Prisma stand-in whose $transaction rolls the whole state back on a throw. The
 * consent policy service is the real one (it reads tenant_settings in the transaction);
 * the seat reservation is the real StudentSeatReservation over a quota store that
 * refuses past `seatLimit` with the denial the reservation passes in.
 */
function harness(state: State, opts: { seatLimit?: number } = {}) {
  const writes: Array<[string, string]> = [];
  const touched: string[] = [];
  const delegate = (name: string) => ({
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      touched.push(name);
      return state[name].find((r) => matches(r, where)) ?? null;
    }),
    create: jest.fn(async ({ data }: { data: Row }) => {
      writes.push([name, 'create']);
      const defaults: Row =
        name === 'enrolment_prerequisite_records' ? { consumed_at: null } : {};
      const row = {
        id: `${name}-${++seq}`,
        created_at: new Date('2027-01-11T08:00:00.000Z'),
        ...defaults,
        ...data,
      };
      state[name].push(row);
      return row;
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      writes.push([name, 'updateMany']);
      const rows = state[name].filter((r) => matches(r, where));
      rows.forEach((r) => Object.assign(r, data));
      return { count: rows.length };
    }),
  });
  const tx: Record<string, unknown> = { $executeRaw: jest.fn(async () => 1) };
  for (const name of Object.keys(state)) tx[name] = delegate(name);
  // Any delegate the code might reach for a forbidden effect is a recorded write.
  for (const names of Object.values(ENROLMENT_FORBIDDEN_EFFECTS)) {
    for (const name of names) {
      tx[name] = new Proxy(
        {},
        { get: (_t, method: string) => () => writes.push([name, method]) },
      );
    }
  }
  const prisma = {
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'UTC' })),
    },
    $transaction: jest.fn(async (work: (t: unknown) => Promise<unknown>) => {
      const before = structuredClone(state);
      try {
        return await work(tx);
      } catch (error) {
        for (const key of Object.keys(state)) state[key] = before[key];
        throw error;
      }
    }),
  };
  const audit = {
    logAwait: jest.fn<Promise<void>, [unknown, unknown?]>(
      async () => undefined,
    ),
  };
  const quota = {
    reserveInTransaction: jest.fn(
      async (
        _tx: unknown,
        tenantId: string,
        _key: unknown,
        units: number,
        _intent: string,
        deny?: (usage: { limit: number; inUse: number }) => Error,
      ) => {
        const inUse = state.students.filter(
          (r) => r.tenant_id === tenantId && !r.deleted_at,
        ).length;
        if (opts.seatLimit !== undefined && inUse + units > opts.seatLimit) {
          throw deny
            ? deny({ limit: opts.seatLimit, inUse })
            : new Error('seat limit');
        }
        return { id: `seat-${++seq}` };
      },
    ),
    commitInTransaction: jest.fn(async () => undefined),
  };
  const consent = new ChildConsentPolicyService(prisma as never);
  const seats = new StudentSeatReservation(quota as never);
  return {
    prisma,
    audit,
    tx,
    writes,
    touched,
    quota,
    service: new LearnerOnboardService(
      prisma as never,
      audit as never,
      consent,
      seats,
    ),
  };
}

const grantAt = (school: string): SchoolCapabilityGrant => ({
  organizationId: school,
  role: 'school_administrator',
  capability: 'BP-LEARNER-ONBOARD-001',
});

function dto(over: Partial<LearnerOnboardDto> = {}): LearnerOnboardDto {
  return {
    mode: 'commit',
    learner_number: 'ADM-1',
    first_name: 'Amina',
    last_name: 'Okafor',
    date_of_birth: '2015-03-15',
    gender: 'female',
    cohort_version_id: COHORT,
    effective_from: '2027-01-11',
    intent_id: INTENT,
    ...over,
  };
}

/** The body bound to the path school, as the service hands it to the helpers. */
function input(over: Partial<LearnerOnboardDto> = {}): LearnerOnboardInput {
  return { ...dto(over), organization_id: SCHOOL_A };
}

describe('BP-LEARNER-ONBOARD-001 single-record onboarding', () => {
  it('commit creates the learner with minimum data, then one membership through the enrolment prerequisite', async () => {
    const state = seed();
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({
      outcome: 'CREATED',
      learner_action: 'CREATE',
    });
    expect(state.students).toHaveLength(1);
    const created = state.students[0];
    expect(Object.keys(created).sort()).toEqual(
      [
        'admission_number',
        'created_at',
        'current_status',
        'date_of_birth',
        'enrollment_date',
        'first_name',
        'gender',
        'id',
        'last_name',
        'middle_name',
        'organization_id',
        'tenant_id',
      ].sort(),
    );
    expect(created).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      admission_number: 'ADM-1',
    });
    expect(state.enrolment_prerequisite_records).toEqual([
      expect.objectContaining({
        learner_id: created.id,
        prerequisite_kind: EXISTING_LEARNER_PREREQUISITE_KIND,
        consumed_by_membership_id: state.enrolment_memberships[0].id,
      }),
    ]);
    expect(state.enrolment_memberships).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        organization_id: SCHOOL_A,
        learner_id: created.id,
        cohort_version_id: COHORT,
        calendar_version_id: CALENDAR,
        intent_id: INTENT,
        status: 'active',
      }),
    ]);
    expect(h.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'LearnerOnboarding',
        schoolId: SCHOOL_A,
        tenantId: TENANT_A,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    // The audit fact carries no name, number or date of birth.
    expect(JSON.stringify(h.audit.logAwait.mock.calls[0][0])).not.toMatch(
      /Amina|ADM-1|2015-03-15/,
    );
  });

  it('projects every outcome onto LearnerOnboardResultDto without dropping a field (FR-006)', async () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        LearnerOnboardController.prototype.onboard,
      ),
    ).toBe(LearnerOnboardResultDto);
    const h = harness(seed());
    const grants = [grantAt(SCHOOL_A)];
    const outcomes = [
      await h.service.onboard(
        TENANT_A,
        ADMIN,
        grants,
        SCHOOL_A,
        dto({ mode: 'validate', intent_id: undefined }),
      ),
      await h.service.onboard(TENANT_A, ADMIN, grants, SCHOOL_A, dto()),
      await h.service.onboard(TENANT_A, ADMIN, grants, SCHOOL_A, dto()),
    ];
    expect(outcomes.map((o) => o.outcome)).toEqual([
      'VALID',
      'CREATED',
      'REPLAYED',
    ]);
    for (const outcome of outcomes) {
      expect(undeclaredResponseKeys(LearnerOnboardResultDto, outcome)).toEqual(
        [],
      );
      expect(projectResponse(LearnerOnboardResultDto, outcome)).toEqual(
        outcome,
      );
    }
  });

  it('writes only its declared surface and never a guardian, payer, invoice, placement, email, marketing consent or role', async () => {
    const h = harness(seed());
    await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    const allowed = LEARNER_ONBOARD_WRITE_SURFACE.map(([d, m]) => `${d}.${m}`);
    expect(Array.from(h.writes).length).toBeGreaterThan(0);
    for (const [d, m] of h.writes) expect(allowed).toContain(`${d}.${m}`);
  });

  it('validate reports the outcome and writes nothing', async () => {
    const state = seed();
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto({ mode: 'validate', intent_id: undefined }),
    );
    expect(result).toEqual({
      mode: 'validate',
      outcome: 'VALID',
      learner_action: 'CREATE',
      learner_id: null,
    });
    expect(h.writes).toEqual([]);
    expect(h.audit.logAwait).not.toHaveBeenCalled();
  });

  it('reconciles a live learner of this school with the same number and identity, without overwriting it', async () => {
    const state = seed();
    const existing = learner({ id: 'st-existing', first_name: 'AMINA ' });
    state.students.push(existing);
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({
      outcome: 'RECONCILED',
      learner_id: 'st-existing',
    });
    expect(h.writes).not.toContainEqual(['students', 'create']);
    expect(state.students).toEqual([existing]);
  });

  it.each(['active', 'admitted', 'enrolled'])(
    'an existing learner with status %s reconciles (shared policy-v1 status set)',
    async (status) => {
      const state = seed();
      state.students.push(
        learner({ id: 'st-existing', current_status: status }),
      );
      const result = await harness(state).service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto(),
      );
      expect(result).toMatchObject({
        outcome: 'RECONCILED',
        learner_id: 'st-existing',
      });
    },
  );

  it('a name-only match under another number never merges: a new learner is created', async () => {
    const state = seed();
    state.students.push(
      learner({ id: 'st-namesake', admission_number: 'ADM-OTHER' }),
    );
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({ outcome: 'CREATED' });
    expect(result.learner_id).not.toBe('st-namesake');
    expect(state.students).toHaveLength(2);
  });

  it('the same number for a different person is refused and nothing is written', async () => {
    const state = seed();
    state.students.push(learner({ first_name: 'Chidi' }));
    const h = harness(state);
    await expect(
      h.service.onboard(TENANT_A, ADMIN, [grantAt(SCHOOL_A)], SCHOOL_A, dto()),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_ONBOARD_NUMBER_CONFLICT' },
    });
    expect(state.enrolment_memberships).toEqual([]);
  });

  it('a number held in a sibling school is refused in validate and commit without disclosing it', async () => {
    const state = seed();
    state.students.push(learner({ organization_id: SCHOOL_B }));
    const h = harness(state);
    for (const mode of ['validate', 'commit'] as const) {
      const error = await h.service
        .onboard(TENANT_A, ADMIN, [grantAt(SCHOOL_A)], SCHOOL_A, dto({ mode }))
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect(
        JSON.stringify((error as ConflictException).getResponse()),
      ).not.toContain(SCHOOL_B);
    }
    expect(state.students).toHaveLength(1);
    expect(state.enrolment_memberships).toEqual([]);
  });

  it('refuses a school outside the caller grant before any read (cross-school)', async () => {
    const h = harness(seed());
    await expect(
      h.service.onboard(TENANT_A, ADMIN, [grantAt(SCHOOL_A)], SCHOOL_B, dto()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('never reads another tenant: a tenant-B learner with the same number and school id is not reconciled', async () => {
    const state = seed();
    state.students.push(learner({ id: 'st-tenant-b', tenant_id: TENANT_B }));
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({ outcome: 'CREATED' });
    expect(result.learner_id).not.toBe('st-tenant-b');
    expect(state.enrolment_memberships[0]).toMatchObject({
      tenant_id: TENANT_A,
    });
  });

  it('a cohort version of another tenant is not found (cross-tenant)', async () => {
    const state = seed();
    state.academic_cohort_versions = [
      { ...state.academic_cohort_versions[0], tenant_id: TENANT_B },
    ];
    const h = harness(state);
    await expect(
      h.service.onboard(TENANT_A, ADMIN, [grantAt(SCHOOL_A)], SCHOOL_A, dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(state.students).toEqual([]);
  });

  it('replays the same intent with no second effect and refuses its reuse for other content', async () => {
    const state = seed();
    const h = harness(state);
    const first = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    const again = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto(),
    );
    expect(again).toMatchObject({
      outcome: 'REPLAYED',
      learner_id: first.learner_id,
    });
    expect(state.students).toHaveLength(1);
    expect(state.enrolment_memberships).toHaveLength(1);
    await expect(
      h.service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto({ learner_number: 'ADM-2' }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_ONBOARD_INTENT_REUSED' },
    });
    const other = await h.service.onboard(
      TENANT_A,
      ADMIN,
      [grantAt(SCHOOL_A)],
      SCHOOL_A,
      dto({ learner_number: 'ADM-2', intent_id: OTHER_INTENT }),
    );
    expect(other).toMatchObject({ outcome: 'CREATED' });
  });

  it('refuses without a published policy, or one that does not name the onboarding prerequisite kind', async () => {
    const none = seed();
    none.enrolment_prerequisite_policy_versions = [];
    await expect(
      harness(none).service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_NOT_CONFIGURED' },
    });
    const offerOnly = seed();
    offerOnly.enrolment_prerequisite_policy_versions[0].configuration = {
      prerequisite_kinds: ['ACCEPTED_OFFER'],
    };
    await expect(
      harness(offerOnly).service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED' },
    });
  });

  it('refuses a learner whose status does not permit a membership, and an existing active membership', async () => {
    const withdrawn = seed();
    withdrawn.students.push(learner({ current_status: 'withdrawn' }));
    await expect(
      harness(withdrawn).service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'LEARNER_ONBOARD_STATUS_NOT_ENROLLABLE' },
    });
    const enrolled = seed();
    enrolled.students.push(learner({ id: 'st-1' }));
    enrolled.enrolment_memberships.push({
      id: 'm-0',
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      learner_id: 'st-1',
      cohort_version_id: COHORT,
      status: 'active',
      intent_id: OTHER_INTENT,
    });
    await expect(
      harness(enrolled).service.onboard(
        TENANT_A,
        ADMIN,
        [grantAt(SCHOOL_A)],
        SCHOOL_A,
        dto(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'ENROLMENT_DUPLICATE_ACTIVE' },
    });
  });

  it('rolls every write back when the audit fact fails (one transaction)', async () => {
    const state = seed();
    const h = harness(state);
    h.audit.logAwait.mockRejectedValueOnce(new Error('audit down'));
    await expect(
      h.service.onboard(TENANT_A, ADMIN, [grantAt(SCHOOL_A)], SCHOOL_A, dto()),
    ).rejects.toThrow('audit down');
    expect(state.students).toEqual([]);
    expect(state.enrolment_memberships).toEqual([]);
    expect(state.enrolment_prerequisite_records).toEqual([]);
  });

  it('a deleted or foreign-school record under the number refuses (direct decision)', () => {
    expect(() =>
      reconcileDecision(learner({ deleted_at: new Date() }) as never, input()),
    ).toThrow(ConflictException);
    expect(() =>
      reconcileDecision(
        learner({ organization_id: SCHOOL_B }) as never,
        input(),
      ),
    ).toThrow(ConflictException);
  });

  it('a learner recorded without a date of birth or sex never reconciles on name alone (FR-006 minimum data)', () => {
    expect(() =>
      reconcileDecision(
        learner({ date_of_birth: null, gender: null }) as never,
        input(),
      ),
    ).toThrow(ConflictException);
  });
});

/**
 * Review findings R1-R3 (PR #656): onboarding creates a learner, so it applies exactly
 * what the canonical student sink (StudentsMutationsService.create) applies before the
 * insert: the tenant child-consent policy and its recorded legal basis, a tenant student
 * seat held before the insert and committed with the row, and the not-in-future date of
 * birth rule shared by student create and PATCH.
 */
describe('BP-LEARNER-ONBOARD-001 student-sink parity (consent, seat, date of birth)', () => {
  const grants = [grantAt(SCHOOL_A)];

  it('R1 a consent-enabled tenant refuses a minor without a guardian basis, in validate and commit, writing nothing', async () => {
    for (const mode of ['validate', 'commit'] as const) {
      const state = seed();
      state.tenant_settings.push(consentPolicy({}));
      const h = harness(state);
      await expect(
        h.service.onboard(TENANT_A, ADMIN, grants, SCHOOL_A, dto({ mode })),
      ).rejects.toMatchObject({
        response: { code: 'STUDENT.MINOR.GUARDIAN_REQUIRED' },
      });
      expect(state.students).toEqual([]);
      expect(state.enrolment_memberships).toEqual([]);
      expect(state.parental_consents).toEqual([]);
    }
  });

  it('R1 verifiable parental consent with no contact channel refuses (no legal basis)', async () => {
    const state = seed();
    state.tenant_settings.push(
      consentPolicy({
        consent_basis: 'verifiable_parental_consent',
        require_guardian_for_minor: false,
      }),
    );
    await expect(
      harness(state).service.onboard(TENANT_A, ADMIN, grants, SCHOOL_A, dto()),
    ).rejects.toMatchObject({
      response: { code: 'STUDENT.MINOR.CONSENT_REQUIRED' },
    });
    expect(state.students).toEqual([]);
  });

  it('R1 under school authorization the minor is created and the legal basis recorded on the same transaction', async () => {
    const state = seed();
    state.tenant_settings.push(
      consentPolicy({ require_guardian_for_minor: false }),
    );
    const h = harness(state);
    const result = await h.service.onboard(
      TENANT_A,
      ADMIN,
      grants,
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({ outcome: 'CREATED' });
    expect(state.parental_consents).toEqual([
      expect.objectContaining({
        tenant_id: TENANT_A,
        student_id: result.learner_id,
        consent_type: 'school_authorization',
        granted: true,
      }),
    ]);
  });

  it('R1 a consent policy of another tenant is never applied', async () => {
    const state = seed();
    state.tenant_settings.push({ ...consentPolicy({}), tenant_id: TENANT_B });
    const result = await harness(state).service.onboard(
      TENANT_A,
      ADMIN,
      grants,
      SCHOOL_A,
      dto(),
    );
    expect(result).toMatchObject({ outcome: 'CREATED' });
    expect(state.parental_consents).toEqual([]);
  });

  it('R2 a tenant at max_students refuses the new learner and writes nothing', async () => {
    const state = seed();
    state.students.push(
      learner({ id: 'st-full', admission_number: 'ADM-FULL' }),
    );
    const h = harness(state, { seatLimit: 1 });
    await expect(
      h.service.onboard(TENANT_A, ADMIN, grants, SCHOOL_A, dto()),
    ).rejects.toMatchObject({ response: { code: 'QUOTA.STUDENTS_LIMIT' } });
    expect(state.students).toHaveLength(1);
    expect(state.enrolment_memberships).toEqual([]);
    expect(state.enrolment_prerequisite_records).toEqual([]);
  });

  it('R2 the seat is held before the insert and committed with the created learner; a reconcile holds none', async () => {
    const state = seed();
    const h = harness(state, { seatLimit: 5 });
    const created = await h.service.onboard(
      TENANT_A,
      ADMIN,
      grants,
      SCHOOL_A,
      dto(),
    );
    expect(h.quota.reserveInTransaction).toHaveBeenCalledTimes(1);
    expect(h.quota.reserveInTransaction.mock.calls[0][1]).toBe(TENANT_A);
    expect(h.quota.commitInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      TENANT_A,
      expect.anything(),
      expect.any(String),
      `student:${created.learner_id}`,
      { tenantLocked: true },
    );
    // The tenant is full, but a reconcile creates no learner, so it needs no seat.
    const existing = seed();
    existing.students.push(learner({ id: 'st-existing' }));
    const again = harness(existing, { seatLimit: 1 });
    const reconciled = await again.service.onboard(
      TENANT_A,
      ADMIN,
      grants,
      SCHOOL_A,
      dto(),
    );
    expect(reconciled).toMatchObject({
      outcome: 'RECONCILED',
      learner_id: 'st-existing',
    });
    expect(again.quota.reserveInTransaction).not.toHaveBeenCalled();
  });

  it('R3 a future date of birth refuses with the student create/PATCH validator error before any read', async () => {
    const tomorrow = new Date(Date.now() + 2 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    for (const mode of ['validate', 'commit'] as const) {
      const h = harness(seed());
      const error = await h.service
        .onboard(
          TENANT_A,
          ADMIN,
          grants,
          SCHOOL_A,
          dto({ mode, date_of_birth: tomorrow }),
        )
        .catch((e: unknown) => e);
      expect(error).toMatchObject({
        response: {
          code: 'VALIDATION.FIELD_INVALID',
          message: 'date_of_birth cannot be in the future',
        },
      });
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
    }
  });
});

describe('BP-LEARNER-ONBOARD-001 contract', () => {
  const opts = { whitelist: true, forbidNonWhitelisted: true };

  it('accepts minimum data only: a national id, guardian or photo field is rejected', async () => {
    for (const extra of [
      'national_id',
      'guardian_phone',
      'photo_url',
      'address',
    ]) {
      const errors = await validate(
        plainToInstance(LearnerOnboardDto, { ...dto(), [extra]: 'x' }),
        opts,
      );
      expect(errors.map((e) => e.property)).toContain(extra);
    }
  });

  it('takes the school from the path: a body organization_id or tenant_id is rejected (FR-004)', async () => {
    for (const authority of ['organization_id', 'tenant_id']) {
      const errors = await validate(
        plainToInstance(LearnerOnboardDto, { ...dto(), [authority]: SCHOOL_A }),
        opts,
      );
      expect(errors.map((e) => e.property)).toContain(authority);
    }
  });

  it('commit requires intent_id; validate does not', async () => {
    const commit = await validate(
      plainToInstance(LearnerOnboardDto, dto({ intent_id: undefined })),
      opts,
    );
    expect(commit.map((e) => e.property)).toContain('intent_id');
    const check = await validate(
      plainToInstance(
        LearnerOnboardDto,
        dto({ mode: 'validate', intent_id: undefined }),
      ),
      opts,
    );
    expect(check).toEqual([]);
  });

  it('is admitted by BP-LEARNER-ONBOARD-001, which only the school administrator holds', () => {
    expect(
      Reflect.getMetadata(
        SCHOOL_CAPABILITY_KEY,
        LearnerOnboardController.prototype.onboard,
      ),
    ).toEqual(['BP-LEARNER-ONBOARD-001']);
    expect(rolesHolding('BP-LEARNER-ONBOARD-001')).toEqual([
      'school_administrator',
    ]);
  });

  it('delegates with the session tenant, actor and guard grants', async () => {
    const service = { onboard: jest.fn().mockResolvedValue({}) };
    const controller = new LearnerOnboardController(service as never);
    const grants = [grantAt(SCHOOL_A)];
    await controller.onboard(SCHOOL_A, dto(), {
      user: { sub: ADMIN, tenant_id: TENANT_A },
      tenantId: TENANT_A,
      schoolCapabilityGrants: grants,
    } as never);
    expect(service.onboard).toHaveBeenCalledWith(
      TENANT_A,
      ADMIN,
      grants,
      SCHOOL_A,
      dto(),
    );
  });
});
