import { ConflictException } from '@nestjs/common';
import {
  idempotencyMismatch,
  learnerBatchFingerprint,
  learnerBatchIdempotencyKey,
  persistValidatedLearnerBatch,
} from './learner-batch-create.helper';

const item = (over: Record<string, unknown> = {}) => ({
  learner_number: ' L-1 ',
  first_name: 'Ada',
  last_name: 'Obi',
  grade_level_id: 'g1',
  class_section_id: 'cs1',
  status: 'active',
  ...over,
});
const dto = (items: object[]) =>
  ({
    organization_id: 'o1',
    academic_year_id: 'ay1',
    intent_id: 'i1',
    items,
  }) as never;
const finding = (
  i: number,
  outcome: string,
  extra: Record<string, unknown> = {},
) => ({
  item_index: i,
  duplicate_of_index: null,
  validation_code: null,
  outcome,
  error_code: null,
  ...extra,
});

describe('learner-batch-create.helper', () => {
  it('fingerprints by effect-defining content, trimming learner numbers but keeping order', () => {
    const a = learnerBatchFingerprint(
      dto([item(), item({ learner_number: 'L-2' })]),
    );
    expect(
      learnerBatchFingerprint(
        dto([item({ learner_number: 'L-1' }), item({ learner_number: 'L-2' })]),
      ),
    ).toBe(a);
    expect(
      learnerBatchFingerprint(
        dto([item({ learner_number: 'L-2' }), item({ learner_number: 'L-1' })]),
      ),
    ).not.toBe(a);
    expect(learnerBatchFingerprint(dto([item({ gender: 'f' })]))).not.toBe(
      learnerBatchFingerprint(dto([item()])),
    );
    expect(
      learnerBatchFingerprint(dto([item({ date_of_birth: '2015-01-01' })])),
    ).not.toBe(learnerBatchFingerprint(dto([item()])));
  });

  it('derives the idempotency key from the header, else the intent id', () => {
    const fromIntent = learnerBatchIdempotencyKey('intent-1');
    expect(fromIntent).toMatch(/^[0-9a-f]{64}$/);
    expect(learnerBatchIdempotencyKey('intent-1', '')).toBe(fromIntent);
    expect(learnerBatchIdempotencyKey('intent-1', 'hdr-1')).not.toBe(
      fromIntent,
    );
    expect(learnerBatchIdempotencyKey('other', 'hdr-1')).toBe(
      learnerBatchIdempotencyKey('intent-1', 'hdr-1'),
    );
  });

  it('builds the 409 for a reused idempotency key', () => {
    const err = idempotencyMismatch();
    expect(err).toBeInstanceOf(ConflictException);
    expect(err.getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  describe('persistValidatedLearnerBatch', () => {
    const actor = { tenantId: 't1', actorId: 'a1' } as never;
    const keys = { idempotencyKey: 'k'.repeat(64), fingerprint: 'fp' };
    let tx: {
      learner_batches: { create: jest.Mock };
      learner_batch_items: { createMany: jest.Mock };
      audit_logs: { create: jest.Mock };
    };
    beforeEach(() => {
      tx = {
        learner_batches: {
          create: jest
            .fn()
            .mockResolvedValue({
              id: 'b1',
              rejected_count: 1,
              conflicted_count: 1,
              skipped_duplicate_count: 1,
            }),
        },
        learner_batch_items: { createMany: jest.fn() },
        audit_logs: { create: jest.fn() },
      };
    });

    it('persists the batch counters and one row per item, scoped to tenant and school', async () => {
      const items = [
        item({ date_of_birth: '2015-02-03', gender: 'f' }),
        item({ learner_number: 'L-2' }),
        item({ learner_number: 'L-3' }),
        item({ learner_number: 'L-4' }),
      ];
      const findings = [
        finding(0, 'rejected', { validation_code: 'BAD', error_code: 'E1' }),
        finding(1, 'pending'),
        finding(2, 'conflicted'),
        finding(3, 'skipped_duplicate', { duplicate_of_index: 1 }),
      ];
      const batch = await persistValidatedLearnerBatch(
        tx as never,
        actor,
        dto(items),
        findings,
        keys,
      );
      expect(batch.id).toBe('b1');
      expect(tx.learner_batches.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        academic_year_id: 'ay1',
        created_by: 'a1',
        intent_id: 'i1',
        idempotency_key: keys.idempotencyKey,
        request_fingerprint: 'fp',
        total_items: 4,
        next_item_index: 1,
        pending_count: 1,
        rejected_count: 1,
        conflicted_count: 1,
        skipped_duplicate_count: 1,
      });
      const rows = tx.learner_batch_items.createMany.mock.calls[0][0].data;
      expect(rows).toHaveLength(4);
      expect(rows[0]).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        batch_id: 'b1',
        item_index: 0,
        learner_number: 'L-1',
        date_of_birth: new Date('2015-02-03'),
        gender: 'f',
        validation_code: 'BAD',
        error_code: 'E1',
        outcome: 'rejected',
      });
      expect(rows[0].decided_at).toBeInstanceOf(Date);
      expect(rows[1]).toMatchObject({
        date_of_birth: null,
        gender: null,
        decided_at: null,
        outcome: 'pending',
      });
      expect(rows[3].duplicate_of_index).toBe(1);
      expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: 't1',
        school_id: 'o1',
        resource_id: 'b1',
        action: 'learner_batch.validated',
        changes: {
          total_items: 4,
          rejected: 1,
          conflicted: 1,
          skipped_duplicate: 1,
        },
      });
    });

    it('points next_item_index past the end when nothing is pending', async () => {
      await persistValidatedLearnerBatch(
        tx as never,
        actor,
        dto([item()]),
        [finding(0, 'rejected')],
        keys,
      );
      expect(tx.learner_batches.create.mock.calls[0][0].data).toMatchObject({
        next_item_index: 1,
        pending_count: 0,
      });
    });
  });
});
