import { invalidateCompetencyOutcome } from './tvet-outcome-invalidation.helper';
import { producerDigest } from './tvet-producer-governance.helper';
import {
  producerContext as ctx,
  producerDecision,
  producerFixture,
  sqlCalls,
} from './tvet-producer.spec-helper';
const input = () => ({
  ...producerDecision(),
  outcomeId: '10000000-0000-4000-8000-000000000020',
  expectedRuleVersionId: 'rule-1',
});
const source = () => ({
  student_id: 'student-1',
  rule_version_id: 'rule-1',
  author_id: input().authorId,
  subject_id: null,
});
describe('J162 append-only outcome invalidation', () => {
  it('appends an independently authorized invalidation and retains provenance with a downstream review signal', async () => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([source()]).mockResolvedValueOnce([]);
    const i = input();
    await expect(
      invalidateCompetencyOutcome(f.store, ctx, i, f.approvers),
    ).resolves.toMatchObject({ id: i.intentId, outcome_id: i.outcomeId });
    expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
      ctx.organizationId,
      'tvet.evidence_invalidation',
      ctx.actorId,
      f.tx,
    );
    expect(f.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changes: {
          evidence: expect.objectContaining({
            downstream_review: 'REQUIRED',
            rule_version_id: i.expectedRuleVersionId,
            source_evidence_ref: i.evidenceRef,
          }),
        },
      }),
    });
    for (const sql of [...sqlCalls(f.query), ...sqlCalls(f.execute).slice(1)]) {
      expect(sql.text).not.toMatch(/UPDATE|DELETE/);
      expect(sql.values).toContain(ctx.tenantId);
      expect(sql.values).toContain(ctx.organizationId);
      expect(sql.text).not.toContain('changes');
    }
    // The replay digest is a column of the invalidation, not audit JSON.
    const insert = sqlCalls(f.execute)[1];
    expect(insert.text).toContain('request_digest');
    expect(insert.values).toContain(producerDigest(ctx, i));
  });
  it('refuses without a named approver by default', async () => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([source()]).mockResolvedValueOnce([]);
    await expect(
      invalidateCompetencyOutcome(f.store, ctx, input()),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([
    { authorId: ctx.actorId },
    { effectiveFrom: new Date('2999-01-01') },
    { effectiveUntil: new Date('2999-01-01') },
  ])('refuses self correction and unsupported windows', async (over) => {
    const f = producerFixture();
    await expect(
      invalidateCompetencyOutcome(
        f.store,
        ctx,
        { ...input(), ...over },
        f.approvers,
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([
    null,
    { ...source(), rule_version_id: 'other-rule' },
    { ...source(), author_id: 'other-author' },
    { ...source(), subject_id: ctx.actorId },
  ])(
    'refuses missing, wrong-scope, stale or self-subject source',
    async (row) => {
      const f = producerFixture();
      f.query.mockResolvedValueOnce(row ? [row] : []);
      await expect(
        invalidateCompetencyOutcome(f.store, ctx, input(), f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'COMPETENCY.INVALIDATION.SOURCE_REQUIRED' },
      });
      expect(f.audit).not.toHaveBeenCalled();
    },
  );
  it('replays exactly one receipt without another write', async () => {
    const f = producerFixture();
    const i = input();
    const row = {
      id: i.intentId,
      outcome_id: i.outcomeId,
      request_digest: producerDigest(ctx, i),
    };
    f.query.mockResolvedValueOnce([source()]).mockResolvedValueOnce([row]);
    await expect(
      invalidateCompetencyOutcome(f.store, ctx, i, f.approvers),
    ).resolves.toEqual(row);
    expect(f.execute).toHaveBeenCalledTimes(1);
    expect(f.audit).not.toHaveBeenCalled();
  });
  it.each([
    { rows: [{ id: 'other-id', request_digest: 'digest-1' }] },
    { rows: [{ id: input().intentId, request_digest: 'digest-1' }] },
    { rows: [{ id: 'a' }, { id: 'b' }] },
  ])('refuses competing or changed-intent invalidation', async ({ rows }) => {
    const f = producerFixture();
    f.query.mockResolvedValueOnce([source()]).mockResolvedValueOnce(rows);
    await expect(
      invalidateCompetencyOutcome(f.store, ctx, input(), f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
  });
});
