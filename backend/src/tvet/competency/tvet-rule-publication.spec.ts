import { Prisma } from '@prisma/client';
import { producerDigest } from './tvet-producer-governance.helper';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import {
  publishCompetencyRule,
  type CompetencyRulePublication,
} from './tvet-rule-publication.helper';
import {
  producerContext as ctx,
  producerDecision,
  producerFixture,
  sqlCalls,
} from './tvet-producer.spec-helper';

function input(): CompetencyRulePublication {
  return {
    ...producerDecision(),
    programmeId: '10000000-0000-4000-8000-000000000006',
    ruleKey: 'rule-1',
    baseVersion: 0,
    certificationRuleVersionId: '10000000-0000-4000-8000-000000000007',
    accreditorRef: 'authority-1',
    mappingEvidenceRef: 'mapping-1',
    definition: JSON.parse(
      JSON.stringify(tvetRuleFixture()),
    ) as Prisma.InputJsonObject,
  };
}
describe('J160 immutable competency rule publication', () => {
  it('refuses moving a rule stream to another programme', async () => {
    const f = producerFixture();
    const i = { ...input(), baseVersion: 1 };
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([
        { id: 'old-1', version_no: 1, program_id: 'other-programme' },
      ]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
    expect(f.audit).not.toHaveBeenCalled();
  });
  it('appends an exact upstream mapping and a same-transaction audit, without editing earlier evaluations', async () => {
    const f = producerFixture();
    const i = input();
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.intentId, version_no: 1, definition: {} },
      ]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).resolves.toMatchObject({ id: i.intentId, version_no: 1 });
    expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
      ctx.organizationId,
      'tvet.competency_rules',
      ctx.actorId,
      f.tx,
    );
    const queries = sqlCalls(f.query);
    for (const q of queries) {
      expect(q.values).toContain(ctx.tenantId);
      expect(q.values).toContain(ctx.organizationId);
      expect(q.text).not.toMatch(/UPDATE|DELETE/);
    }
    // Ids, dates and the digest are columns; the JSON keeps the three texts.
    const insert = queries[3];
    for (const column of [
      'certification_rule_version_id',
      'author_id',
      'effective_from',
      'effective_until',
      'publication_digest',
      'supersedes',
    ])
      expect(insert.text).toContain(column);
    expect(insert.values).toEqual(
      expect.arrayContaining([
        i.certificationRuleVersionId,
        i.authorId,
        i.effectiveFrom,
        producerDigest(ctx, i),
      ]),
    );
    const definition = JSON.parse(
      String(insert.values.find((v) => String(v).startsWith('{'))),
    );
    expect(definition).not.toHaveProperty('publication_digest');
    expect(definition.publication).toEqual({
      mapping_evidence_ref: 'mapping-1',
      source_evidence_ref: i.evidenceRef,
      reason: i.reason,
    });
    expect(f.execute).toHaveBeenCalledTimes(1);
    expect(f.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        resource_type: 'competency_rule_versions',
        school_id: ctx.organizationId,
      }),
    });
  });
  it('appends a superseding version and retains the exact previous identifier', async () => {
    const f = producerFixture();
    const i = { ...input(), baseVersion: 1 };
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([
        { id: 'previous-1', version_no: 1, program_id: i.programmeId },
      ])
      .mockResolvedValueOnce([
        { id: i.intentId, version_no: 2, definition: {} },
      ]);
    await publishCompetencyRule(f.store, ctx, i, f.approvers);
    expect(sqlCalls(f.query)[3].values).toContain('previous-1');
  });
  it('refuses an unbound approver by default, without writing', async () => {
    const f = producerFixture();
    await expect(
      publishCompetencyRule(f.store, ctx, input()),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    expect(f.query).not.toHaveBeenCalled();
  });
  it('refuses self approval even if the port grants it', async () => {
    const f = producerFixture();
    await expect(
      publishCompetencyRule(
        f.store,
        ctx,
        { ...input(), authorId: ctx.actorId },
        f.approvers,
      ),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.SELF_APPROVAL.REFUSED' },
    });
    expect(f.approvers.isNamedApprover).not.toHaveBeenCalled();
  });
  it.each([
    'reason',
    'evidenceRef',
    'ruleKey',
    'accreditorRef',
    'mappingEvidenceRef',
  ] as const)('refuses absent %s', async (field) => {
    const f = producerFixture();
    await expect(
      publishCompetencyRule(
        f.store,
        ctx,
        { ...input(), [field]: '' },
        f.approvers,
      ),
    ).rejects.toThrow();
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each([-1, 1.5])('refuses invalid base %s', async (baseVersion) => {
    const f = producerFixture();
    await expect(
      publishCompetencyRule(
        f.store,
        ctx,
        { ...input(), baseVersion },
        f.approvers,
      ),
    ).rejects.toMatchObject({
      response: { code: 'COMPETENCY.RULE.SOURCE_REQUIRED' },
    });
  });
  it.each([new Date('invalid'), new Date('2026-12-21T00:00:00Z')])(
    'refuses invalid or reversed windows',
    async (effectiveUntil) => {
      const f = producerFixture();
      await expect(
        publishCompetencyRule(
          f.store,
          ctx,
          { ...input(), effectiveUntil },
          f.approvers,
        ),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.PROVENANCE.REQUIRED' },
      });
    },
  );
  it('refuses an invalid start date and absent rule values', async () => {
    const f = producerFixture();
    await expect(
      publishCompetencyRule(
        f.store,
        ctx,
        { ...input(), effectiveFrom: new Date('invalid') },
        f.approvers,
      ),
    ).rejects.toThrow();
    await expect(
      publishCompetencyRule(
        f.store,
        ctx,
        { ...input(), definition: {} },
        f.approvers,
      ),
    ).rejects.toThrow();
    // Refused by the parser before any statement: nothing is defaulted.
    expect(f.query).not.toHaveBeenCalled();
  });
  it('does not alias a missing or foreign programme/source to another rule table', async () => {
    const f = producerFixture();
    f.query.mockResolvedValue([]);
    await expect(
      publishCompetencyRule(f.store, ctx, input(), f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'COMPETENCY.RULE.SOURCE_REQUIRED' },
    });
  });
  it('checks source author attribution and stale versions', async () => {
    const f = producerFixture();
    const i = input();
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: ctx.actorId },
      ]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'COMPETENCY.RULE.AUTHOR_MISMATCH' },
    });
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([{ id: 'old', version_no: 1 }]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
  });
  it('BP-BLUEPRINT-0612-001 FR-018: a stale base of the same programme stream is a conflict', async () => {
    const f = producerFixture();
    const i = input();
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([
        { id: 'old-1', version_no: 1, program_id: i.programmeId },
      ])
      .mockResolvedValueOnce([
        { id: i.intentId, version_no: 1, definition: {} },
      ]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.VERSION.CONFLICT' },
    });
    expect(f.audit).not.toHaveBeenCalled();
  });
  it('faithful retries return the original without a second append or audit', async () => {
    const f = producerFixture();
    const i = input();
    const row = {
      id: i.intentId,
      version_no: 1,
      definition: {},
      publication_digest: producerDigest(ctx, i),
    };
    f.query.mockResolvedValueOnce([row]);
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).resolves.toEqual({ id: i.intentId, version_no: 1, definition: {} });
    expect(f.query).toHaveBeenCalledTimes(1);
    expect(f.audit).not.toHaveBeenCalled();
  });
  it.each([null, 'different-1'])(
    'refuses corrupt or substituted intent receipts',
    async (publication_digest) => {
      const f = producerFixture();
      f.query.mockResolvedValueOnce([
        {
          id: input().intentId,
          version_no: 1,
          definition: {},
          publication_digest,
        },
      ]);
      await expect(
        publishCompetencyRule(f.store, ctx, input(), f.approvers),
      ).rejects.toMatchObject({
        response: { code: 'PRODUCER.VERSION.CONFLICT' },
      });
    },
  );
  it('binds both window instants, scope and actor in the replay digest', () => {
    const i = input();
    const digest = producerDigest(ctx, i);
    expect(
      producerDigest(ctx, {
        ...i,
        effectiveFrom: new Date('2026-12-23T00:00:00Z'),
      }),
    ).not.toBe(digest);
    expect(
      producerDigest(ctx, {
        ...i,
        effectiveUntil: new Date('2026-12-24T00:00:00Z'),
      }),
    ).not.toBe(digest);
    expect(producerDigest({ ...ctx, actorId: i.authorId }, i)).not.toBe(digest);
  });
  it('propagates audit failure instead of reporting a successful publication', async () => {
    const f = producerFixture();
    const i = { ...input(), effectiveUntil: new Date('2027-01-01T00:00:00Z') };
    f.query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.certificationRuleVersionId, created_by: i.authorId },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { id: i.intentId, version_no: 1, definition: {} },
      ]);
    f.audit.mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(
      publishCompetencyRule(f.store, ctx, i, f.approvers),
    ).rejects.toThrow('audit unavailable');
  });
});
