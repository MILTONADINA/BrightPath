/** FR-009.b: every read a decision write depends on follows the school lock. */
import type { Prisma } from '@prisma/client';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { LmsAccessPolicyService } from './access-grants/access-policy.service';
import { LmsAccommodationGrantService } from './access-grants/accommodation-grant.service';
import { LmsGuardianGrantService } from './access-grants/guardian-grant.service';
import { LMS_GUARDIAN_PURPOSE } from './lms-content.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

type Write = 'policy' | 'guardian' | 'accommodation';

function world() {
  const state: Record<string, unknown> = {
    admitted: true,
    named: true,
    prior: null,
    latest: null,
    schools: { id: 'school' },
    profiles: { id: 'drafter' },
    students: { id: 'student', profile_id: 'learner' },
    lms_access_policy_versions: {
      id: 'policy',
      version_no: 1,
      values: {
        purposes: [LMS_GUARDIAN_PURPOSE],
        projections: ['summary'],
        accommodationRules: ['rule'],
      },
      effective_from: new Date('2020-01-01T00:00:00Z'),
      effective_until: new Date('2999-01-01T00:00:00Z'),
    },
    lms_capability_profile: { id: 'capability' },
    course_materials: { id: 'material', class_id: 'class', course_id: null },
    student_guardians: { id: 'relationship' },
    student_enrollments: { id: 'enrolment' },
    lms_material_guardian_grants: null,
    lms_accommodation_partitions: null,
    lms_access_decision_drafts: { id: 'draft' },
  };
  const calls: string[] = [];
  const created: string[] = [];
  let change: () => void = () => {};
  const table = (name: string) => ({
    findFirst: (query: { where: Record<string, unknown> }) => {
      calls.push(name);
      // A drafter is re-read inside the actor's own tenant only.
      if (name === 'profiles' && query.where.tenant_id !== 'tenant')
        return Promise.resolve(null);
      if (name.endsWith('_decisions'))
        return Promise.resolve(
          query.where.intent_id ? state.prior : state.latest,
        );
      if (name === 'lms_access_policy_versions') {
        if (query.where.intent_id) return Promise.resolve(state.prior);
        return Promise.resolve(state[name]);
      }
      return Promise.resolve(state[name]);
    },
    create: ({ data }: { data: Record<string, unknown> }) => {
      created.push(name);
      return Promise.resolve({ id: 'row', ...data });
    },
  });
  const lock = () => {
    calls.push('lock');
    change();
    change = () => {};
    return Promise.resolve(1);
  };
  const tx = new Proxy(
    {},
    {
      get: (_target, name: string) =>
        name === '$executeRaw' ? lock : table(name),
    },
  );
  const prisma = asPrisma({
    $transaction: (work: (client: unknown) => unknown) => work(tx),
  });
  const approvers = {
    isNamedApprover: async (
      _school: string,
      _family: string,
      _person: string,
      transaction?: Prisma.TransactionClient,
    ) => {
      // The real grant check takes the school lock when it has a transaction.
      if (!transaction) return true;
      await lock();
      return state.named === true;
    },
  };
  const admission = {
    isAdmitted: (
      _actor: unknown,
      _operation: string,
      transaction?: Prisma.TransactionClient,
    ) => {
      if (transaction) calls.push('admission');
      return Promise.resolve(state.admitted === true);
    },
  };
  return {
    state,
    calls,
    created,
    whileWaiting: (mutate: () => void) => {
      change = mutate;
    },
    prisma,
    approvers,
    admission,
  };
}

const actor = {
  tenantId: 'tenant',
  organizationId: 'school',
  userId: 'publisher',
};
const base = {
  intentId: 'intent',
  baseVersion: 0,
  requestedBy: 'drafter',
  reason: 'School review',
  evidenceRef: 'evidence',
  provenanceRef: 'provenance',
  effectiveFrom: new Date('2026-01-01T00:00:00Z'),
  effectiveUntil: new Date('2999-01-01T00:00:00Z'),
};

