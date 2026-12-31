import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import { TertiaryRegistrationLateTransitionDto } from './dto/tertiary-registration-transition.dto';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { universityTestRequest } from './university-test-context.spec-helper';
import { publishedLedgerTable } from './university-tertiary-prisma.spec-helper';
import { isAfterAddDropDeadline } from './university-registration-late-override.helper';

/*
 * FR-009 / US-88.6 / BP-BLUEPRINT-0508-001 (scenario BP-BLUEPRINT-0508-AC-001):
 * a drop or swap requested after add_drop_deadline proceeds only under an
 * approved late permission or accommodation AND the published override policy
 * version it names, applied inside the one Serializable transition transaction.
 * The in-memory Prisma double rolls the whole state back when the transaction
 * throws, so every refusal is checked for zero writes.
 */

type Row = Record<string, unknown>;

interface State {
  offerings: Row[];
  semesters: Row[];
  reservations: Row[];
  transitions: Row[];
  aggregates: Row[];
  policies: Row[];
  permissions: Row[];
  audit: Row[];
  /** FR-009 revalidation sources: learner, registration policy, course rules. */
  students: Row[];
  registrationPolicies: Row[];
  courseVersions: Row[];
  /** Published late policy versions; unset means every row in `policies`. */
  ledger?: Row[];
  seq: number;
}

const TENANT = 'tenant-1';
const YEAR = 'year-1';
const STUDENT = 'student-1';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const APPROVER = 'registrar-9';
const DAY = 24 * 60 * 60 * 1000;

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object' && 'in' in (cond as object)) {
      return (cond as { in: unknown[] }).in.includes(row[key]);
    }
    if (cond && typeof cond === 'object' && 'has' in (cond as object)) {
      return ((row[key] as unknown[]) ?? []).includes(
        (cond as { has: unknown }).has,
      );
    }
    if (cond && typeof cond === 'object' && 'lte' in (cond as object)) {
      return (
        (row[key] as Date).getTime() <= (cond as { lte: Date }).lte.getTime()
      );
    }
    if (cond && typeof cond === 'object' && 'not' in (cond as object)) {
      return (row[key] ?? null) !== (cond as { not: unknown }).not;
    }
    return (row[key] ?? null) === cond;
  });
}

function table(rows: () => Row[], prefix: string, state: State) {
  return {
    findFirst: ({ where }: { where: Row }) =>
      rows().find((r) => matches(r, where)) ?? null,
    findMany: ({ where }: { where: Row }) =>
      rows().filter((r) => matches(r, where)),
    count: ({ where }: { where: Row }) =>
      rows().filter((r) => matches(r, where)).length,
    create: ({ data }: { data: Row }) => {
      const row = {
        id: `${prefix}-${rows().length + 1}`,
        created_at: state.seq++,
        ...data,
      };
      rows().push(row);
      return row;
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows().filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    },
  };
}

function buildPrisma(state: State) {
  const tx = {
    tertiary_policy_facts: publishedLedgerTable(() => ({
      tertiary_registration_policies: state.registrationPolicies,
      tertiary_late_transition_policies: state.ledger ?? state.policies,
    })),
    semesters: table(() => state.semesters, 'sem', state),
    course_offerings: {
      ...table(() => state.offerings, 'off', state),
      findMany: ({ where }: { where: Row }) =>
        state.offerings
          .filter((o) => matches(o, where))
          .map((o) => ({ ...o, courses: { course_code: o.course_code } })),
    },
    tertiary_course_reservations: {
      ...table(() => state.reservations, 'res', state),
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
    },
    tertiary_registration_transitions: table(
      () => state.transitions,
      'tr',
      state,
    ),
    tertiary_registration_aggregates: table(
      () => state.aggregates,
      'agg',
      state,
    ),
    tertiary_late_transition_policies: table(
      () => state.policies,
      'pol',
      state,
    ),
    tertiary_late_transition_permissions: table(
      () => state.permissions,
      'perm',
      state,
    ),
    ...auditFactsFake(),
    audit_logs: table(() => state.audit, 'audit', state),
    students: table(() => state.students, 'stu', state),
    tertiary_registration_policies: table(
      () => state.registrationPolicies,
      'rpol',
      state,
    ),
    tertiary_course_versions: table(() => state.courseVersions, 'cv', state),
    tertiary_achievement_evidence: table(() => [], 'ev', state),
    tertiary_prerequisite_waivers: table(() => [], 'wv', state),
    tertiary_catalogue_publications: table(() => [], 'cat', state),
    tertiary_offering_publications: table(() => [], 'pub', state),
    tertiary_academic_period_versions: table(() => [], 'per', state),
    $queryRaw: () => Promise.resolve([]),
  };
  return {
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
    course_code: `${id}-code`,
    ...overrides,
  };
}

