import {
  readInvalidationReview,
  recordInvalidationReview,
} from './tvet-invalidation-review.helper';
import { invalidateCompetencyOutcome } from './tvet-outcome-invalidation.helper';
import {
  listProducerRequests,
  reviewProducerRequest,
  submitProducerRequest,
} from './tvet-producer-submission.helper';
import { publishCompetencyRule } from './tvet-rule-publication.helper';
import { listCompetencyRulePublications } from './tvet-rule-publication-history.helper';
import {
  approveAll,
  AUTHOR,
  FOREIGN,
  HOME,
  IDS,
  invalidation,
  publication,
  startScopeDatabase,
  uuid,
} from './tvet-producer-scope.spec-helper';

jest.setTimeout(60_000);

const creator = { ...HOME, actorId: AUTHOR };
const request = () => ({
  family: 'competency_rule_versions' as const,
  input: publication(),
});
const approval = {
  intentId: uuid(30),
  submissionId: IDS.submission,
  decision: 'approve' as const,
  reason: 'Checked source',
  evidenceRef: 'review-1',
};
const history = { programmeId: IDS.programme, ruleKey: 'rule-1' };
const receipt = {
  intentId: uuid(31),
  invalidationId: IDS.invalidation,
  reason: 'Rechecked',
  evidenceRef: 'source-1',
  followUpRef: 'follow-up-1',
};
const sourceRequired = {
  response: { code: 'COMPETENCY.RULE.SOURCE_REQUIRED' },
};
const outcomeRequired = {
  response: { code: 'COMPETENCY.INVALIDATION.SOURCE_REQUIRED' },
};

