import { readFileSync } from 'fs';
import { join } from 'path';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import { ChildConsentPolicyService } from '../students/child-consent-policy.service';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import { LearnerOnboardService } from './learner-onboard.service';
import { EXISTING_LEARNER_PREREQUISITE_KIND } from './learner-onboard.helper';
import { decideLearnerOnlyItem } from '../enrollments/learner-batch/learner-only-item-helper';
import { LEARNER_BATCH_OUTCOMES } from '../enrollments/learner-batch/learner-batch.constants';

/**
 * PROFILE-R2 section 8 item 4, independent proof for BP-LEARNER-ONBOARD-001
 * (PRODUCT_SPEC S:1036, "without creating a membership"). Written apart from
 * BP-LEARNER-ONBOARD-001.spec.ts and its declared write surface: the transaction here
 * is a Proxy that answers EVERY model of backend/prisma/schema.prisma (an undeclared
 * delegate is recorded, never a TypeError) and records every raw SQL statement. The
 * membership class is derived from the schema itself, so a new membership model is
 * covered without editing this file.
 */

const SCHEMA = readFileSync(
  join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
  'utf8',
);

/** model name -> its scalar/relation field names, parsed from schema.prisma. */
function schemaModels(text: string): Map<string, string[]> {
  const models = new Map<string, string[]>();
  for (const block of text.matchAll(/^model (\w+) \{\n([\s\S]*?)^\}/gm)) {
    const fields = block[2]
      .split('\n')
      .map((line) => /^\s+(\w+)\s+\S/.exec(line)?.[1])
      .filter((name): name is string => Boolean(name));
    models.set(block[1], fields);
  }
  return models;
}

const MODELS = schemaModels(SCHEMA);
/** The learner record itself and the learner-keyed replay record (PROFILE-R2 Q26). */
const LEARNER_RECORD = new Set(['students', 'learner_onboard_intents']);

/**
 * Membership class: any model that links a learner to something (a student_id or
 * learner_id column), or whose name says it is a membership or an enrolment.
 */
const MEMBERSHIP_CLASS = [...MODELS.entries()]
  .filter(
    ([name, fields]) =>
      !LEARNER_RECORD.has(name) &&
      (fields.includes('student_id') ||
        fields.includes('learner_id') ||
        /member|enrol/.test(name)),
  )
  .map(([name]) => name)
  .sort();

const TENANT = '00000000-0000-4000-8000-00000000000a';
const SCHOOL = '10000000-0000-4000-8000-00000000000a';
const ADMIN = '20000000-0000-4000-8000-000000000001';
const COHORT = '30000000-0000-4000-8000-000000000001';
const INTENT = '40000000-0000-4000-8000-000000000001';

type Row = Record<string, unknown>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const actual = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { not?: unknown; in?: unknown[] };
      if ('not' in c) return actual !== c.not;
      if (Array.isArray(c.in)) return c.in.includes(actual);
      return false;
    }
    return actual === cond;
  });
}

const READS = new Set(['findFirst', 'findUnique', 'findMany', 'count']);

/** A transaction that answers every schema model and records every write. */
function recordingTx(seed: Record<string, Row[]>) {
  const writes: string[] = [];
  const rawSql: string[] = [];
  const unknownModels: string[] = [];
  const delegate = (model: string) =>
    new Proxy(
      {},
      {
        get:
          (_target, method: string) =>
          async (args: Row = {}) => {
            const rows = (seed[model] ??= []);
            const where = args.where as Row | undefined;
            if (READS.has(method)) {
              const hit = rows.filter((r) => matches(r, where));
              if (method === 'findMany') return hit;
              if (method === 'count') return hit.length;
              return hit[0] ?? null;
            }
            writes.push(`${model}.${method}`);
            if (method === 'create') {
              const row = {
                id: `${model}-${rows.length + 1}`,
                ...(args.data as Row),
              };
              rows.push(row);
              return row;
            }
            return { count: 0 };
          },
      },
    );
  const raw = (strings: unknown) => {
    const sql = strings as { strings?: string[]; sql?: string } | string;
    rawSql.push(
      typeof sql === 'string'
        ? sql
        : (sql.sql ?? (sql.strings ?? []).join('?')),
    );
    return Promise.resolve(1);
  };
  const tx = new Proxy({} as Row, {
    get: (_target, prop: string) => {
      if (prop.startsWith('$')) return raw;
      if (prop === 'then') return undefined;
      if (!MODELS.has(prop)) unknownModels.push(prop);
      return delegate(prop);
    },
  });
  return { tx, writes, rawSql, unknownModels };
}

