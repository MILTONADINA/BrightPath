import {
  decideMembershipIntent,
  writeMembershipChunk,
} from './enrollment-membership-batch-write.helper';
import type { PreparedMembershipRow } from './enrollment-membership-batch-plan.helper';

// BP-ENROLMENT-CREATE-001 batch: per-item outcomes, restart after a partial
// commit, and the tenant + school predicates. The in-memory tables honour the
// WHERE clauses the writer and the validator send.

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row | undefined, where: Where): boolean {
  if (!row) return false;
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return (value ?? null) === null;
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const op = cond as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(value);
      if ('is' in op) return matches(value as Row | undefined, op.is as Where);
    }
    return value === cond;
  });
}

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const YEAR = 'year-1';
const SECTION = 'section-1';
const ACTOR = 'actor-1';
const ENROLMENT_DATE = new Date('2026-11-09T00:00:00Z');

function world() {
  const students: Row[] = [
    {
      id: 'learner-a',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'learner-b',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'learner-c',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'learner-withdrawn',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'withdrawn',
      deleted_at: null,
    },
    {
      id: 'learner-other-school',
      tenant_id: TENANT,
      organization_id: 'org-2',
      current_status: 'active',
      deleted_at: null,
    },
    {
      id: 'learner-other-tenant',
      tenant_id: 'tenant-2',
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    },
  ];
  const academic_years: Row[] = [
    { id: YEAR, tenant_id: TENANT, status: 'active' },
    { id: 'year-closed', tenant_id: TENANT, status: 'archived' },
  ];
  const class_sections: Row[] = [
    {
      id: SECTION,
      tenant_id: TENANT,
      is_active: true,
      grade_level_id: 'grade-1',
      academic_year_id: YEAR,
      capacity: null,
      classes: { organization_id: SCHOOL },
    },
  ];
  const enrollments: Row[] = [];
  const intents: Row[] = [];
  let seq = 0;
  const tx = {
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          students.find((r) => matches(r, where)) ?? null,
      ),
    },
    academic_years: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          academic_years.find((r) => matches(r, where)) ?? null,
      ),
    },
    class_sections: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          class_sections.find((r) => matches(r, where)) ?? null,
      ),
    },
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Where }) =>
          enrollments.find((r) => matches(r, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where: Where }) =>
          enrollments.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: `enrol-${++seq}`, deleted_at: null, ...data };
        enrollments.push(row);
        return row;
      }),
    },
    enrollment_batch_intents: {
      findMany: jest.fn(async ({ where }: { where: Where }) =>
        intents.filter((r) => matches(r, where)),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { ...data };
        intents.push(row);
        return row;
      }),
    },
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { tx, enrollments, intents, audit };
}

function item(
  overrides: Partial<PreparedMembershipRow> = {},
): PreparedMembershipRow {
  return {
    row: 0,
    intentId: '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01',
    payloadDigest: 'digest-a',
    studentId: 'learner-a',
    classSectionId: SECTION,
    academicYearId: YEAR,
    ...overrides,
  };
}

function run(
  w: ReturnType<typeof world>,
  items: PreparedMembershipRow[],
  organizationId = SCHOOL,
) {
  return writeMembershipChunk(w.tx as never, w.audit as never, {
    items,
    tenantId: TENANT,
    organizationId,
    userId: ACTOR,
    enrollmentDate: ENROLMENT_DATE,
  });
}

describe('decideMembershipIntent', () => {
  it('evaluates a new intent', () => {
    expect(decideMembershipIntent(item(), undefined)).toEqual({
      kind: 'evaluate',
    });
  });

  it('reports already_recorded when the intent has the same membership on restart', () => {
    expect(
      decideMembershipIntent(item({ row: 3 }), {
        payload_digest: 'digest-a',
        enrollment_id: 'enrol-9',
      }),
    ).toEqual({
      kind: 'outcome',
      outcome: {
        row: 3,
        intent_id: '3f2b8c1e-6a4d-4b7e-9c1f-2d5e8a7b9c01',
        outcome: 'already_recorded',
        enrollment_id: 'enrol-9',
      },
    });
  });

  it('refuses an intent reused for a different membership', () => {
    expect(
      decideMembershipIntent(item(), {
        payload_digest: 'digest-b',
        enrollment_id: 'enrol-9',
      }),
    ).toEqual({
      kind: 'outcome',
      outcome: expect.objectContaining({
        outcome: 'refused',
        reason: 'intent_conflict',
      }),
    });
  });
});

