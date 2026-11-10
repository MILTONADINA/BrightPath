import { randomUUID } from 'crypto';
import { EnrollmentsMembershipBatchService } from './enrollments-membership-batch.service';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import { MEMBERSHIP_RULE_SET_VERSION } from './enrollment-membership-rules';
import { MEMBERSHIP_BATCH_CHUNK_SIZE } from './enrollment-membership-batch-plan.helper';

// SC-003: an interrupted membership batch, rerun with the same intents, yields
// exactly one effective membership per learner and writes no invoice. The
// in-memory store rolls back a chunk whose transaction throws, including its
// audit rows, so the injected failure leaves the chunk fully unwritten.

jest.mock('../students/student-create-organization.helper', () => ({
  resolveCreateOrganizationId: jest.fn(async () => 'org-1'),
}));

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const YEAR = 'year-1';
const SECTION = 'section-1';
const ACTOR = 'actor-1';
const LEARNER_COUNT = 25;

interface Tables {
  profiles: Row[];
  tenants: Row[];
  students: Row[];
  academic_years: Row[];
  class_sections: Row[];
  student_enrollments: Row[];
  enrollment_batch_intents: Row[];
  audit_logs: Row[];
}

function seed(learners: Array<{ id: string; status: string }>): Tables {
  return {
    profiles: [{ id: ACTOR, tenant_id: TENANT, organization_id: SCHOOL }],
    tenants: [{ id: TENANT, timezone: 'Africa/Nairobi' }],
    students: learners.map((l) => ({
      id: l.id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: l.status,
      deleted_at: null,
    })),
    academic_years: [{ id: YEAR, tenant_id: TENANT, status: 'active' }],
    class_sections: [
      {
        id: SECTION,
        tenant_id: TENANT,
        is_active: true,
        grade_level_id: 'grade-1',
        academic_year_id: YEAR,
        capacity: null,
        classes: { organization_id: SCHOOL },
      },
    ],
    student_enrollments: [],
    enrollment_batch_intents: [],
    audit_logs: [],
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * A Prisma stand-in over `state`. `$transaction` snapshots every table and
 * restores the snapshot when the callback throws, as Postgres does on rollback.
 */
function store(state: Tables) {
  const invoiceSpy = {
    create: jest.fn(),
    createMany: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
  };
  const client = {
    profiles: {
      findUnique: jest.fn(
        async ({ where }: { where: Row }) =>
          state.profiles.find((r) => r.id === where.id) ?? null,
      ),
    },
    tenants: {
      findUnique: jest.fn(
        async ({ where }: { where: Row }) =>
          state.tenants.find((r) => r.id === where.id) ?? null,
      ),
    },
    students: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          state.students.find((r) => matches(r, where)) ?? null,
      ),
    },
    academic_years: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          state.academic_years.find((r) => matches(r, where)) ?? null,
      ),
    },
    class_sections: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          state.class_sections.find((r) => matches(r, where)) ?? null,
      ),
    },
    student_enrollments: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          state.student_enrollments.find((r) => matches(r, where)) ?? null,
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          state.student_enrollments.filter((r) => matches(r, where)).length,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: randomUUID(), deleted_at: null, ...data };
        state.student_enrollments.push(row);
        return row;
      }),
    },
    enrollment_batch_intents: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        state.enrollment_batch_intents.filter((r) => matches(r, where)),
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = { id: randomUUID(), ...data };
        state.enrollment_batch_intents.push(row);
        return row;
      }),
    },
    invoices: invoiceSpy,
  };
  const prisma = asPrisma({
    ...client,
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const snapshot = clone(state);
      try {
        return await fn(client);
      } catch (error) {
        Object.assign(state, snapshot);
        throw error;
      }
    }),
  });
  return { prisma, invoiceSpy };
}

/** Audit writer whose CREATE rows land in the same store that a rollback restores. */
function auditWriter(state: Tables, failOnCreate?: number) {
  let creates = 0;
  return {
    logAwait: jest.fn(async (params: Row) => {
      if (params.action === 'CREATE') {
        creates += 1;
        if (failOnCreate !== undefined && creates === failOnCreate) {
          throw new Error('injected failure: audit write refused mid-batch');
        }
      }
      state.audit_logs.push(params);
    }),
  };
}

