import type { PrismaService } from '../prisma/prisma.service';
import { IMMUTABLE_HISTORY_REFS } from './locale-policy-erasure.helper';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import {
  actorInSchool,
  CASE,
  mockPrisma,
  openErasureCase,
  SCHOOL,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyRefusalException } from './locale-policy-request';

/**
 * US-24.4 acceptance: BP-RIGHTS-ERASE-AC-001, BP-BLUEPRINT-0349-R04-AC-001,
 * BP-BLUEPRINT-0434-R05-AC-001, BP-BLUEPRINT-0489-R02-AC-001. Erasure of a
 * subject with a legal hold and a settled payment returns a copy-by-copy
 * receipt; history is preserved; no generic delete-all exists.
 */
describe('US-24.4 approved erasure plan across the complete inventory', () => {
  it('[BP-RIGHTS-ERASE-001 US-24.4] returns a copy-by-copy receipt with settled payment history lawfully restricted', async () => {
    const db = mockPrisma();
    openErasureCase(db);
    const items: Array<Record<string, unknown>> = [];
    db.privacy_erasure_work_items.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `item-${items.length + 1}`,
          failure_class: null,
          attempts: 0,
          ...data,
        };
        items.push(row);
        return Promise.resolve(row);
      },
    );
    db.privacy_rights_cases.findFirst.mockImplementation(() =>
      Promise.resolve({
        id: CASE,
        organization_id: SCHOOL,
        subject_ref: 'subject-1',
        right_kind: 'erasure',
        state: 'open',
        clock_origin: new Date('2026-11-10T00:00:00Z'),
        deadline_policy_ref: 'matrix:M-1#rights',
        matrix_version: 'M-1',
        privacy_erasure_work_items: items,
        _count: { privacy_rights_case_requests: 2 },
      }),
    );
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    const receipt = await service.approve(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-approve-1',
    });
    const finance = receipt.work_items.find(
      (i) => i.copy_ref === 'primary:finance_history',
    );
    expect(finance).toEqual(
      expect.objectContaining({
        state: 'lawfully_excepted',
        exception_ground: 'retention:matrix:M-1#retention',
      }),
    );
    expect(receipt.work_items.length).toBe(7 + IMMUTABLE_HISTORY_REFS.length);
    expect(receipt.deadline_policy_ref).toBe('matrix:M-1#rights');
  });

  it('[BP-RIGHTS-ERASE-001 US-24.4] a case that is not a verified erasure case cannot be planned', async () => {
    const db = mockPrisma();
    openErasureCase(db);
    db.privacy_rights_cases.findFirst.mockResolvedValue({
      id: CASE,
      right_kind: 'erasure',
      state: 'awaiting_verification',
      privacy_erasure_work_items: [],
      _count: { privacy_rights_case_requests: 1 },
    });
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    const error = await service
      .approve(actorInSchool(), CASE, SCHOOL, { intent_id: 'intent-approve-2' })
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'CASE_NOT_READY',
    );
    expect(db.privacy_erasure_plans.create).not.toHaveBeenCalled();
  });

  it('[BP-RIGHTS-ERASE-001 US-24.4] a plan without an approved jurisdiction is refused (no default retention)', async () => {
    const db = mockPrisma();
    openErasureCase(db);
    db.jurisdiction_profiles.findFirst.mockResolvedValue(null);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    const error = await service
      .approve(actorInSchool(), CASE, SCHOOL, { intent_id: 'intent-approve-3' })
      .catch((e: unknown) => e);
    expect((error as LocalePolicyRefusalException).refusal).toBe(
      'JURISDICTION_NOT_CONFIGURED',
    );
  });
});