describe('writeMembershipChunk (BP-ENROLMENT-CREATE-001 batch)', () => {
  it('creates each membership with its intent row and one CREATE audit row', async () => {
    const w = world();
    const outcomes = await run(w, [
      item({
        row: 0,
        intentId: 'i-0',
        payloadDigest: 'd-0',
        studentId: 'learner-a',
      }),
      item({
        row: 1,
        intentId: 'i-1',
        payloadDigest: 'd-1',
        studentId: 'learner-b',
      }),
    ]);
    expect(outcomes.map((o) => o.outcome)).toEqual(['created', 'created']);
    expect(w.enrollments).toHaveLength(2);
    expect(w.intents).toEqual([
      expect.objectContaining({
        intent_id: 'i-0',
        enrollment_id: 'enrol-1',
        payload_digest: 'd-0',
      }),
      expect.objectContaining({
        intent_id: 'i-1',
        enrollment_id: 'enrol-2',
        payload_digest: 'd-1',
      }),
    ]);
    expect(w.audit.logAwait).toHaveBeenCalledTimes(2);
    expect(w.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'Enrollment',
        resourceId: 'enrol-1',
        changes: expect.objectContaining({
          source: 'enrollment_batch',
          intent_id: 'i-0',
          policy_version: 'BP-ENROLMENT-CREATE-001/v1',
          reason: 'BP-ENROLMENT-CREATE-001',
        }),
      }),
      { tx: w.tx },
    );
  });

  it('restart after a partial commit: committed items are already_recorded, the rest are created, nothing is duplicated', async () => {
    const w = world();
    const first = [
      item({
        row: 0,
        intentId: 'i-0',
        payloadDigest: 'd-0',
        studentId: 'learner-a',
      }),
      item({
        row: 1,
        intentId: 'i-1',
        payloadDigest: 'd-1',
        studentId: 'learner-b',
      }),
    ];
    await run(w, first); // the first chunk commits, then the process stops
    const resent = [
      ...first,
      item({
        row: 2,
        intentId: 'i-2',
        payloadDigest: 'd-2',
        studentId: 'learner-c',
      }),
    ];
    const outcomes = await run(w, resent);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'already_recorded',
        enrollment_id: 'enrol-1',
      },
      {
        row: 1,
        intent_id: 'i-1',
        outcome: 'already_recorded',
        enrollment_id: 'enrol-2',
      },
      expect.objectContaining({ row: 2, outcome: 'created' }),
    ]);
    expect(w.enrollments).toHaveLength(3);
    expect(w.intents).toHaveLength(3);
    expect(w.audit.logAwait).toHaveBeenCalledTimes(3);
  });

  it('a new intent for a learner who already holds a live membership in the section is already_member, not a second row', async () => {
    const w = world();
    await run(w, [
      item({
        intentId: 'i-first',
        payloadDigest: 'd-x',
        studentId: 'learner-a',
      }),
    ]);
    const outcomes = await run(w, [
      item({
        intentId: 'i-second',
        payloadDigest: 'd-y',
        studentId: 'learner-a',
      }),
    ]);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-second',
        outcome: 'already_member',
        enrollment_id: 'enrol-1',
      },
    ]);
    expect(w.enrollments).toHaveLength(1);
    expect(w.intents).toHaveLength(1);
  });

  it('refuses an intent reused with a different membership and writes nothing for it', async () => {
    const w = world();
    await run(w, [
      item({ intentId: 'i-0', payloadDigest: 'd-0', studentId: 'learner-a' }),
    ]);
    const outcomes = await run(w, [
      item({
        intentId: 'i-0',
        payloadDigest: 'd-changed',
        studentId: 'learner-b',
      }),
    ]);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'refused',
        reason: 'intent_conflict',
      },
    ]);
    expect(w.enrollments).toHaveLength(1);
  });

  it('a refused item does not abort the chunk: the next learner is still created', async () => {
    const w = world();
    const outcomes = await run(w, [
      item({
        row: 0,
        intentId: 'i-0',
        payloadDigest: 'd-0',
        studentId: 'learner-withdrawn',
      }),
      item({
        row: 1,
        intentId: 'i-1',
        payloadDigest: 'd-1',
        studentId: 'learner-a',
      }),
    ]);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'refused',
        reason: 'learner_status_not_permitted',
      },
      expect.objectContaining({ row: 1, outcome: 'created' }),
    ]);
  });

  it('refuses a learner of another school as not found, and writes nothing for it', async () => {
    const w = world();
    const outcomes = await run(w, [
      item({
        intentId: 'i-0',
        payloadDigest: 'd-0',
        studentId: 'learner-other-school',
      }),
    ]);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'refused',
        reason: 'learner_not_found',
      },
    ]);
    expect(w.enrollments).toHaveLength(0);
    expect(w.intents).toHaveLength(0);
  });

  it('refuses a learner of another tenant as not found', async () => {
    const w = world();
    const outcomes = await run(w, [
      item({
        intentId: 'i-0',
        payloadDigest: 'd-0',
        studentId: 'learner-other-tenant',
      }),
    ]);
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'refused',
        reason: 'learner_not_found',
      },
    ]);
    expect(w.enrollments).toHaveLength(0);
  });

  it('refuses a membership in a closed period', async () => {
    const w = world();
    const outcomes = await run(w, [
      item({
        intentId: 'i-0',
        payloadDigest: 'd-0',
        academicYearId: 'year-closed',
      }),
    ]);
    expect(outcomes).toEqual([
      { row: 0, intent_id: 'i-0', outcome: 'refused', reason: 'period_closed' },
    ]);
    expect(w.enrollments).toHaveLength(0);
  });

  it('tenant and school reach every read: a caller in another school sees none of this school', async () => {
    const w = world();
    const outcomes = await run(
      w,
      [item({ intentId: 'i-0', payloadDigest: 'd-0', studentId: 'learner-a' })],
      'org-2',
    );
    expect(outcomes).toEqual([
      {
        row: 0,
        intent_id: 'i-0',
        outcome: 'refused',
        reason: 'learner_not_found',
      },
    ]);
    expect(w.enrollments).toHaveLength(0);
  });
});