function policy(overrides: Row = {}): Row {
  return {
    id: 'pol-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: 3,
    status: 'published',
    transition_kinds: ['drop', 'swap'],
    academic_notation: 'LATE-CHANGE',
    notice_decision_required: true,
    refund_decision_required: true,
    published_at: new Date(Date.now() - 40 * DAY),
    ...overrides,
  };
}

function permission(overrides: Row = {}): Row {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: STUDENT,
    offering_id: 'off-a',
    target_offering_id: 'off-b',
    transition_kind: 'swap',
    basis: 'accommodation',
    policy_version: 3,
    status: 'approved',
    approved_by: APPROVER,
    approved_at: new Date(Date.now() - DAY),
    consumed_transition_id: null,
    ...overrides,
  };
}

/** A semester whose inclusive add/drop deadline ended three days ago. */
function lateState(): State {
  const now = Date.now();
  return {
    offerings: [
      offering('off-a', { current_enrollment: 1 }),
      offering('off-b', { current_enrollment: 1 }),
    ],
    semesters: [
      {
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date(now - 30 * DAY),
        add_drop_deadline: new Date(now - 3 * DAY),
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
      {
        id: 'res-other',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        aggregate_id: 'agg-x',
        transition_id: null,
        offering_id: 'off-b',
        student_id: 'student-2',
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
    policies: [policy()],
    permissions: [permission()],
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
    // A configured registration policy with no declared load kinds.
    registrationPolicies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        effective_from: new Date(now - 60 * DAY),
        load_limits: {},
      },
    ],
    courseVersions: ['off-a-code', 'off-b-code'].map((code) => ({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_key: code,
      version: 1,
      prerequisites: [],
      corequisites: [],
      load_units: {},
    })),
    seq: 1,
  };
}

const swapBody = (overrides: Record<string, unknown> = {}) => ({
  intent_id: 'late-swap-1',
  student_id: STUDENT,
  academic_year_id: YEAR,
  semester: 1,
  base_version: 1,
  offering_id: 'off-a',
  target_offering_id: 'off-b',
  capacity_version: 1,
  late_permission_id: '11111111-1111-4111-8111-111111111111',
  ...overrides,
});

function codeOf(error: unknown): unknown {
  const response = (error as { getResponse?: () => unknown }).getResponse?.();
  return (response as { code?: unknown } | undefined)?.code;
}

async function refusalCode(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return codeOf(error);
  }
  throw new Error('expected the transition to be refused');
}

function enrolledIn(state: State, offeringId: string): number {
  return state.reservations.filter(
    (r) =>
      r.student_id === STUDENT &&
      r.offering_id === offeringId &&
      r.outcome === 'reserved',
  ).length;
}

