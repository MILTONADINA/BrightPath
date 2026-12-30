import {
  readInvalidationReview,
  recordInvalidationReview,
  type InvalidationReview,
} from './tvet-invalidation-review.helper';
import { producerDigest } from './tvet-producer-governance.helper';
import {
  producerContext as ctx,
  producerDecision,
  producerFixture,
  sqlCalls,
} from './tvet-producer.spec-helper';

const source = {
  id: 'invalidation-1',
  outcome_id: 'outcome-1',
  reason: 'Disputed evidence',
  invalidated_by: ctx.actorId,
  rule_version_id: 'rule-1',
  student_id: 'learner-1',
  author_id: producerDecision().authorId,
  subject_id: null,
  review_recorded: false,
};
const input: InvalidationReview = {
  intentId: 'review-1',
  invalidationId: source.id,
  reason: 'Rechecked retained evidence',
  evidenceRef: 'source-1',
  followUpRef: 'award-review-1',
};
describe('J162 retained downstream human review', () => {
  it('pages retained receipts without losing recorded state at the end of history', async () => {
    const f = producerFixture();
    const recorded = { ...source, review_recorded: true };
    const reviews = Array.from({ length: 101 }, (_, i) => ({
      id: `audit-${i}`,
      user_id: ctx.actorId,
      changes: {},
    }));
    f.query.mockResolvedValueOnce([recorded]).mockResolvedValueOnce(reviews);
    const first = await readInvalidationReview(
      f.store,
      ctx,
      source.id,
      f.approvers,
    );
    expect(first.reviews).toHaveLength(100);
    expect(first.next_cursor).toBe('audit-99');
    f.query.mockResolvedValueOnce([recorded]).mockResolvedValueOnce([]);
    const end = await readInvalidationReview(
      f.store,
      ctx,
      source.id,
      f.approvers,
      first.next_cursor ?? undefined,
    );
    expect(end.reviews).toEqual([]);
    expect(end.review_state).toBe('RECORDED');
    expect(end.next_cursor).toBeNull();
    expect(sqlCalls(f.query)[3].values.slice(-2)).toEqual([
      'audit-99',
      'audit-99',
    ]);
  });
  it('reads exact invalidation and rule with truthful required/recorded states', async () => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([source]).mockResolvedValueOnce([]);
    await expect(
      readInvalidationReview(f.store, ctx, source.id, f.approvers),
    ).resolves.toEqual({
      invalidation: source,
      reviews: [],
      review_state: 'REQUIRED',
      next_cursor: null,
    });
    const reviews = [
      {
        id: 'audit-1',
        user_id: ctx.actorId,
        changes: { evidence: { follow_up_ref: input.followUpRef } },
      },
    ];
    const recorded = { ...source, review_recorded: true };
    f.query.mockResolvedValueOnce([recorded]).mockResolvedValueOnce(reviews);
    await expect(
      readInvalidationReview(f.store, ctx, source.id, f.approvers),
    ).resolves.toEqual({
      invalidation: recorded,
      reviews,
      review_state: 'RECORDED',
      next_cursor: null,
    });
    for (const sql of sqlCalls(f.query)) {
      expect(sql.values).toContain(ctx.tenantId);
      expect(sql.values).toContain(ctx.organizationId);
      expect(sql.values).toContain(source.id);
      // The filter is a typed column of the link table, never a JSON path.
      expect(sql.text).toContain('competency_invalidation_reviews');
      expect(sql.text).not.toContain('->');
    }
    expect(f.execute).not.toHaveBeenCalled();
  });
  it('appends reason, evidence and separate award follow-up without overwriting outcomes or awards', async () => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([source]).mockResolvedValueOnce([]);
    await expect(
      recordInvalidationReview(f.store, ctx, input, f.approvers),
    ).resolves.toEqual({ id: input.intentId, invalidation_id: source.id });
    expect(f.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resource_id: input.intentId,
        resource_type: 'competency_invalidation_review',
        changes: {
          evidence: {
            invalidation_id: source.id,
            outcome_id: source.outcome_id,
            rule_version_id: source.rule_version_id,
            reason: input.reason,
            evidence_ref: input.evidenceRef,
            follow_up_ref: input.followUpRef,
            request_digest: producerDigest(ctx, input),
          },
        },
      }),
    });
    // Besides the lock, one statement: the link row of this review.
    const writes = sqlCalls(f.execute).filter((s) =>
      /INSERT|UPDATE|DELETE/.test(s.text),
    );
    expect(writes).toHaveLength(1);
    expect(writes[0].text).toContain(
      'INSERT INTO public.competency_invalidation_reviews',
    );
    expect(writes[0].values).toEqual([
      input.intentId,
      ctx.tenantId,
      ctx.organizationId,
      source.id,
      producerDigest(ctx, input),
    ]);
  });
  it('replays one exact review but refuses changed provenance and ambiguous receipts', async () => {
    const f = producerFixture();
    f.query
      .mockResolvedValueOnce([source])
      .mockResolvedValueOnce([{ request_digest: producerDigest(ctx, input) }]);
    await expect(
      recordInvalidationReview(f.store, ctx, input, f.approvers),
    ).resolves.toEqual({ id: input.intentId, invalidation_id: source.id });
    expect(f.audit).not.toHaveBeenCalled();
    for (const rows of [
      [{ request_digest: 'different' }],
      [{ request_digest: 'same' }, { request_digest: 'same' }],
    ]) {
      f.query.mockResolvedValueOnce([source]).mockResolvedValueOnce(rows);
      await expect(
        recordInvalidationReview(f.store, ctx, input, f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.VERSION.CONFLICT' },
      });
    }
  });
  it('refuses absent/default authority, original authors and learner self-review', async () => {
    const f = producerFixture();
    await expect(
      readInvalidationReview(f.store, ctx, source.id),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    f.query.mockResolvedValueOnce([source]);
    await expect(
      recordInvalidationReview(f.store, ctx, input),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    f.query.mockResolvedValueOnce([source]);
    await expect(
      recordInvalidationReview(
        f.store,
        { ...ctx, actorId: source.author_id },
        input,
        f.approvers,
      ),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
    });
    f.query.mockResolvedValueOnce([{ ...source, subject_id: ctx.actorId }]);
    await expect(
      recordInvalidationReview(f.store, ctx, input, f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'COMPETENCY.INVALIDATION.SOURCE_REQUIRED' },
    });
    expect(f.audit).not.toHaveBeenCalled();
  });
  it.each(['reason', 'evidenceRef', 'followUpRef'])(
    'requires %s',
    async (field) => {
      const f = producerFixture();
      await expect(
        recordInvalidationReview(
          f.store,
          ctx,
          { ...input, [field]: '' },
          f.approvers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'COMPETENCY.INVALIDATION.REVIEW_EVIDENCE_REQUIRED' },
      });
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it('does not convert missing or unavailable evidence/audit into success', async () => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([]);
    await expect(
      readInvalidationReview(f.store, ctx, source.id, f.approvers),
    ).rejects.toThrow('Not found');
    f.query.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(
      recordInvalidationReview(f.store, ctx, input, f.approvers),
    ).rejects.toThrow('database unavailable');
    f.query.mockResolvedValueOnce([source]).mockResolvedValueOnce([]);
    f.audit.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(
      recordInvalidationReview(f.store, ctx, input, f.approvers),
    ).rejects.toThrow('audit unavailable');
  });
});