function rows(learnerIds: string[]) {
  return learnerIds.map((studentId) => ({
    intent_id: randomUUID(),
    student_id: studentId,
    class_section_id: SECTION,
    academic_year_id: YEAR,
  }));
}

describe('membership batch rerun after an injected mid-batch failure (SC-003)', () => {
  it('leaves exactly one effective membership per learner and no invoice', async () => {
    const learnerIds = Array.from({ length: LEARNER_COUNT }, () =>
      randomUUID(),
    );
    const batch = rows(learnerIds);
    const state = seed(learnerIds.map((id) => ({ id, status: 'active' })));
    const { prisma, invoiceSpy } = store(state);

    // Fail on the 13th membership write: chunk 1 (items 0-9) commits, chunk 2
    // (items 10-19) rolls back after its first two rows, chunk 3 never runs.
    const failAt = MEMBERSHIP_BATCH_CHUNK_SIZE + 3;
    const failing = new EnrollmentsMembershipBatchService(
      prisma,
      auditWriter(state, failAt) as never,
    );
    await expect(
      failing.create({ memberships: batch } as never, ACTOR),
    ).rejects.toThrow('injected failure');

    // The rolled-back chunk left no membership, intent or audit row behind.
    expect(state.student_enrollments).toHaveLength(MEMBERSHIP_BATCH_CHUNK_SIZE);
    expect(state.enrollment_batch_intents).toHaveLength(
      MEMBERSHIP_BATCH_CHUNK_SIZE,
    );
    expect(state.audit_logs.filter((a) => a.action === 'CREATE')).toHaveLength(
      MEMBERSHIP_BATCH_CHUNK_SIZE,
    );

    // Rerun with the same intents, no failure injected.
    const resumed = new EnrollmentsMembershipBatchService(
      prisma,
      auditWriter(state) as never,
    );
    const result = await resumed.create({ memberships: batch } as never, ACTOR);

    expect(result.already_recorded).toBe(MEMBERSHIP_BATCH_CHUNK_SIZE);
    expect(result.created).toBe(LEARNER_COUNT - MEMBERSHIP_BATCH_CHUNK_SIZE);
    expect(result.refused).toBe(0);

    // Exactly one live membership per learner, and one intent per learner.
    for (const studentId of learnerIds) {
      const live = state.student_enrollments.filter(
        (e) => e.student_id === studentId && e.deleted_at === null,
      );
      expect(live).toHaveLength(1);
    }
    expect(state.enrollment_batch_intents).toHaveLength(LEARNER_COUNT);

    // Every membership has exactly one CREATE audit fact carrying the rule
    // version, the reason and its own intent id.
    const creates = state.audit_logs.filter((a) => a.action === 'CREATE');
    expect(creates).toHaveLength(LEARNER_COUNT);
    for (const audit of creates) {
      const changes = audit.changes as Row;
      expect(changes.policy_version).toBe(MEMBERSHIP_RULE_SET_VERSION);
      expect(changes.reason).toBe('BP-ENROLMENT-CREATE-001');
      expect(typeof changes.intent_id).toBe('string');
    }

    // No invoice is written by the membership batch, on either run.
    for (const method of Object.values(invoiceSpy)) {
      expect(method).not.toHaveBeenCalled();
    }
  });
});

describe('membership batch refuses learners whose status is not permitted (fail closed)', () => {
  it.each(['suspended', 'inactive', 'enrolled'])(
    'refuses a %s learner with learner_status_not_permitted and writes nothing for it',
    async (status) => {
      const learnerId = randomUUID();
      const state = seed([{ id: learnerId, status }]);
      const { prisma } = store(state);
      const service = new EnrollmentsMembershipBatchService(
        prisma,
        auditWriter(state) as never,
      );
      const result = await service.create(
        { memberships: rows([learnerId]) } as never,
        ACTOR,
      );
      expect(result.refused).toBe(1);
      expect(result.memberships[0]).toMatchObject({
        outcome: 'refused',
        reason: 'learner_status_not_permitted',
      });
      expect(state.student_enrollments).toHaveLength(0);
      expect(state.audit_logs).toHaveLength(0);
    },
  );
});