describe('J160/J162 producer SQL against a real database, two tenants and two schools', () => {
  let db: ReturnType<typeof startScopeDatabase>;
  beforeAll(() => {
    db = startScopeDatabase();
  });
  beforeEach(() => db.reset());
  afterAll(() => db.close());

  const submit = () => submitProducerRequest(db.store, creator, request());
  const publish = (ctx = HOME, intentId = IDS.submission) =>
    publishCompetencyRule(db.store, ctx, publication(intentId), approveAll);
  const invalidate = (ctx = HOME) =>
    invalidateCompetencyOutcome(db.store, ctx, invalidation(), approveAll);
  const requests = (ctx = HOME, own = false) =>
    listProducerRequests(
      db.store,
      ctx,
      'competency_rule_versions',
      { own },
      approveAll,
    );
  const read = (ctx = HOME) =>
    readInvalidationReview(db.store, ctx, IDS.invalidation, approveAll);
  const record = (ctx = HOME) =>
    recordInvalidationReview(db.store, ctx, receipt, approveAll);
  /** Re-home one source row, leaving every other record where it was. */
  const move = (
    table: string,
    scope: { tenantId: string; organizationId: string },
  ) =>
    db.send(`UPDATE public.${table} SET tenant_id=$1, organization_id=$2`, [
      scope.tenantId,
      scope.organizationId,
    ]);

  describe.each(FOREIGN)('a request or row of $label', (foreign) => {
    const other = {
      tenantId: foreign.tenantId,
      organizationId: foreign.organizationId,
    };
    const outsider = { ...HOME, ...other };

    it('BP-BLUEPRINT-0612-001 FR-017: cannot read, decide, replay or list a home request and writes nothing', async () => {
      await submit();
      const before = await db.snapshot();
      await expect(
        reviewProducerRequest(db.store, outsider, approval, approveAll),
      ).rejects.toThrow('Not found');
      await expect(requests(outsider)).resolves.toMatchObject({ data: [] });
      await expect(
        requests({ ...outsider, actorId: AUTHOR }, true),
      ).resolves.toMatchObject({ data: [] });
      // The prior-receipt lookup sees nothing, so only the global id key stops it.
      await expect(
        submitProducerRequest(db.store, { ...creator, ...other }, request()),
      ).rejects.toThrow('duplicate key');
      expect(await db.snapshot()).toEqual(before);
      await expect(requests()).resolves.toMatchObject({
        data: [{ id: IDS.submission }],
      });
    });

    it('BP-BLUEPRINT-0612-001 FR-017: a foreign review row neither annotates nor blocks the home request', async () => {
      await submit();
      await db.insert('tvet_producer_reviews', {
        id: uuid(40),
        ...db.at(other),
        submission_id: IDS.submission,
        reviewer_id: uuid(41),
        decision: 'reject',
        request_digest: 'foreign',
      });
      await expect(requests()).resolves.toMatchObject({
        data: [{ id: IDS.submission, decision: null }],
      });
      await expect(
        reviewProducerRequest(db.store, HOME, approval, approveAll),
      ).resolves.toMatchObject({ id: approval.intentId, decision: 'approve' });
      await expect(
        db.send(
          'SELECT tenant_id, organization_id FROM public.tvet_producer_reviews WHERE id=$1',
          [approval.intentId],
        ),
      ).resolves.toEqual([db.at(HOME)]);
    });

    it('BP-BLUEPRINT-0612-001 FR-018: finds no receipt, source or history and publishes nothing', async () => {
      await publish();
      const before = await db.snapshot();
      await expect(publish(outsider)).rejects.toMatchObject(sourceRequired);
      await expect(publish(outsider, uuid(42))).rejects.toMatchObject(
        sourceRequired,
      );
      await expect(
        listCompetencyRulePublications(db.store, outsider, history, approveAll),
      ).resolves.toEqual({ data: [], next_cursor: null });
      expect(await db.snapshot()).toEqual(before);
    });

    it('BP-BLUEPRINT-0612-001 FR-018: a foreign rule stream does not set the home version or history', async () => {
      await db.insert('competency_rule_versions', {
        id: uuid(43),
        ...db.at(other),
        rule_key: 'rule-1',
        version_no: 5,
        program_id: IDS.programme,
        definition: '{}',
      });
      await expect(publish()).resolves.toMatchObject({ version_no: 1 });
      const page = await listCompetencyRulePublications(
        db.store,
        HOME,
        history,
        approveAll,
      );
      expect(page.data.map((row) => row.id)).toEqual([IDS.submission]);
    });

    it('BP-BLUEPRINT-0612-001 FR-017: a creator replay never shows a foreign decision', async () => {
      await submit();
      await db.insert('tvet_producer_reviews', {
        id: uuid(45),
        ...db.at(other),
        submission_id: IDS.submission,
        reviewer_id: uuid(41),
        decision: 'reject',
        request_digest: 'foreign',
      });
      await expect(submit()).resolves.toMatchObject({
        decision: null,
        review_id: null,
      });
    });

    it('BP-BLUEPRINT-0610-001 FR-021: a home invalidation whose whole outcome chain is foreign is not found', async () => {
      await invalidate();
      await move('competency_component_outcomes', other);
      await move('staff', other);
      await move('students', other);
      await expect(read()).rejects.toThrow('Not found');
      await expect(record()).rejects.toThrow('Not found');
    });

    it.each([
      'programs',
      'regulator_authority_versions',
      'accreditor_vocabulary_versions',
    ])(
      'BP-BLUEPRINT-0612-001 FR-018: a home source joined to a foreign %s row is refused',
      async (table) => {
        await move(table, other);
        const before = await db.snapshot();
        await expect(publish()).rejects.toMatchObject(sourceRequired);
        expect(await db.snapshot()).toEqual(before);
      },
    );

    it('BP-BLUEPRINT-0610-001 FR-020: reads no home outcome and invalidates nothing', async () => {
      const before = await db.snapshot();
      await expect(invalidate(outsider)).rejects.toMatchObject(outcomeRequired);
      expect(await db.snapshot()).toEqual(before);
    });

    it.each(['staff', 'students'])(
      'BP-BLUEPRINT-0610-001 FR-020: a home outcome joined to a foreign %s row is refused',
      async (table) => {
        await move(table, other);
        const before = await db.snapshot();
        await expect(invalidate()).rejects.toMatchObject(outcomeRequired);
        expect(await db.snapshot()).toEqual(before);
      },
    );

    it('BP-BLUEPRINT-0610-001 FR-020: a foreign invalidation or audit row is never the home receipt', async () => {
      await db.insert('competency_outcome_invalidations', {
        id: uuid(44),
        ...db.at(other),
        outcome_id: IDS.outcome,
      });
      const first = await invalidate();
      await db.insert('audit_logs', {
        tenant_id: other.tenantId,
        school_id: other.organizationId,
        resource_type: 'competency_outcome_invalidations',
        resource_id: IDS.invalidation,
        changes: '{"evidence":{"request_digest":"foreign"}}',
      });
      await expect(invalidate()).resolves.toEqual(first);
      await expect(
        db.send(
          'SELECT tenant_id, organization_id FROM public.competency_outcome_invalidations WHERE id=$1',
          [IDS.invalidation],
        ),
      ).resolves.toEqual([db.at(HOME)]);
    });

    it('BP-BLUEPRINT-0610-001 FR-021: reads and records nothing about a home invalidation', async () => {
      await invalidate();
      const before = await db.snapshot();
      await expect(read(outsider)).rejects.toThrow('Not found');
      await expect(record(outsider)).rejects.toThrow('Not found');
      expect(await db.snapshot()).toEqual(before);
    });

    it.each(['competency_component_outcomes', 'staff', 'students'])(
      'BP-BLUEPRINT-0610-001 FR-021: a home invalidation joined to a foreign %s row is not found',
      async (table) => {
        await invalidate();
        await move(table, other);
        await expect(read()).rejects.toThrow('Not found');
      },
    );

    it('BP-BLUEPRINT-0610-001 FR-021: a foreign receipt neither marks, appears in nor blocks the home review', async () => {
      await invalidate();
      await db.insert('audit_logs', {
        tenant_id: other.tenantId,
        school_id: other.organizationId,
        resource_type: 'competency_invalidation_review',
        resource_id: receipt.intentId,
        changes: JSON.stringify({
          evidence: {
            invalidation_id: IDS.invalidation,
            request_digest: 'foreign',
          },
        }),
      });
      await expect(read()).resolves.toMatchObject({
        reviews: [],
        review_state: 'REQUIRED',
      });
      await expect(record()).resolves.toMatchObject({ id: receipt.intentId });
      const after = await read();
      expect(after.review_state).toBe('RECORDED');
      expect(after.reviews).toHaveLength(1);
    });
  });

  it('BP-BLUEPRINT-0612-001 FR-017: a failed audit record leaves neither the effect nor the review', async () => {
    await submit();
    const before = await db.snapshot();
    // The effect's own audit succeeds; the review's audit, written last, fails.
    const write = db.audit.getMockImplementation()!;
    db.audit.mockImplementationOnce(write).mockImplementationOnce(() => {
      throw new Error('audit unavailable');
    });
    await expect(
      reviewProducerRequest(db.store, HOME, approval, approveAll),
    ).rejects.toThrow('audit unavailable');
    expect(await db.snapshot()).toEqual(before);
  });
});