function run(write: Write, w: ReturnType<typeof world>) {
  if (write === 'policy')
    return new LmsAccessPolicyService(
      w.prisma,
      w.approvers,
      w.admission,
    ).publish(actor, {
      ...base,
      baseVersion: 1,
      family: 'lms_accommodation',
      values: {
        purposes: [],
        projections: [],
        accommodationRules: ['rule'],
      },
    });
  if (write === 'guardian')
    return new LmsGuardianGrantService(
      w.prisma,
      w.approvers,
      w.admission,
    ).decide(actor, {
      ...base,
      state: 'approved',
      target: {
        materialId: 'material',
        studentId: 'student',
        guardianUserId: 'guardian',
        purpose: LMS_GUARDIAN_PURPOSE,
        projection: 'summary',
        publicationVersion: 1,
        releaseProfileVersion: 'profile',
      },
    });
  return new LmsAccommodationGrantService(
    w.prisma,
    w.approvers,
    w.admission,
  ).decide(actor, {
    ...base,
    state: 'approved',
    target: {
      studentId: 'student',
      rule: 'rule',
      evidenceState: 'clear',
      evidence: {},
    },
  });
}

const code = (value: string) => ({ response: { code: value } });
type Case = [string, string, unknown, string];
const common: Case[] = [
  [
    'release admission',
    'admitted',
    false,
    'LMS.ACCESS.OPERATION_NOT_AVAILABLE',
  ],
  ['approver grant', 'named', false, 'LMS.ACCESS.NAMED_APPROVER_REQUIRED'],
  ['school', 'schools', null, 'LMS.ACCESS.SCHOOL_NOT_FOUND'],
  ['drafter', 'profiles', null, 'LMS.ACCESS.DRAFTER_NOT_FOUND'],
  ['replayed intent', 'prior', { request: 'x' }, 'LMS.ACCESS.INTENT_CONFLICT'],
  [
    'stored draft',
    'lms_access_decision_drafts',
    null,
    'LMS.ACCESS.DRAFT_REQUIRED',
  ],
];
const decisionCases: Case[] = [
  ['chain head', 'latest', { version_no: 4 }, 'LMS.ACCESS.BASE_VERSION_STALE'],
  ['student', 'students', null, 'LMS.ACCESS.SUBJECT_NOT_FOUND'],
  [
    'policy',
    'lms_access_policy_versions',
    null,
    'LMS.ACCESS.POLICY_NOT_CONFIGURED',
  ],
];
const scopeDenied = 'LMS.ACCESS.GUARDIAN_SCOPE_DENIED';
const cases: Record<Write, Case[]> = {
  policy: [
    ...common,
    [
      'chain head',
      'lms_access_policy_versions',
      { version_no: 4 },
      'LMS.ACCESS.BASE_VERSION_STALE',
    ],
  ],
  guardian: [
    ...common,
    ...decisionCases,
    ['capability profile', 'lms_capability_profile', null, scopeDenied],
    ['material', 'course_materials', null, scopeDenied],
    ['relationship', 'student_guardians', null, scopeDenied],
    ['enrolment', 'student_enrollments', null, scopeDenied],
    [
      'legacy grant',
      'lms_material_guardian_grants',
      { id: 'legacy' },
      'LMS.ACCESS.LEGACY_GRANT_REQUIRES_REVIEW',
    ],
  ],
  accommodation: [
    ...common,
    ...decisionCases,
    [
      'legacy partition',
      'lms_accommodation_partitions',
      { id: 'legacy', version_no: 1 },
      'LMS.ACCESS.LEGACY_PARTITION_REQUIRES_REVIEW',
    ],
  ],
};

describe.each(['policy', 'guardian', 'accommodation'] as const)(
  'reread sentinel %s',
  (write) => {
    it('writes when nothing changes, and reads nothing before the lock', async () => {
      const w = world();
      await expect(run(write, w)).resolves.toBeDefined();
      expect(w.calls[0]).toBe('lock');
      expect(w.created.length).toBeGreaterThan(0);
    });

    it.each(cases[write])(
      'refuses when the %s changes while the write waits',
      async (_name, key, value, refusal) => {
        const w = world();
        w.whileWaiting(() => {
          w.state[key] = value;
        });
        await expect(run(write, w)).rejects.toMatchObject(code(refusal));
        expect(w.created).toHaveLength(0);
      },
    );
  },
);