function setup() {
  const seed: Record<string, Row[]> = {
    enrolment_prerequisite_policy_versions: [
      {
        id: 'pol',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
        configuration: {
          prerequisite_kinds: [EXISTING_LEARNER_PREREQUISITE_KIND],
        },
      },
    ],
    academic_cohort_versions: [
      {
        id: COHORT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'published',
        calendar_version_id: 'cal',
      },
    ],
  };
  const rec = recordingTx(seed);
  const prisma = {
    $transaction: async (work: (t: unknown) => Promise<unknown>) =>
      work(rec.tx),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  const quota = {
    reserveInTransaction: jest.fn(async () => ({ id: 'seat' })),
    commitInTransaction: jest.fn(async () => undefined),
  };
  const service = new LearnerOnboardService(
    prisma as never,
    audit as never,
    new ChildConsentPolicyService(prisma as never),
    new StudentSeatReservation(quota as never),
  );
  return { ...rec, seed, service };
}

const grant: SchoolCapabilityGrant = {
  organizationId: SCHOOL,
  role: 'school_administrator',
  capability: 'BP-LEARNER-ONBOARD-001',
};

describe('BP-LEARNER-ONBOARD-001 PROFILE-R2 item 4: onboarding creates no membership (independent, schema-derived)', () => {
  it('derives a non-trivial membership class from schema.prisma', () => {
    expect(MODELS.size).toBeGreaterThan(1000);
    for (const known of [
      'enrolment_memberships',
      'learner_memberships',
      'student_enrollments',
      'cohort_members',
      'enrolment_prerequisite_records',
    ]) {
      expect(MEMBERSHIP_CLASS).toContain(known);
    }
    for (const own of LEARNER_RECORD) expect(MODELS.has(own)).toBe(true);
  });

  it('a commit writes the learner and its replay record only: no membership-class model, no raw write SQL', async () => {
    const h = setup();
    const result = await h.service.onboard(TENANT, ADMIN, [grant], SCHOOL, {
      mode: 'commit',
      learner_number: 'ADM-1',
      first_name: 'Amina',
      last_name: 'Okafor',
      cohort_version_id: COHORT,
      effective_from: '2027-01-11',
      intent_id: INTENT,
    });
    expect(result).toMatchObject({ outcome: 'CREATED' });
    expect(h.unknownModels).toEqual([]);
    expect(h.writes.sort()).toEqual([
      'learner_onboard_intents.create',
      'students.create',
    ]);
    const written = new Set(h.writes.map((w) => w.split('.')[0]));
    expect(MEMBERSHIP_CLASS.filter((m) => written.has(m))).toEqual([]);
    for (const sql of h.rawSql) {
      expect(sql).not.toMatch(/\b(insert|update|delete|merge|copy)\b/i);
    }
    expect(h.rawSql.join(' ')).toMatch(/pg_advisory_xact_lock/);
  });

  it('the sibling row-51 learner-only batch item (S:1037) writes the learner only: no membership-class model', async () => {
    const h = setup();
    const decision = await decideLearnerOnlyItem(
      h.tx as never,
      {
        tenantId: TENANT,
        organizationId: SCHOOL,
        academicYearId: 'year',
        batchId: 'batch',
        leaseOwner: 'lease',
        actorId: ADMIN,
        enrollmentDate: new Date('2027-01-11T00:00:00.000Z'),
        learnerOnly: true,
      },
      {
        learner_number: 'ADM-2',
        first_name: 'Kofi',
        last_name: 'Mensah',
      } as never,
    );
    expect(decision).toMatchObject({
      outcome: LEARNER_BATCH_OUTCOMES.COMMITTED,
      enrollment_id: null,
    });
    expect(h.unknownModels).toEqual([]);
    expect(h.writes).toEqual(['students.create']);
    expect(h.rawSql).toEqual([]);
  });
});
