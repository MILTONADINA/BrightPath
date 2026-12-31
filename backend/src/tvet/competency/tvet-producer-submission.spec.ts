import { Prisma } from '@prisma/client';
import { producerDigest } from './tvet-producer-governance.helper';
import {
  producerContext as ctx,
  producerFixture,
  sqlCalls,
} from './tvet-producer.spec-helper';
import {
  listProducerRequests,
  reviewProducerRequest,
  submitProducerRequest,
} from './tvet-producer-submission.helper';
import {
  decodeProducerSubmission,
  type ProducerFamily,
  type ProducerReview,
} from './tvet-producer-submission.types';
import {
  reviewFixture,
  submissionInput,
  submissionRow,
} from './tvet-producer-submission.spec-helper';

const families: ProducerFamily[] = [
  'competency_rule_versions',
  'competency_outcome_invalidations',
];
/** The nomination family each producer family is approved under, as literals. */
const NOMINATION_FAMILY: Record<string, string> = {
  competency_rule_versions: 'tvet.competency_rules',
  competency_outcome_invalidations: 'tvet.evidence_invalidation',
};
const review: ProducerReview = {
  intentId: '10000000-0000-4000-8000-000000000030',
  submissionId: '10000000-0000-4000-8000-000000000005',
  decision: 'approve',
  reason: 'Checked source and scope',
  evidenceRef: 'review-1',
};

