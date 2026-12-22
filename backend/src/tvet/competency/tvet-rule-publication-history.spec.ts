import { Logger } from '@nestjs/common';
import {
  listCompetencyRulePublications,
  type RulePublicationHistoryRow,
} from './tvet-rule-publication-history.helper';
import {
  producerContext as ctx,
  producerFixture,
  sqlCalls,
} from './tvet-producer.spec-helper';

const query = {
  programmeId: '10000000-0000-4000-8000-000000000006',
  ruleKey: 'rule-1',
};
function row(version: number): RulePublicationHistoryRow {
  return {
    id: `version-${version}`,
    rule_key: query.ruleKey,
    version_no: version,
    accreditor_ref: 'authority-1',
    definition: { publication: { supersedes: null } },
    approved_by: ctx.actorId,
    approved_at: new Date('2026-12-22T00:00:00Z'),
  };
}

describe('J160 retained rule publication review history', () => {
  afterEach(() => jest.restoreAllMocks());
  it('refuses the default approver binding before querying protected records', async () => {
    const f = producerFixture();
    const warning = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    await expect(
      listCompetencyRulePublications(f.store, ctx, query),
    ).rejects.toMatchObject({
      response: { code: 'PRODUCER.NAMED_APPROVER.REQUIRED' },
    });
    expect(f.query).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledWith(
      'rule history denied code=PRODUCER.NAMED_APPROVER.REQUIRED',
    );
  });
  it('uses the exact family, actor and school, with no role-based bypass', async () => {
    const f = producerFixture();
    f.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      listCompetencyRulePublications(f.store, ctx, query, f.approvers),
    ).rejects.toMatchObject({
      response: {
        code: 'PRODUCER.NAMED_APPROVER.REQUIRED',
        message:
          'Invite and name an institution approver for this policy family.',
      },
    });
    expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
      ctx.organizationId,
      'competency_rule_versions',
      ctx.actorId,
    );
    expect(f.query).not.toHaveBeenCalled();
  });
  it('returns an honest empty page and never writes a default rule', async () => {
    const f = producerFixture();
    f.query.mockResolvedValue([]);
    await expect(
      listCompetencyRulePublications(f.store, ctx, query, f.approvers),
    ).resolves.toEqual({ data: [], next_cursor: null });
    expect(f.execute).not.toHaveBeenCalled();
    expect(f.audit).not.toHaveBeenCalled();
    const sql = sqlCalls(f.query)[0];
    expect(sql.text).toContain('tenant_id = $1::uuid');
    expect(sql.text).toContain('organization_id = $2::uuid');
    expect(sql.text).toContain('program_id = $3::uuid');
    expect(sql.text).toContain('rule_key = $4');
    expect(sql.values).toEqual([
      ctx.tenantId,
      ctx.organizationId,
      query.programmeId,
      query.ruleKey,
      null,
      null,
      26,
    ]);
    expect(sql.text).not.toMatch(/INSERT|UPDATE|DELETE/);
  });
  it('retains old definitions and provenance, with an exclusive stream cursor', async () => {
    const f = producerFixture();
    const old = row(2);
    f.query.mockResolvedValue([old, row(1)]);
    await expect(
      listCompetencyRulePublications(
        f.store,
        ctx,
        { ...query, beforeVersion: 3, limit: 1 },
        f.approvers,
      ),
    ).resolves.toEqual({ data: [old], next_cursor: 2 });
    const sql = sqlCalls(f.query)[0];
    expect(sql.text).toContain('version_no < $6::integer');
    expect(sql.text).toContain('ORDER BY version_no DESC, id ASC');
    expect(sql.values.slice(-3)).toEqual([3, 3, 2]);
  });
  it('does not manufacture a next page for an exact final page', async () => {
    const f = producerFixture();
    f.query.mockResolvedValue([row(1)]);
    await expect(
      listCompetencyRulePublications(
        f.store,
        ctx,
        { ...query, limit: 1 },
        f.approvers,
      ),
    ).resolves.toEqual({ data: [row(1)], next_cursor: null });
  });
  it.each([
    { limit: 1000, fetched: 101 },
    { limit: -1, fetched: 2 },
    { limit: 1.9, fetched: 2 },
    { limit: NaN, fetched: 26 },
    { limit: Infinity, fetched: 26 },
  ])('bounds a caller limit of $limit', async ({ limit, fetched }) => {
    const f = producerFixture();
    f.query.mockResolvedValue([]);
    await listCompetencyRulePublications(
      f.store,
      ctx,
      { ...query, limit },
      f.approvers,
    );
    expect(sqlCalls(f.query)[0].values.at(-1)).toBe(fetched);
  });
  it.each([
    { ruleKey: '' },
    { beforeVersion: 0 },
    { beforeVersion: 1.5 },
    { beforeVersion: NaN },
  ])('refuses a malformed stream cursor %j', async (invalid) => {
    const f = producerFixture();
    await expect(
      listCompetencyRulePublications(
        f.store,
        ctx,
        { ...query, ...invalid },
        f.approvers,
      ),
    ).rejects.toMatchObject({
      response: { code: 'COMPETENCY.RULE.HISTORY_QUERY_INVALID' },
    });
    expect(f.query).not.toHaveBeenCalled();
  });
  it('does not turn a failed authority or database read into empty success', async () => {
    const f = producerFixture();
    f.approvers.isNamedApprover.mockRejectedValueOnce(
      new Error('grant unavailable'),
    );
    await expect(
      listCompetencyRulePublications(f.store, ctx, query, f.approvers),
    ).rejects.toThrow('grant unavailable');
    expect(f.query).not.toHaveBeenCalled();
    f.query.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(
      listCompetencyRulePublications(f.store, ctx, query, f.approvers),
    ).rejects.toThrow('database unavailable');
  });
});
