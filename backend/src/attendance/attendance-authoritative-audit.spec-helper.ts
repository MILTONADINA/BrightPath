import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WorkflowTransitionService } from '../common/workflow-contract/workflow-transition.service';
import { AttendancePolicyService } from './attendance-policy.service';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { type PolicyRow } from './attendance-policy.helper';
import { type CommitRow } from './attendance-configured-commit.helper';
import { type CorrectionRow } from './attendance-correction.helper';
import type { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import {
  ACTOR,
  COMMIT,
  INTENT,
  LEARNER_A,
  LEARNER_B,
  MARKS,
  ORG,
  POLICY,
  SESSION,
  TENANT,
  commitDto,
  commitRow,
  sessionRow,
} from './attendance-commit-fixture.spec-helper';

export const CORRECTION = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
export const SCHOOL = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const REASON = 'Private correction explanation';
export type Mutation = 'publication' | 'commit' | 'correction';
interface State {
  policy: PolicyRow;
  commit: CommitRow | null;
  correction: CorrectionRow | null;
  audits: Prisma.audit_logsUncheckedCreateInput[];
  facts: Record<string, unknown>[];
  transitions: Record<string, unknown>[];
  marks: string[];
}

/** Transactional persistence double, not a PostgreSQL/migration proof.
 * Root and tx delegates are distinct. Only a successful callback AND commit
 * publish the pending state. Audit-write and post-callback failures discard it.
 * Production services and the canonical audit persistence writer run unchanged.
 */
export async function authoritativeAuditHarness(mutation: Mutation) {
  const now = new Date();
  let state: State = {
    policy: {
      id: POLICY,
      version_no: 3,
      status: mutation === 'publication' ? 'draft' : 'published',
      configuration: {
        sessions: [{ id: 'morning' }],
        statuses: ['PRESENT', 'ABSENT'],
        correction_window_days: 7,
      },
      published_by: null,
      published_at: null,
      created_at: now,
      draft_intent_id: null,
      publish_intent_id: null,
    },
    commit: mutation === 'correction' ? commitRow({ committed_at: now }) : null,
    correction: null,
    audits: [],
    facts: [],
    transitions: [],
    marks: ['UNMARKED', 'UNMARKED'],
  };
  const failure = { audit: false, fact: false, commit: false, school: false };
  const correctionDto: CorrectAttendanceMarkDto = {
    intent_id: INTENT,
    learner_id: LEARNER_A,
    status: 'ABSENT',
    reason: REASON,
    base_version_no: 1,
  };
  function delegates(current: () => State, transactional: boolean) {
    return {
      schools: {
        findFirst: jest.fn(
          ({
            where,
          }: {
            where: { tenant_id: string; organization_id: string };
          }) => {
            if (!transactional)
              throw new Error('school lookup escaped business transaction');
            return Promise.resolve(
              !failure.school &&
                where.tenant_id === TENANT &&
                where.organization_id === ORG
                ? { id: SCHOOL }
                : null,
            );
          },
        ),
      },
      attendance_policy_versions: {
        findFirst: jest.fn((): Promise<PolicyRow | null> =>
          Promise.resolve(current().policy),
        ),
        create: jest.fn(() => Promise.resolve(current().policy)),
      },
      attendance_sessions: {
        findFirst: jest.fn(() => Promise.resolve(sessionRow())),
      },
      attendance_session_marks: {
        findMany: jest.fn(() => Promise.resolve(MARKS)),
        updateMany: jest.fn(({ data }: { data: { status: string } }) => {
          current().marks = [data.status];
          return Promise.resolve({ count: 1 });
        }),
      },
      student_enrollments: {
        findMany: jest.fn(() =>
          Promise.resolve([
            { student_id: LEARNER_A },
            { student_id: LEARNER_B },
          ]),
        ),
      },
      attendance_commits: {
        findFirst: jest.fn(() => Promise.resolve(current().commit)),
        create: jest.fn(() => {
          const row = commitRow({ committed_at: now });
          current().commit = row;
          return Promise.resolve(row);
        }),
      },
      attendance_commit_marks: {
        findFirst: jest.fn(() => Promise.resolve({ learner_id: LEARNER_A })),
        findMany: jest.fn(() => Promise.resolve(MARKS)),
        createMany: jest.fn(() => Promise.resolve({ count: 2 })),
      },
      attendance_corrections: {
        findFirst: jest.fn(() => Promise.resolve(current().correction)),
        create: jest.fn(() => {
          const row: CorrectionRow = {
            id: CORRECTION,
            commit_id: COMMIT,
            learner_id: LEARNER_A,
            intent_id: INTENT,
            version_no: 2,
            status: correctionDto.status,
            reason: REASON,
            policy_version_id: POLICY,
            corrected_by: ACTOR,
            corrected_at: now,
          };
          current().correction = row;
          return Promise.resolve(row);
        }),
      },
      transition_records: {
        findFirst: jest.fn(() => Promise.resolve(null)),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          current().transitions.push(data);
          return Promise.resolve({ id: 'transition-1', ...data });
        }),
      },
      $executeRaw: jest.fn((sql: TemplateStringsArray) => {
        // The audit chain's per-tenant advisory lock (feature 15 FR-003).
        if (sql.join('').includes('pg_advisory_xact_lock'))
          return Promise.resolve(1);
        const policy = current().policy;
        if (policy.status !== 'draft')
          throw new Error('attendance.policy_not_draft');
        Object.assign(policy, {
          status: 'published',
          published_by: ACTOR,
          published_at: now,
          publish_intent_id: INTENT,
        });
        return Promise.resolve(1);
      }),
      audit_facts: {
        findFirst: jest.fn(() =>
          Promise.resolve(current().facts.at(-1) ?? null),
        ),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          if (!transactional)
            throw new Error('audit fact escaped business transaction');
          if (failure.fact) throw new Error('injected audit fact failure');
          current().facts.push(data);
          return Promise.resolve(data);
        }),
      },
      audit_logs: {
        create: jest.fn(
          ({ data }: { data: Prisma.audit_logsUncheckedCreateInput }) => {
            if (!transactional)
              throw new Error('audit escaped business transaction');
            if (failure.audit) throw new Error('injected audit write failure');
            current().audits.push(data);
            return Promise.resolve({ id: 'audit-1', ...data });
          },
        ),
      },
    };
  }
  const prisma = {
    ...delegates(() => state, false),
    $transaction: jest.fn(
      async <T>(work: (tx: ReturnType<typeof delegates>) => Promise<T>) => {
        const pending = structuredClone(state);
        const result = await work(delegates(() => pending, true));
        if (failure.commit)
          throw new Error('injected transaction commit failure');
        state = pending;
        return result;
      },
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      AttendancePolicyService,
      AttendanceConfiguredCommitService,
      AttendanceCorrectionService,
      WorkflowTransitionService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  const policy = module.get(AttendancePolicyService);
  const run = () => {
    if (mutation === 'publication')
      return policy.publish(
        ACTOR,
        TENANT,
        { tenantWide: true, organizationIds: [] },
        POLICY,
        { intent_id: INTENT, base_version: 3 },
      );
    if (mutation === 'commit')
      return module
        .get(AttendanceConfiguredCommitService)
        .commit(ACTOR, TENANT, [], SESSION, commitDto());
    return module
      .get(AttendanceCorrectionService)
      .correct(ACTOR, TENANT, [], COMMIT, correctionDto);
  };
  return {
    run,
    failure,
    prisma,
    state: () => state,
    close: () => module.close(),
    draft: () =>
      policy.createDraft(
        ACTOR,
        TENANT,
        { tenantWide: true, organizationIds: [] },
        { intent_id: INTENT },
      ),
  };
}