describe('FR-009 / BP-BLUEPRINT-0508-AC-001 Late swap with stale capacity and an approved accommodation applies the exact policy atomically', () => {
  let state: State;
  let service: UniversityRegistrationTransitionService;
  const context = () =>
    universityAuthorizationContext(universityTestRequest(TENANT, 'actor-1'));

  beforeEach(() => {
    state = lateState();
    service = new UniversityRegistrationTransitionService(
      buildPrisma(state) as unknown as PrismaService,
    );
  });

  it('refuses the stale capacity base with a typed conflict and leaves both seats, the permission and the audit trail untouched', async () => {
    const before = structuredClone(state);
    const code = await refusalCode(
      service.transition('swap', context(), swapBody({ capacity_version: 0 })),
    );
    expect(code).toBe('REGISTRATION_CAPACITY_CHANGED');
    expect(state.reservations).toEqual(before.reservations);
    expect(state.transitions).toHaveLength(0);
    expect(state.audit).toHaveLength(0);
    expect(state.permissions[0].consumed_transition_id).toBeNull();
    expect(enrolledIn(state, 'off-a')).toBe(1);
    expect(enrolledIn(state, 'off-b')).toBe(0);
  });

  it('after re-reading capacity, applies the exact transition and published override policy atomically', async () => {
    const result = await service.transition('swap', context(), swapBody());

    expect(result.status).toBe('applied');
    expect(result.late_override).toEqual({
      permission_id: '11111111-1111-4111-8111-111111111111',
      policy_version: 3,
      academic_notation: 'LATE-CHANGE',
      notice_decision: 'pending',
      refund_decision: 'pending',
    });
    // Exactly one seat: the old one is history, the new one is held.
    expect(enrolledIn(state, 'off-a')).toBe(0);
    expect(enrolledIn(state, 'off-b')).toBe(1);
    expect(state.reservations.find((r) => r.id === 'res-held')?.outcome).toBe(
      'dropped',
    );

    expect(state.transitions).toHaveLength(1);
    const row = state.transitions[0];
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'swap',
      late_policy_version: 3,
      late_permission_id: '11111111-1111-4111-8111-111111111111',
      academic_notation: 'LATE-CHANGE',
      notice_decision: 'pending',
      refund_decision: 'pending',
    });
    expect(state.permissions[0].consumed_transition_id).toBe(row.id);
    expect(state.audit).toHaveLength(1);
    expect(state.audit[0]).toMatchObject({
      action: 'tertiary.registration.swap',
      school_id: SCHOOL,
      changes: expect.objectContaining({
        late_policy_version: 3,
        late_permission_id: '11111111-1111-4111-8111-111111111111',
        notice_decision: 'pending',
        refund_decision: 'pending',
      }) as unknown,
    });
  });

  it('keeps notice and refund decisions as separate pending fields and applies no money', async () => {
    await service.transition('swap', context(), swapBody());
    const row = state.transitions[0];
    expect(Object.keys(row)).not.toEqual(
      expect.arrayContaining(['amount', 'refund_amount', 'fee_amount']),
    );
    expect(row.notice_decision).toBe('pending');
    expect(row.refund_decision).toBe('pending');
  });

  it('records not_required decisions exactly as the policy says, without inventing a notation', async () => {
    state.policies[0] = policy({
      academic_notation: null,
      notice_decision_required: false,
      refund_decision_required: false,
    });
    const result = await service.transition('swap', context(), swapBody());
    expect(result.late_override).toEqual({
      permission_id: '11111111-1111-4111-8111-111111111111',
      policy_version: 3,
      academic_notation: null,
      notice_decision: 'not_required',
      refund_decision: 'not_required',
    });
  });

  it('retry with the same intent returns the same transition identity and consumes nothing more', async () => {
    const first = await service.transition('swap', context(), swapBody());
    const again = await service.transition('swap', context(), swapBody());
    expect(again.status).toBe('replayed');
    expect(again.transition_id).toBe(first.transition_id);
    expect(again.late_override).toEqual(first.late_override);
    expect(state.transitions).toHaveLength(1);
    expect(state.audit).toHaveLength(1);
  });

  it('refuses the whole late swap when the target is full: the learner keeps the old seat', async () => {
    state.offerings[1].max_enrollment = 1;
    const code = await refusalCode(
      service.transition('swap', context(), swapBody()),
    );
    expect(code).toBe('REGISTRATION_CAPACITY_FULL');
    expect(enrolledIn(state, 'off-a')).toBe(1);
    expect(enrolledIn(state, 'off-b')).toBe(0);
    expect(state.permissions[0].consumed_transition_id).toBeNull();
  });

  it('allows a late drop with an approved late permission under the exact policy', async () => {
    state.permissions[0] = permission({
      transition_kind: 'drop',
      target_offering_id: null,
      basis: 'late_permission',
    });
    const result = await service.transition(
      'drop',
      context(),
      swapBody({
        intent_id: 'late-drop-1',
        target_offering_id: undefined,
      }),
    );
    expect(result.status).toBe('applied');
    expect(result.late_override?.policy_version).toBe(3);
    expect(enrolledIn(state, 'off-a')).toBe(0);
  });

  it('US-88.6 FR-009 a late swap still revalidates the gained course: an unmet prerequisite refuses and consumes nothing', async () => {
    state.courseVersions[1].prerequisites = ['MA100'];
    const code = await refusalCode(
      service.transition('swap', context(), swapBody()),
    );
    expect(code).toBe('REGISTRATION_PREDICATE_REFUSED');
    expect(state.permissions[0].consumed_transition_id).toBeNull();
    expect(state.transitions).toHaveLength(0);
    expect(enrolledIn(state, 'off-a')).toBe(1);
  });

  it('BP-BLUEPRINT-0508-001 BP-BLUEPRINT-0508-AC-001 BP-BLUEPRINT-0508-ADD-001 BP-BLUEPRINT-0508-ADD-AC-001 BP-BLUEPRINT-0508-CORRECT-001 BP-BLUEPRINT-0508-CORRECT-AC-001 US-88.6: late swap applies the exact policy atomically and add and correct succeed or refuse without partial effects', async () => {
    // AC-001: a stale capacity base on a late swap changes nothing; the re-read swap applies atomically.
    const untouched = structuredClone(state);
    expect(
      await refusalCode(
        service.transition(
          'swap',
          context(),
          swapBody({ capacity_version: 0 }),
        ),
      ),
    ).toBe('REGISTRATION_CAPACITY_CHANGED');
    expect(state).toEqual(untouched);
    const swapped = await service.transition('swap', context(), swapBody());
    expect(swapped.late_override).toMatchObject({
      policy_version: 3,
      notice_decision: 'pending',
      refund_decision: 'pending',
    });
    expect(enrolledIn(state, 'off-a')).toBe(0);
    expect(enrolledIn(state, 'off-b')).toBe(1);
    expect(state.transitions).toHaveLength(1);

    // ADD / CORRECT: valid fixture, adverse cases, retry identity.
    const wrongAuthority = universityAuthorizationContext(
      universityTestRequest(TENANT, 'actor-1', 'registrar', OTHER_SCHOOL),
    );
    for (const kind of ['add', 'correct'] as const) {
      state = lateState();
      state.semesters[0].add_drop_deadline = new Date(Date.now() + 5 * DAY);
      state.offerings.push(offering('off-c', { course_code: 'off-c-code' }));
      state.courseVersions.push({
        ...state.courseVersions[0],
        course_key: 'off-c-code',
      });
      service = new UniversityRegistrationTransitionService(
        buildPrisma(state) as unknown as PrismaService,
      );
      const req = (over: Row = {}) =>
        swapBody({
          intent_id: `${kind}-1`,
          late_permission_id: undefined,
          offering_id: kind === 'add' ? 'off-c' : 'off-a',
          target_offering_id: kind === 'add' ? undefined : 'off-c',
          capacity_version: 0,
          ...over,
        });
      const adverse: [string, Row, unknown][] = [
        ['stale base', { base_version: 0 }, 'STALE_REGISTRATION_BASE'],
        [
          'capacity change',
          { capacity_version: 4 },
          'REGISTRATION_CAPACITY_CHANGED',
        ],
      ];
      for (const [, over, code] of adverse) {
        const before = structuredClone(state);
        expect(
          await refusalCode(service.transition(kind, context(), req(over))),
        ).toBe(code);
        expect(state).toEqual(before);
      }
      const beforeAuthority = structuredClone(state);
      await expect(
        service.transition(kind, wrongAuthority, req()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(state).toEqual(beforeAuthority);
      state.semesters[0].add_drop_deadline = new Date(Date.now() - 3 * DAY);
      const beforeClosed = structuredClone(state);
      expect(
        await refusalCode(service.transition(kind, context(), req())),
      ).toBe('REGISTRATION_WINDOW_CLOSED');
      expect(state).toEqual(beforeClosed);

      state.semesters[0].add_drop_deadline = new Date(Date.now() + 5 * DAY);
      const first = await service.transition(kind, context(), req());
      expect(first).toMatchObject({ status: 'applied', kind });
      expect(enrolledIn(state, 'off-c')).toBe(1);
      // add keeps the prior membership; correct moves it but keeps the row as history.
      expect(state.reservations.find((r) => r.id === 'res-held')?.outcome).toBe(
        kind === 'add' ? 'reserved' : 'dropped',
      );
      const snapshot = structuredClone(state);
      const retry = await service.transition(kind, context(), req());
      expect(retry).toMatchObject({
        status: 'replayed',
        transition_id: first.transition_id,
      });
      expect(state).toEqual(snapshot);
    }
  });

  describe('deny by default', () => {
    it('keeps the closed-window refusal when no late permission is supplied', async () => {
      const code = await refusalCode(
        service.transition(
          'swap',
          context(),
          swapBody({ late_permission_id: undefined }),
        ),
      );
      expect(code).toBe('REGISTRATION_WINDOW_CLOSED');
      expect(state.transitions).toHaveLength(0);
    });

    it('refuses when the named policy version is not published', async () => {
      state.policies[0] = policy({ status: 'draft', published_at: null });
      const code = await refusalCode(
        service.transition('swap', context(), swapBody()),
      );
      expect(code).toBe('TERTIARY.LATE_POLICY.NOT_PUBLISHED');
      expect(state.transitions).toHaveLength(0);
      expect(enrolledIn(state, 'off-a')).toBe(1);
    });

    it('refuses a policy row whose version has no publication in the ledger', async () => {
      state.ledger = [];
      expect(
        await refusalCode(service.transition('swap', context(), swapBody())),
      ).toBe('TERTIARY.LATE_POLICY.NOT_PUBLISHED');
      expect(state.transitions).toHaveLength(0);
    });

    it('refuses when the published policy does not cover the transition kind', async () => {
      state.policies[0] = policy({ transition_kinds: ['drop'] });
      expect(
        await refusalCode(service.transition('swap', context(), swapBody())),
      ).toBe('TERTIARY.LATE_POLICY.NOT_PUBLISHED');
    });

    it.each([
      ['not approved', { status: 'pending' }],
      ['revoked', { status: 'revoked' }],
      ['bound to another offering', { offering_id: 'off-z' }],
      ['bound to another swap target', { target_offering_id: 'off-z' }],
      ['bound to another learner', { student_id: 'student-2' }],
      ['bound to another transition kind', { transition_kind: 'drop' }],
      ['in another school', { organization_id: OTHER_SCHOOL }],
      ['in another tenant', { tenant_id: 'tenant-2' }],
      ['already consumed', { consumed_transition_id: 'tr-old' }],
    ])('refuses a permission that is %s', async (_label, overrides: Row) => {
      state.permissions[0] = permission(overrides);
      const code = await refusalCode(
        service.transition('swap', context(), swapBody()),
      );
      expect(code).toBe('TERTIARY.LATE_PERMISSION.NOT_APPROVED');
      expect(state.transitions).toHaveLength(0);
      expect(state.audit).toHaveLength(0);
      expect(enrolledIn(state, 'off-a')).toBe(1);
    });

    it('refuses a late permission while the add/drop window is still open', async () => {
      state.semesters[0].add_drop_deadline = new Date(Date.now() + 5 * DAY);
      expect(
        await refusalCode(service.transition('swap', context(), swapBody())),
      ).toBe('TERTIARY.LATE_PERMISSION.NOT_APPLICABLE');
    });

    it('refuses a late permission on a kind other than drop or swap', async () => {
      expect(
        await refusalCode(
          service.transition(
            'withdraw',
            context(),
            swapBody({
              intent_id: 'late-withdraw-1',
              target_offering_id: undefined,
            }),
          ),
        ),
      ).toBe('TERTIARY.LATE_PERMISSION.NOT_APPLICABLE');
    });

    it('refuses a replay of the intent with a different late permission', async () => {
      await service.transition('swap', context(), swapBody());
      expect(
        await refusalCode(
          service.transition(
            'swap',
            context(),
            swapBody({
              late_permission_id: '22222222-2222-4222-8222-222222222222',
            }),
          ),
        ),
      ).toBe('INTENT_ID_REUSED');
    });
  });

  it('treats the add/drop deadline day itself as inside the window', () => {
    const deadline = new Date('2026-09-10T00:00:00Z');
    expect(
      isAfterAddDropDeadline(
        { add_drop_deadline: deadline },
        new Date('2026-09-10T23:59:59Z'),
      ),
    ).toBe(false);
    expect(
      isAfterAddDropDeadline(
        { add_drop_deadline: deadline },
        new Date('2026-09-11T00:00:00Z'),
      ),
    ).toBe(true);
  });

  it('validates late_permission_id as an optional UUID on the drop/swap body', () => {
    // The wire DTO requires UUID ids (FR-011); the in-memory fixtures use
    // readable ids, so the DTO check substitutes wire-shaped ids.
    const wireIds = {
      student_id: '88000000-0000-4000-8000-000000000001',
      academic_year_id: '88000000-0000-4000-8000-000000000002',
      offering_id: '88000000-0000-4000-8000-000000000003',
      target_offering_id: '88000000-0000-4000-8000-000000000004',
    };
    const bad = plainToInstance(
      TertiaryRegistrationLateTransitionDto,
      swapBody({ ...wireIds, late_permission_id: 'not-a-uuid' }),
    );
    expect(validateSync(bad).map((e) => e.property)).toEqual([
      'late_permission_id',
    ]);
    const absent = plainToInstance(
      TertiaryRegistrationLateTransitionDto,
      swapBody({ ...wireIds, late_permission_id: undefined }),
    );
    expect(validateSync(absent)).toHaveLength(0);
  });
});