describe.each(families)(
  '%s creator and independent reviewer lifecycle',
  (family) => {
    const submission = submissionInput(family);
    const creator = { ...ctx, actorId: submission.input.authorId };
    it('persists a creator request and audit without applying an effective rule or invalidation', async () => {
      const f = producerFixture();
      const row = submissionRow(submission);
      f.query.mockResolvedValueOnce([]).mockResolvedValueOnce([row]);
      await expect(
        submitProducerRequest(f.store, creator, submission),
      ).resolves.toEqual(row);
      const insert = sqlCalls(f.execute).find((s) => s.text.includes('INSERT'));
      expect(insert?.text).toContain(
        'INSERT INTO public.tvet_producer_submissions',
      );
      // The JSON keeps the texts; every id of the request is a column value.
      const input = JSON.parse(JSON.stringify(submission.input)) as Record<
        string,
        unknown
      >;
      const typed = JSON.parse(String(insert?.values[5])) as object;
      for (const [key, value] of Object.entries(input))
        if (key in typed) expect(typed).toHaveProperty([key], value);
        else if (value !== null) expect(insert?.values).toContain(value);
      expect(Object.keys(typed).filter((key) => /Id$/.test(key))).toEqual([]);
      expect(f.approvers.isNamedApprover).not.toHaveBeenCalled();
      expect(f.audit).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: creator.actorId,
          resource_type: 'tvet_producer_submissions',
        }),
      });
      expect(
        sqlCalls(f.query).every(
          (s) => !/INSERT INTO public.competency_/.test(s.text),
        ),
      ).toBe(true);
    });
    it('replays exactly but refuses a substituted request or author', async () => {
      const f = producerFixture();
      const normalized = decodeProducerSubmission(
        family,
        submissionRow(submission).payload,
      );
      f.query
        .mockResolvedValueOnce([
          { request_digest: producerDigest(creator, normalized) },
        ])
        .mockResolvedValueOnce([submissionRow(submission)]);
      await expect(
        submitProducerRequest(f.store, creator, submission),
      ).resolves.toMatchObject({ id: submission.input.intentId });
      expect(f.audit).not.toHaveBeenCalled();
      f.query.mockResolvedValueOnce([{ request_digest: 'different' }]);
      await expect(
        submitProducerRequest(f.store, creator, submission),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.VERSION.CONFLICT' },
      });
      await expect(
        submitProducerRequest(f.store, ctx, submission),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.SUBMISSION.AUTHOR_MISMATCH' },
      });
    });
    it('approves the exact persisted payload and atomically appends its review and audits', async () => {
      const f = reviewFixture(submission);
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).resolves.toMatchObject({ id: review.intentId, decision: 'approve' });
      expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
        ctx.organizationId,
        NOMINATION_FAMILY[family],
        ctx.actorId,
        f.tx,
      );
      const calls = [...sqlCalls(f.query), ...sqlCalls(f.execute)];
      expect(
        calls.some((s) => s.text.includes(`INSERT INTO public.${family}`)),
      ).toBe(true);
      expect(f.audit).toHaveBeenCalledWith({
        data: expect.objectContaining({
          resource_type: 'tvet_producer_reviews',
          user_id: ctx.actorId,
        }),
      });
      expect(
        calls.every(
          (s) => s.values.includes(ctx.tenantId) || s.text.includes('advisory'),
        ),
      ).toBe(true);
      expect(calls.every((s) => !/UPDATE|DELETE/.test(s.text))).toBe(true);
    });
    it('rejects without applying the requested effect and keeps the reason/evidence', async () => {
      const f = reviewFixture(submission);
      await expect(
        reviewProducerRequest(
          f.store,
          ctx,
          { ...review, decision: 'reject' },
          f.approvers,
        ),
      ).resolves.toMatchObject({ decision: 'reject' });
      const calls = [...sqlCalls(f.query), ...sqlCalls(f.execute)];
      expect(
        calls.some((s) => s.text.includes(`INSERT INTO public.${family}`)),
      ).toBe(false);
      expect(
        calls.find((s) =>
          s.text.includes('INSERT INTO public.tvet_producer_reviews'),
        )?.values,
      ).toContain(review.evidenceRef);
    });
    it('refuses missing approvers and self-review before any effective write', async () => {
      const f = reviewFixture(submission);
      await expect(
        reviewProducerRequest(f.store, ctx, review),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      await expect(
        reviewProducerRequest(f.store, creator, review, f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
      });
      expect(f.audit).not.toHaveBeenCalled();
      expect(sqlCalls(f.query).some((s) => s.text.includes('INSERT'))).toBe(
        false,
      );
    });
    it('refuses unauthorized rejection as strictly as approval', async () => {
      const f = reviewFixture(submission);
      const rejection = { ...review, decision: 'reject' as const };
      await expect(
        reviewProducerRequest(f.store, ctx, rejection),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      await expect(
        reviewProducerRequest(f.store, creator, rejection, f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
      });
      expect(f.audit).not.toHaveBeenCalled();
    });
    it('replays one identical review but refuses changed evidence, actor or decision', async () => {
      const f = reviewFixture(submission);
      const row = {
        id: review.intentId,
        submission_id: review.submissionId,
        decision: review.decision,
        request_digest: producerDigest(ctx, review),
      };
      f.query.mockResolvedValueOnce([f.row]).mockResolvedValueOnce([row]);
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).resolves.toEqual(row);
      expect(f.audit).not.toHaveBeenCalled();
      for (const input of [
        { ...review, decision: 'reject' as const },
        { ...review, evidenceRef: 'other' },
        { ...review, intentId: 'other-intent' },
      ]) {
        f.query.mockResolvedValueOnce([f.row]).mockResolvedValueOnce([row]);
        await expect(
          reviewProducerRequest(f.store, ctx, input, f.approvers),
        ).rejects.toMatchObject({
          response: { code: 'PRODUCER.VERSION.CONFLICT' },
        });
      }
      f.query.mockResolvedValueOnce([f.row]).mockResolvedValueOnce([row, row]);
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.VERSION.CONFLICT' },
      });
    });
    it('does not approve absent or corrupted retained requests', async () => {
      const f = reviewFixture(submission);
      f.query.mockResolvedValueOnce([]);
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).rejects.toThrow('Not found');
      // A typed column or a text that is not what was submitted.
      for (const corrupted of [
        { author_id: 'other-author' },
        { id: 'other-intent' },
        {
          payload: JSON.parse(
            JSON.stringify({ ...submission.input, reason: 'rewritten' }),
          ) as Prisma.JsonValue,
        },
      ]) {
        f.query
          .mockResolvedValueOnce([{ ...f.row, ...corrupted }])
          .mockResolvedValueOnce([]);
        await expect(
          reviewProducerRequest(f.store, ctx, review, f.approvers),
        ).rejects.toMatchObject({
          response: { code: 'PRODUCER.SUBMISSION.INVALID' },
        });
      }
    });
    it('rechecks a revoked approver even for an already decided request', async () => {
      const f = reviewFixture(submission);
      f.row.decision = 'approve';
      f.row.review_id = review.intentId;
      f.approvers.isNamedApprover.mockResolvedValue(false);
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      expect(f.audit).not.toHaveBeenCalled();
    });
    it('gives the creator an isolated own-request page without needing an approver', async () => {
      const f = producerFixture();
      const row = submissionRow(submission);
      f.query.mockResolvedValueOnce([row, { ...row, id: 'next' }]);
      await expect(
        listProducerRequests(f.store, creator, family, {
          own: true,
          afterId: row.id,
          limit: 1,
        }),
      ).resolves.toEqual({ data: [row], next_cursor: row.id });
      const sql = sqlCalls(f.query)[0];
      expect(sql.text).toContain('s.author_id=');
      expect(sql.text).toContain('s.tenant_id=');
      expect(sql.text).toContain('s.organization_id=');
      expect(sql.values).toEqual([
        creator.tenantId,
        creator.organizationId,
        family,
        false,
        creator.actorId,
        row.id,
        row.id,
        2,
      ]);
    });
    it('refuses reviewer reads by default and returns an honest empty page when authorized', async () => {
      const f = producerFixture();
      await expect(
        listProducerRequests(f.store, ctx, family, {}),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
      });
      expect(f.query).not.toHaveBeenCalled();
      f.query.mockResolvedValueOnce([]);
      await expect(
        listProducerRequests(f.store, ctx, family, {}, f.approvers),
      ).resolves.toEqual({ data: [], next_cursor: null });
      expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
        ctx.organizationId,
        NOMINATION_FAMILY[family],
        ctx.actorId,
        // A read writes nothing, so it brings no transaction.
        undefined,
      );
    });
    it('propagates grant, database and audit failures rather than returning success', async () => {
      const f = reviewFixture(submission);
      f.approvers.isNamedApprover.mockRejectedValueOnce(
        new Error('grant unavailable'),
      );
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).rejects.toThrow('grant unavailable');
      f.query.mockRejectedValueOnce(new Error('database unavailable'));
      await expect(
        reviewProducerRequest(f.store, ctx, review, f.approvers),
      ).rejects.toThrow('database unavailable');
      f.audit.mockRejectedValueOnce(new Error('audit unavailable'));
      await expect(
        reviewProducerRequest(
          f.store,
          ctx,
          { ...review, decision: 'reject' },
          f.approvers,
        ),
      ).rejects.toThrow('audit unavailable');
    });
  },
);
describe('closed submission and review validation', () => {
  it.each([0, 101, 1.5, NaN])('refuses invalid page size %s', async (limit) => {
    const f = producerFixture();
    await expect(
      listProducerRequests(f.store, ctx, families[0], { own: true, limit }),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.REVIEW.QUERY_INVALID' },
    });
  });
  it.each([{ reason: '' }, { evidenceRef: '' }, { decision: 'other' }])(
    'refuses malformed review %j',
    async (bad) => {
      const f = producerFixture();
      await expect(
        reviewProducerRequest(
          f.store,
          ctx,
          { ...review, ...bad } as ProducerReview,
          f.approvers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.REVIEW.PROVENANCE_REQUIRED' },
      });
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  const valid = submissionRow(submissionInput(families[0])).payload;
  it.each([
    null,
    [],
    '',
    { intentId: '' },
    { ...(valid as object), effectiveUntil: 'bad' },
    {
      ...(valid as object),
      effectiveUntil: '2026-12-23T00:00:00Z',
      baseVersion: -1,
    },
    { ...(valid as object), baseVersion: 1.5 },
    { ...(valid as object), definition: [] },
  ])('refuses invalid persisted payload %j', (payload) => {
    expect(() => decodeProducerSubmission(families[0], payload)).toThrow();
  });
  it('retains an explicit expiry and refuses an unknown family', () => {
    const payload = JSON.parse(
      JSON.stringify({
        ...submissionInput(families[0]).input,
        effectiveUntil: new Date('2027-01-01'),
      }),
    ) as Prisma.JsonValue;
    expect(
      decodeProducerSubmission(families[0], payload).input.effectiveUntil,
    ).toEqual(new Date('2027-01-01'));
    expect(() =>
      decodeProducerSubmission('other' as ProducerFamily, payload),
    ).toThrow();
  });
});
