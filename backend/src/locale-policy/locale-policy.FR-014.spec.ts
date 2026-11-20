import type { PrismaService } from '../prisma/prisma.service';
import {
  caseMayComplete,
  itemNeedsExecution,
} from '../common/graph-locale-policy-policy-helper';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import {
  ACTOR,
  actorInSchool,
  CASE,
  mockPrisma,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRefusalException } from './locale-policy-request';

/**
 * FR-014 (BP-RIGHTS-ERASE-001): execute one approved plan across the complete
 * inventory. Legal hold/retention conflict, provider/cache/device/backup copies,
 * retry and partial failure stay visible until every item is complete or
 * lawfully excepted; approve and execute are distinct actors.
 */
const item = (
  id: string,
  state: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  copy_kind: 'provider',
  copy_ref: `provider:${id}`,
  state,
  exception_ground: null,
  failure_class: null,
  attempts: 0,
  ...over,
});

function caseWith(
  db: ReturnType<typeof mockPrisma>,
  items: ReturnType<typeof item>[],
  approvedBy = 'approver',
) {
  db.privacy_rights_cases.findFirst.mockResolvedValue({
    id: CASE,
    organization_id: SCHOOL,
    subject_ref: 'subject-1',
    right_kind: 'erasure',
    state: 'erasure_planned',
    clock_origin: new Date('2026-11-10T00:00:00Z'),
    deadline_policy_ref: null,
    matrix_version: null,
    privacy_erasure_work_items: items,
    _count: { privacy_rights_case_requests: 1 },
  });
  db.privacy_erasure_plans.findFirst.mockResolvedValue({
    id: 'plan-1',
    approved_by: approvedBy,
  });
}

describe('FR-014 visible, resumable erasure execution', () => {
  it('[BP-RIGHTS-ERASE-001 FR-014] a case completes only when every item is terminal and every exception cites a ground', () => {
    expect(caseMayComplete([])).toBe(false);
    expect(
      caseMayComplete([{ state: 'completed', exception_ground: null }]),
    ).toBe(true);
    expect(
      caseMayComplete([
        { state: 'completed', exception_ground: null },
        { state: 'failed', exception_ground: null },
      ]),
    ).toBe(false);
    expect(
      caseMayComplete([{ state: 'lawfully_excepted', exception_ground: ' ' }]),
    ).toBe(false);
    expect(
      caseMayComplete([
        {
          state: 'lawfully_excepted',
          exception_ground: 'legal_hold:court order',
        },
      ]),
    ).toBe(true);
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] never repeats completed or excepted items on retry', () => {
    expect(itemNeedsExecution('completed')).toBe(false);
    expect(itemNeedsExecution('lawfully_excepted')).toBe(false);
    expect(itemNeedsExecution('failed')).toBe(true);
    expect(itemNeedsExecution('pending')).toBe(true);
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] refuses execution by the approver', async () => {
    const db = mockPrisma();
    caseWith(db, [item('a', 'pending')], ACTOR);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    const error = await service
      .execute(actorInSchool(), CASE, SCHOOL, { intent_id: 'intent-exec-0001' })
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'ERASURE_SAME_ACTOR',
    );
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] keeps an unreachable provider copy visibly failed and the case open', async () => {
    const db = mockPrisma();
    caseWith(db, [item('a', 'pending'), item('b', 'completed')]);
    db.privacy_erasure_work_items.findMany.mockResolvedValue([
      { state: 'failed', exception_ground: null },
      { state: 'completed', exception_ground: null },
    ]);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    await service.execute(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-exec-0001',
    });
    expect(db.privacy_erasure_work_items.updateMany).toHaveBeenCalledTimes(1);
    expect(db.privacy_erasure_work_items.updateMany.mock.calls[0][0]).toEqual({
      where: {
        id: 'a',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        state: 'pending',
        attempts: 0,
      },
      data: {
        state: 'failed',
        hold_id: null,
        exception_ground: null,
        failure_class: 'adapter_not_configured',
        attempts: 1,
      },
    });
    expect(db.privacy_rights_cases.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'erasure_in_progress' } }),
    );
    const events = db.audit_logs.create.mock.calls.map((c) => c[0].data.action);
    expect(events).toContain('privacy.erasure.item.failed');
    expect(events).not.toContain('privacy.erasure.case.completed');
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] a legal hold excepts the item with its ground and the executor is never called', async () => {
    const db = mockPrisma();
    caseWith(db, [item('a', 'pending')]);
    db.privacy_legal_holds.findFirst.mockResolvedValue({
      id: 'hold-1',
      ground: 'litigation',
    });
    db.privacy_erasure_work_items.findMany.mockResolvedValue([
      { state: 'lawfully_excepted', exception_ground: 'legal_hold:litigation' },
    ]);
    const executor = { execute: jest.fn() };
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      executor as unknown as LocalePolicyErasureExecutorService,
    );
    await service.execute(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-exec-0002',
    });
    expect(executor.execute).not.toHaveBeenCalled();
    expect(
      db.privacy_erasure_work_items.updateMany.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        state: 'lawfully_excepted',
        hold_id: 'hold-1',
        exception_ground: 'legal_hold:litigation',
      }),
    );
    expect(db.privacy_rights_cases.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'completed' } }),
    );
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] completes the case once every item is terminal', async () => {
    const db = mockPrisma();
    caseWith(db, [item('a', 'failed', { attempts: 1 })]);
    db.privacy_erasure_work_items.findMany.mockResolvedValue([
      { state: 'completed', exception_ground: null },
    ]);
    const executor = {
      execute: jest.fn().mockResolvedValue({ outcome: 'completed' }),
    };
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      executor as unknown as LocalePolicyErasureExecutorService,
    );
    await service.execute(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-exec-0003',
    });
    expect(executor.execute).toHaveBeenCalledTimes(1);
    const events = db.audit_logs.create.mock.calls.map((c) => c[0].data.action);
    expect(events).toEqual([
      'privacy.erasure.item.completed',
      'privacy.erasure.case.completed',
    ]);
  });

  it('[BP-RIGHTS-ERASE-001 FR-014] reads every page of work items before deciding the case may complete', async () => {
    const db = mockPrisma();
    caseWith(db, [item('a', 'completed')]);
    const done = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        id: `w${i}`,
        state: 'completed',
        exception_ground: null,
      }));
    // Page one is all terminal; the unfinished item sits on page two.
    db.privacy_erasure_work_items.findMany
      .mockResolvedValueOnce(done(500))
      .mockResolvedValueOnce([
        { id: 'w500', state: 'failed', exception_ground: null },
      ]);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    await service.execute(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-exec-0004',
    });
    const calls = db.privacy_erasure_work_items.findMany.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0]).toMatchObject({ take: 500 });
    expect(calls[1][0]).toMatchObject({
      take: 500,
      cursor: { id: 'w499' },
      skip: 1,
    });
    expect(db.privacy_rights_cases.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { state: 'erasure_in_progress' } }),
    );
  });
});
