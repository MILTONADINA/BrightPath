/* Test support for the governed-record specs (not production code). */
import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import type { LmsDiscussionContributionPort } from '../lms-discussion-contribution.port';
import {
  memoryTable,
  type Query,
  type Row,
} from '../lms-lifecycle.spec-helper';
import type { LmsGovernedAuthority } from './lms-governed-records.contract';

export const TENANT = '00000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
export const SCHOOL = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_SCHOOL = '00000000-0000-4000-8000-0000000000a2';
export const DRAFTER = '00000000-0000-4000-8000-0000000000d1';
export const PUBLISHER = '00000000-0000-4000-8000-0000000000d2';
export const AUTHOR = '00000000-0000-4000-8000-0000000000d3';
export const CONTRIBUTION = '00000000-0000-4000-8000-0000000000e1';
export const CONTRIBUTION_2 = '00000000-0000-4000-8000-0000000000e2';
export const PLAN_KEY = '00000000-0000-4000-8000-0000000000f1';

/** No spec seeds this many rows: reaching it means the double was misused. */
const ROW_CEILING = 1000;
function complete(rows: Row[]): Row[] {
  if (rows.length >= ROW_CEILING)
    throw new Error(`governedWorld read reached ${ROW_CEILING} rows`);
  return rows;
}

/** Every predicate of every query is recorded: a dropped one is visible. */
export function governedWorld() {
  const wheres: { table: string; where: Row }[] = [];
  const order: string[] = [];
  const table = (name: string, rows: Row[] = []) => {
    const base = memoryTable(rows);
    const note = (where: Row = {}) => {
      order.push(name);
      wheres.push({ table: name, where });
    };
    return {
      rows: base.rows,
      findFirst: (query: Query) => {
        note(query.where);
        return base.findFirst(query);
      },
      findMany: (query: Query) => {
        note(query.where);
        return base.findMany({ ...query, take: query.take ?? ROW_CEILING });
      },
      create: base.create,
      createMany: ({ data }: { data: Row[] }) =>
        Promise.all(data.map((row) => base.create({ data: row }))),
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        note(where);
        return base.findMany({ where, take: ROW_CEILING }).then((found) => {
          const hit = complete(found);
          hit.forEach((row) => Object.assign(row, data));
          return { count: hit.length };
        });
      },
    };
  };
  const tables = {
    schools: table('schools', [
      { tenant_id: TENANT, organization_id: SCHOOL },
      { tenant_id: TENANT, organization_id: OTHER_SCHOOL },
      { tenant_id: OTHER_TENANT, organization_id: SCHOOL },
    ]),
    lms_governed_records: table('lms_governed_records'),
    lms_governed_record_items: table('lms_governed_record_items'),
    lms_discussion_holds: table('lms_discussion_holds'),
    lms_discussion_retention_plans: table('lms_discussion_retention_plans'),
    lms_discussion_retention_plan_items: table(
      'lms_discussion_retention_plan_items',
    ),
    lms_offline_quiz_proofs: table('lms_offline_quiz_proofs'),
  };
  const client = {
    ...tables,
    $executeRaw: () => {
      order.push('lock');
      return Promise.resolve(1);
    },
  };
  const prisma = asPrisma({
    ...client,
    $transaction: (work: (tx: unknown) => unknown) => work(client),
  });
  const named = new Set([PUBLISHER]);
  const staff = new Set([DRAFTER]);
  const authority: LmsGovernedAuthority = {
    requireNamedApprover: (_school, _family, person) =>
      named.has(person)
        ? Promise.resolve()
        : Promise.reject(
            new ForbiddenException({
              code: named.size
                ? 'LMS.GOVERNED.NAMED_APPROVER_REQUIRED'
                : 'APPROVER_NOT_NAMED_YET',
            }),
          ),
    isCurrentStaff: (
      _tx: Prisma.TransactionClient,
      _tenant: string,
      _school: string,
      person: string,
    ) => Promise.resolve(staff.has(person)),
  };
  const unused = (): Promise<never> =>
    Promise.reject(new Error('not used by governed records'));
  const contributions: LmsDiscussionContributionPort = {
    findContribution: (_tx, tenantId, schools, id) =>
      Promise.resolve(
        tenantId === TENANT &&
          schools.includes(SCHOOL) &&
          [CONTRIBUTION, CONTRIBUTION_2].includes(id)
          ? {
              id,
              forumId: 'forum-1',
              topicId: id,
              parentId: null,
              authorId: AUTHOR,
              organizationId: SCHOOL,
              classId: 'class-1',
              forumLocked: false,
              createdAt: new Date(0),
            }
          : null,
      ),
    findForum: unused,
    lockThread: unused,
    isCurrentAudience: unused,
    currentAudience: unused,
    insertContribution: unused,
    listThread: unused,
    descendantsOf: unused,
    redactContribution: unused,
  };
  return {
    tables,
    wheres,
    order,
    prisma,
    authority,
    contributions,
    named,
    staff,
  };
}

/** A ledger whose record in force says recorded for exactly these proof kinds. */
export const recordedProofs = (kinds: readonly string[]) => ({
  findFirst: jest.fn(({ where }: { where: { chain_id: string } }) =>
    Promise.resolve(
      kinds.includes(where.chain_id.split(':')[1])
        ? { action: 'record', effective_until: null }
        : null,
    ),
  ),
});

interface Overrides {
  intentId?: string;
  baseVersion?: number;
  reason?: string;
}
const base = (over: Overrides) => ({
  intentId: over.intentId ?? 'draft-1',
  baseVersion: over.baseVersion ?? 0,
  reason: over.reason ?? 'School review',
  evidenceRef: 'evidence-1',
});

export const holdDraft = (
  over: Overrides & { action?: 'place' | 'release' } = {},
) => ({
  ...base(over),
  action: over.action ?? ('place' as const),
  payload: { contributionId: CONTRIBUTION, holdRef: 'case-1' },
});

export const planDraft = (
  over: Overrides & {
    action?: 'approve' | 'withdraw';
    payload?: Record<string, unknown>;
  } = {},
) => ({
  ...base(over),
  action: over.action ?? ('approve' as const),
  payload: (over.payload ?? {
    planKey: PLAN_KEY,
    policyRef: 'policy-v1',
    items: [
      { kind: 'contribution', contributionId: CONTRIBUTION },
      { kind: 'safeguarding_evidence', contributionId: CONTRIBUTION_2 },
    ],
  }) as { planKey?: string; policyRef: string; items: Row[] },
});

export const proofDraft = (
  over: Overrides & { action?: 'record' | 'withdraw' } = {},
) => ({
  ...base(over),
  action: over.action ?? ('record' as const),
  payload: {
    profileId: 'profile-1',
    proofKind: 'anti_replay',
    receiptRef: 'receipt-1',
  },
});
