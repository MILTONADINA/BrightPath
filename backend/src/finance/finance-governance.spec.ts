import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { requestDigest } from '../auth/principal-capabilities.helper';
import {
  type FinanceGovernanceActor,
  type FinanceGovernanceFamily,
  type GovernancePublication,
  type GovernanceVersion,
  policyAllows,
  validateGovernanceContent,
} from './finance-governance-contract.helper';
import { FinanceGovernanceDraftDto } from './dto/finance-governance.dto';
import { FinanceGovernanceService } from './finance-governance.service';
import {
  governedPublicationCurrent,
  lockGovernanceSchool,
  readableDraftSql,
  requireGovernanceGrant,
} from './finance-governance-store.helper';
import { listGovernanceDrafts } from './finance-governance-list.helper';
import { loadExactDecisions } from './provider-operation-store.helper';
import { gatewayOperationAdmissionStatus } from './gateway-operation-admission-status.helper';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
} from './restricted-fund-allocation.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(async () => undefined),
}));
const audit = jest.mocked(writeAuditWithFact);
const now = new Date('2026-12-22T09:00:00.000Z');
const end = new Date('2026-12-23T09:00:00.000Z');
const actor: FinanceGovernanceActor = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  userId: 'approver-1',
  mfaVerified: true,
  impersonated: false,
};
const fund = {
  purpose_ref: 'school-purpose-1',
  currency: 'KES',
  custody_ref: 'school-custody-1',
  retirement_rule_ref: 'school-retirement-1',
};
const provider = {
  operation: 'PROMPT',
  provider: 'stripe',
  product_version: 'school-version-1',
  account_ref: 'school-account-1',
  environment: 'SANDBOX',
  country: 'KE',
  currency: 'KES',
  custody_ref: 'school-custody-2',
  retirement_rule_ref: 'school-retirement-2',
  evidence_state: 'CLEAR',
};
type Row = Record<string, unknown>;
function fixture() {
  const drafts: Row[] = [];
  const versions: Row[] = [];
  let granted = true;
  let school = true;
  const query = jest.fn(
    async (first: Prisma.Sql | TemplateStringsArray, ...rest: unknown[]) => {
      const sql = Array.isArray(first)
        ? Prisma.sql(first as TemplateStringsArray, ...rest)
        : (first as Prisma.Sql);
      const text = sql.text;
      const values = sql.values;
      if (text.includes('SELECT g.id'))
        return granted ? [{ id: 'grant-1' }] : [];
      if (text.includes('FROM public.organizations'))
        return school ? [{ id: actor.organizationId }] : [];
      if (text.includes('INSERT INTO public.finance_governance_')) {
        const columns = text
          .match(/\(([^)]+)\)\s*VALUES/)?.[1]
          .replace(/\s/g, '')
          .split(',');
        if (!columns) throw new Error('Unsupported insert');
        const row: Row = Object.fromEntries(
          columns.map((name, i) => [name, values[i]]),
        );
        row.content = JSON.parse(String(row.content));
        (text.includes('_drafts') ? drafts : versions).push(row);
        return [row];
      }
      if (text.includes('p.subject_ref <>')) {
        const [tenant, school, subject, content, from] = values as [
          string,
          string,
          string,
          string,
          Date,
        ];
        const scoped = versions.filter(
          (r) =>
            r.tenant_id === tenant &&
            r.organization_id === school &&
            r.family === 'FUND',
        );
        return scoped.filter(
          (r) =>
            r.subject_ref !== subject &&
            r.event_kind === 'PUBLISH' &&
            requestDigest(r.content as Prisma.JsonObject) ===
              requestDigest(JSON.parse(content) as Prisma.JsonObject) &&
            (r.effective_to as Date) > from &&
            !scoped.some(
              (n) =>
                n.subject_ref === r.subject_ref &&
                Number(n.version) > Number(r.version) &&
                (n.effective_from as Date) <= from,
            ),
        );
      }
      const source = text.includes('_drafts') ? drafts : versions;
      let rows = source.filter(
        (r) => r.tenant_id === values[0] && r.organization_id === values[1],
      );
      if (text.includes('created_by ='))
        rows = rows.filter(
          (r) => r.created_by === values[2] && r.intent_id === values[3],
        );
      else if (text.includes('AND id ='))
        rows = rows.filter((r) => r.id === values[2]);
      else
        rows = rows
          .filter(
            (r) =>
              r.family === values[2] &&
              r.subject_ref === values[3] &&
              (!values[4] || (r.effective_from as Date) <= (values[4] as Date)),
          )
          .sort((a, b) => Number(b.version) - Number(a.version));
      return rows.slice(0, 1);
    },
  );
  const execute = jest.fn(async () => 1);
  const db = {
    $queryRaw: query,
    $executeRaw: execute,
    $transaction: async (
      fn: (tx: typeof db) => Promise<unknown>,
    ): Promise<unknown> => fn(db),
    provider_operation_decisions: {
      findMany: jest.fn(async (): Promise<Row[]> => []),
    },
  };
  const service = new FinanceGovernanceService(db as never);
  let sequence = 0;
  const draft = (
    family: FinanceGovernanceFamily,
    content: Prisma.JsonObject,
    subject = 'policy',
  ) =>
    service.draft(
      { ...actor, userId: 'drafter-1' },
      {
        family,
        content,
        subject_ref: subject,
        intent_id: `intent-${++sequence}`,
      },
      now,
    );
  const input = (
    id: string,
    over: Partial<GovernancePublication> = {},
  ): GovernancePublication => ({
    draft_id: id,
    intent_id: `publish-${++sequence}`,
    expected_previous_id: null,
    event_kind: 'PUBLISH',
    effective_from: now.toISOString(),
    effective_to: end.toISOString(),
    reason: 'school-reason-1',
    evidence_ref: 'school-evidence-1',
    provenance_ref: 'school-provenance-1',
    ...over,
  });
  return {
    db,
    query,
    execute,
    service,
    drafts,
    versions,
    draft,
    input,
    setGranted: (value: boolean) => {
      granted = value;
    },
    setSchool: (value: boolean) => {
      school = value;
    },
  };
}
const refusal = { response: { code: expect.any(String) } };
beforeEach(() => audit.mockClear());

describe('J175/J196 school policy values and independent publication', () => {
  it('validates both school policy families without invented values', () => {
    validateGovernanceContent('FUND_POLICY', { rules: [fund] });
    validateGovernanceContent('PROVIDER_POLICY', { rules: [provider] });
    validateGovernanceContent('PROVIDER', {
      ...provider,
      operation: 'TOKENIZE',
      currency: null,
    });
    validateGovernanceContent('PROVIDER', {
      ...provider,
      evidence_state: 'UNKNOWN',
    });
    expect(() => validateGovernanceContent('OTHER' as never, fund)).toThrow();
    for (const rules of [
      null,
      [],
      [null],
      [['not-object']],
      [0],
      Array(101).fill(fund),
    ])
      expect(() =>
        validateGovernanceContent('FUND_POLICY', { rules }),
      ).toThrow();
    expect(() =>
      validateGovernanceContent('FUND_POLICY', {
        rules: [fund],
        default: 'not-allowed',
      }),
    ).toThrow();
    for (const content of [
      { ...fund, currency: 'kes' },
      { ...fund, custody_ref: '' },
      { ...fund, purpose_ref: 2 },
      { ...fund, purpose_ref: 'x'.repeat(501) },
      { ...fund, extra: 'not-allowed' },
    ])
      expect(() => validateGovernanceContent('FUND', content)).toThrow();
    for (const content of [
      { ...provider, operation: 'SMS' },
      { ...provider, provider: 'x'.repeat(61) },
      { ...provider, account_ref: 'x'.repeat(121) },
      { ...provider, environment: 'OTHER' },
      { ...provider, country: 'ken' },
      { ...provider, currency: 'kes' },
      { ...provider, operation: 'TOKENIZE', currency: 'KES' },
      { ...provider, evidence_state: 'ASSUMED' },
    ])
      expect(() => validateGovernanceContent('PROVIDER', content)).toThrow();
    const policy = {
      content: { rules: [null, 1, [], {}, { ...fund, currency: 'USD' }, fund] },
    } as GovernanceVersion;
    expect(policyAllows(policy, fund)).toBe(true);
    expect(policyAllows({ ...policy, content: {} }, fund)).toBe(false);
    expect(policyAllows(policy, { ...fund, purpose_ref: 'another' })).toBe(
      false,
    );
  });

  it('FR-035 the draft request refuses content the school fields cannot hold', async () => {
    const refused = async (content: unknown) =>
      (
        await validate(
          plainToInstance(FinanceGovernanceDraftDto, {
            organization_id: '11111111-1111-4111-8111-111111111111',
            family: 'FUND',
            subject_ref: 'fund-1',
            content,
            intent_id: '22222222-2222-4222-8222-222222222222',
          }),
        )
      ).map((error) => error.property);
    for (const content of [
      { g36: [] },
      { currency: { nested: 'KES' } },
      { purpose_ref: ['a'] },
      { purpose_ref: 1 },
      { rules: 'all' },
      { rules: [{ g36: [] }] },
      { rules: [null] },
      { rules: Array(101).fill(fund) },
      { rules: [fund], extra: 'x' },
    ])
      expect([content, await refused(content)]).toEqual([content, ['content']]);
    for (const content of [
      {},
      fund,
      { ...provider, operation: 'TOKENIZE', currency: null },
      { rules: [fund] },
      { rules: [provider] },
    ])
      expect([content, await refused(content)]).toEqual([content, []]);
  });

  it('drafts immutable author-bound content and replays only identical intent', async () => {
    const f = fixture();
    const body = {
      family: 'FUND' as const,
      subject_ref: 'fund-1',
      content: fund,
      intent_id: 'intent-1',
    };
    const first = await f.service.draft(actor, body);
    expect(await f.service.draft(actor, body)).toEqual(first);
    await expect(
      f.service.draft(actor, {
        ...body,
        content: { ...fund, currency: 'USD' },
      }),
    ).rejects.toMatchObject(refusal);
    expect(f.drafts).toHaveLength(1);
    expect(f.drafts[0]).toMatchObject({
      created_by: actor.userId,
      content: fund,
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    });
    expect(audit).toHaveBeenCalledWith(f.db, {
      data: expect.objectContaining({
        status: 'success',
        user_id: actor.userId,
      }),
    });
    for (const subject_ref of ['', 'x'.repeat(501)])
      await expect(
        f.service.draft(actor, { ...body, subject_ref }),
      ).rejects.toMatchObject(refusal);
    await expect(
      f.draft('FUND_POLICY', { rules: [fund] }, 'other'),
    ).rejects.toMatchObject(refusal);
  });

  it('refuses missing school, missing exact grant, impersonation and self approval', async () => {
    const f = fixture();
    f.setSchool(false);
    await expect(
      lockGovernanceSchool(f.db as never, actor),
    ).rejects.toMatchObject(refusal);
    f.setSchool(true);
    f.setGranted(false);
    await expect(
      requireGovernanceGrant(f.db as never, actor, 'FUND', 'publish', now),
    ).rejects.toMatchObject(refusal);
    f.setGranted(true);
    await expect(
      requireGovernanceGrant(
        f.db as never,
        { ...actor, impersonated: true },
        'FUND',
        'publish',
        now,
      ),
    ).rejects.toMatchObject(refusal);
    await requireGovernanceGrant(f.db as never, actor, 'FUND', 'publish', now);
    const sql = f.query.mock.calls
      .map(([q]) => (Array.isArray(q) ? q.join('?') : (q as Prisma.Sql).text))
      .find((q) => q.includes('SELECT g.id'));
    expect(sql).toContain('g.role IS NULL');
    expect(sql).toContain("issuer.role = 'school_administrator'");
    expect(sql).toContain('g.granted_by <> g.principal_id');
    expect(sql).toContain('access_grant_revocations');
    const draft = await f.service.draft(
      actor,
      {
        family: 'FUND_POLICY',
        subject_ref: 'policy',
        content: { rules: [fund] },
        intent_id: 'draft-1',
      },
      now,
    );
    await expect(
      f.service.publish(actor, f.input(draft.id), now),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SEPARATION_OF_DUTIES' },
    });
    await expect(
      f.service.publish(actor, f.input('absent'), now),
    ).rejects.toMatchObject(refusal);
  });

  it('publishes both policies, exact fund/provider snapshots and pinned versions', async () => {
    const f = fixture();
    const fp = await f.draft('FUND_POLICY', { rules: [fund] });
    const input = f.input(fp.id);
    const policy = await f.service.publish(actor, input, now);
    expect(await f.service.publish(actor, input)).toEqual(policy);
    await expect(
      f.service.publish(actor, { ...input, reason: 'changed' }, now),
    ).rejects.toMatchObject(refusal);
    const fd = await f.draft('FUND', fund, 'fund-1');
    const fv = await f.service.publish(actor, f.input(fd.id), now);
    expect(fv.policy_version_id).toBe(policy.id);
    expect(fv.fund_id).toEqual(expect.any(String));
    expect(f.execute.mock.calls).toHaveLength(1);
    const pp = await f.draft('PROVIDER_POLICY', {
      rules: [provider, { ...provider, evidence_state: 'UNKNOWN' }],
    });
    await f.service.publish(actor, f.input(pp.id), now);
    const pd = await f.draft('PROVIDER', provider, 'provider-1');
    const pv = await f.service.publish(actor, f.input(pd.id), now);
    expect(pv.provider_decision_id).toEqual(expect.any(String));
    const ud = await f.draft(
      'PROVIDER',
      { ...provider, evidence_state: 'UNKNOWN' },
      'unknown-1',
    );
    expect(
      (await f.service.publish(actor, f.input(ud.id), now))
        .provider_decision_id,
    ).toBeNull();
    const td = await f.draft('PROVIDER_POLICY', {
      rules: [{ ...provider, operation: 'TOKENIZE', currency: null }],
    });
    const pp2 = await f.service.publish(
      actor,
      f.input(td.id, { expected_previous_id: pv.policy_version_id }),
      now,
    );
    const tokenizationDraft = await f.draft(
      'PROVIDER',
      { ...provider, operation: 'TOKENIZE', currency: null },
      'tokenize-1',
    );
    expect(
      (await f.service.publish(actor, f.input(tokenizationDraft.id), now))
        .policy_version_id,
    ).toBe(pp2.id);
    const retired = await f.service.publish(
      actor,
      f.input(fd.id, { event_kind: 'RETIRE', expected_previous_id: fv.id }),
      now,
    );
    expect(retired).toMatchObject({
      event_kind: 'RETIRE',
      policy_version_id: policy.id,
      fund_id: fv.fund_id,
      supersedes_id: fv.id,
    });
    expect(audit).toHaveBeenLastCalledWith(f.db, {
      data: expect.objectContaining({
        status: 'success',
        action: 'finance.governance.retire',
      }),
    });
    expect(f.versions.find((v) => v.id === fv.id)?.content).toEqual(fund);
  });

  it('refuses absent, expired, retired and mismatching policy; stale chains never fork', async () => {
    const f = fixture();
    const fd = await f.draft('FUND', fund, 'fund-1');
    await expect(
      f.service.publish(actor, f.input(fd.id), now),
    ).rejects.toMatchObject(refusal);
    const pd = await f.draft('FUND_POLICY', {
      rules: [{ ...fund, currency: 'USD' }],
    });
    const p = await f.service.publish(actor, f.input(pd.id), now);
    await expect(
      f.service.publish(actor, f.input(fd.id), now),
    ).rejects.toMatchObject(refusal);
    await expect(
      f.service.publish(actor, f.input(pd.id), now),
    ).rejects.toMatchObject(refusal);
    const valid = await f.draft('FUND_POLICY', { rules: [fund] });
    const latest = await f.service.publish(
      actor,
      f.input(valid.id, { expected_previous_id: p.id }),
      now,
    );
    await expect(
      f.service.publish(
        actor,
        f.input(fd.id, { effective_to: '2026-12-24T09:00:00Z' }),
        now,
      ),
    ).rejects.toMatchObject(refusal);
    await f.service.publish(
      actor,
      f.input(valid.id, {
        event_kind: 'RETIRE',
        expected_previous_id: latest.id,
      }),
      now,
    );
    await expect(
      f.service.publish(actor, f.input(fd.id), now),
    ).rejects.toMatchObject(refusal);
    await expect(
      f.service.publish(actor, f.input(fd.id, { event_kind: 'RETIRE' }), now),
    ).rejects.toMatchObject(refusal);
    const policyRow = f.versions[f.versions.length - 1];
    policyRow.effective_from = new Date(end.getTime() + 1);
    await expect(
      f.service.publish(
        actor,
        f.input(pd.id, { expected_previous_id: String(policyRow.id) }),
        now,
      ),
    ).resolves.toMatchObject({ supersedes_id: String(policyRow.id) });
  });

  it('validates effective windows, evidence and retirement links before writing', async () => {
    const f = fixture();
    const d = await f.draft('FUND_POLICY', { rules: [fund] });
    for (const over of [
      { effective_from: 'invalid' },
      { effective_to: 'invalid' },
      { effective_to: now.toISOString() },
      { effective_from: '2020-01-01' },
      { reason: '' },
      { provenance_ref: 'x'.repeat(501) },
      { event_kind: 'UNKNOWN' as never },
      { event_kind: 'RETIRE' as const },
    ])
      await expect(
        f.service.publish(actor, f.input(d.id, over), now),
      ).rejects.toMatchObject(refusal);
    const p = await f.service.publish(actor, f.input(d.id), now);
    const different = await f.draft('FUND_POLICY', { rules: [fund] });
    await expect(
      f.service.publish(
        actor,
        f.input(different.id, {
          event_kind: 'RETIRE',
          expected_previous_id: p.id,
        }),
        now,
      ),
    ).rejects.toMatchObject(refusal);
    const fd = await f.draft('FUND', fund, 'fund-1');
    await expect(
      f.service.publish(actor, f.input(fd.id, { event_kind: 'RETIRE' }), now),
    ).rejects.toMatchObject(refusal);
    expect(f.versions).toHaveLength(1);
  });

  it('checks empty, future, expired, UNKNOWN, retired and superseded current snapshots', async () => {
    const f = fixture();
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        'absent',
        now,
      ),
    ).toBe(false);
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    const v = await f.service.publish(actor, f.input(p.id), now);
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        v.id,
        now,
      ),
    ).toBe(true);
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        v.id,
        new Date('2020-01-01'),
      ),
    ).toBe(false);
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        v.id,
        end,
      ),
    ).toBe(false);
    f.versions[0].content = { evidence_state: 'UNKNOWN' };
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        v.id,
        now,
      ),
    ).toBe(false);
    f.versions[0].content = { rules: [fund] };
    await f.service.publish(
      actor,
      f.input(p.id, { event_kind: 'RETIRE', expected_previous_id: v.id }),
      now,
    );
    expect(
      await governedPublicationCurrent(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        v.id,
        now,
      ),
    ).toBe(false);
  });

  it('filters retired governed provider rows in both readers; preserves unmapped legacy reads', async () => {
    const f = fixture();
    const row = {
      id: 'decision-1',
      operation: 'PROMPT',
      organization_id: actor.organizationId,
      governance_version_id: 'absent',
    };
    f.db.provider_operation_decisions.findMany.mockResolvedValue([
      row,
      { ...row, id: 'legacy', governance_version_id: null },
    ]);
    expect(
      await loadExactDecisions(
        f.db as never,
        actor.tenantId,
        actor.organizationId,
        'MONEY',
        'PROMPT',
      ),
    ).toEqual([expect.objectContaining({ id: 'legacy' })]);
    expect(
      (
        await gatewayOperationAdmissionStatus(
          f.db as never,
          actor.tenantId,
          'stripe',
          now,
        )
      ).PROMPT.admitted,
    ).toBe(true);
    f.db.provider_operation_decisions.findMany.mockResolvedValue([row]);
    expect(
      (
        await gatewayOperationAdmissionStatus(
          f.db as never,
          actor.tenantId,
          'stripe',
          now,
        )
      ).PROMPT.admitted,
    ).toBe(false);
    const p = await f.draft('PROVIDER_POLICY', { rules: [provider] });
    await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('PROVIDER', provider, 'provider-1');
    const current = await f.service.publish(actor, f.input(d.id), now);
    f.db.provider_operation_decisions.findMany.mockResolvedValue([
      { ...row, governance_version_id: current.id },
    ]);
    jest.useFakeTimers().setSystemTime(now);
    try {
      expect(
        await loadExactDecisions(
          f.db as never,
          actor.tenantId,
          actor.organizationId,
          'MONEY',
          'PROMPT',
        ),
      ).toHaveLength(1);
      expect(
        (
          await gatewayOperationAdmissionStatus(
            f.db as never,
            actor.tenantId,
            'stripe',
            now,
          )
        ).PROMPT.admitted,
      ).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('refuses a retired governed fund before allocation and admits a current snapshot', async () => {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('FUND', fund, 'fund-1');
    const v = await f.service.publish(actor, f.input(d.id), now);
    const create = jest.fn(async ({ data }: { data: Row }) => ({
      ...data,
      id: 'allocation-1',
      created_at: now,
      corrects_id: null,
    }));
    const raw = {
      ...f.db,
      $queryRaw: jest.fn(
        async (
          first: Prisma.Sql | TemplateStringsArray,
          ...values: unknown[]
        ) => {
          if (Array.isArray(first) && first.join('').includes('FROM payments'))
            return [{ id: 'settlement-1' }];
          return f.query(first, ...values);
        },
      ),
      payments: {
        findFirst: jest.fn(async () => ({
          amount: new Prisma.Decimal('1.00'),
          currency: 'KES',
          status: 'paid',
        })),
      },
      alumni_contribution_families: {
        findFirst: jest.fn(async () => ({ id: 'family-1' })),
      },
      refunds: { findMany: jest.fn(async () => []) },
      payment_reversals: { findMany: jest.fn(async () => []) },
      restricted_funds: {
        findFirst: jest.fn(async () => ({
          governance_version_id: v.id,
          status: 'ACTIVE',
          currency: 'KES',
          purpose_ref: fund.purpose_ref,
          version: v.version,
        })),
      },
      alumni_fund_allocations: {
        findFirst: jest.fn(async () => null),
        aggregate: jest.fn(async () => ({ _sum: { amount_minor: 0n } })),
        create,
      },
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(raw),
    };
    const body = {
      intent_id: 'intent-1',
      settlement_id: 'settlement-1',
      contribution_family_id: 'family-1',
      fund_id: 'fund-1',
      fund_version: '1',
      purpose_ref: fund.purpose_ref,
      currency: 'KES',
      amount_minor: '100',
    };
    const deps = {
      prisma: raw,
      audit: { logAwait: jest.fn(async () => undefined) },
    };
    const allocActor = {
      ...actor,
      capabilities: new Set(['finance.fund.allocate']),
    };
    jest.useFakeTimers().setSystemTime(now);
    try {
      expect(
        await allocateToRestrictedFund(
          deps as never,
          allocActor as never,
          body,
        ),
      ).toMatchObject({ amount_minor: '100' });
      await f.service.publish(
        actor,
        f.input(d.id, { event_kind: 'RETIRE', expected_previous_id: v.id }),
        now,
      );
      await expect(
        allocateToRestrictedFund(deps as never, allocActor as never, body),
      ).rejects.toMatchObject({
        response: { code: 'FINANCE.GOVERNANCE.NOT_AVAILABLE' },
      });
      expect(create).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('binds digest to the full policy content rather than a caller label', () => {
    expect(requestDigest({ rules: [fund] })).not.toEqual(
      requestDigest({ rules: [{ ...fund, currency: 'USD' }] }),
    );
  });
});

/** A governed fund published under a current policy, plus the ledger reads. */
async function governedFund() {
  const f = fixture();
  const p = await f.draft('FUND_POLICY', { rules: [fund] });
  await f.service.publish(actor, f.input(p.id), now);
  const d = await f.draft('FUND', fund, 'fund-1');
  const v = await f.service.publish(actor, f.input(d.id), now);
  const statements: string[] = [];
  const original = {
    id: 'allocation-original',
    settlement_id: 'settlement-1',
    contribution_family_id: 'family-1',
    fund_id: 'fund-1',
    currency: 'KES',
    amount_minor: 100n,
    fund_version: 1,
    corrects_id: null,
  };
  const create = jest.fn(async ({ data }: { data: Row }) => ({
    corrects_id: null,
    ...data,
    id: 'allocation-new',
    created_at: now,
  }));
  const ledger = {
    ...f.db,
    $queryRaw: jest.fn(
      async (
        first: Prisma.Sql | TemplateStringsArray,
        ...values: unknown[]
      ) => {
        const text = Array.isArray(first)
          ? first.join('?')
          : (first as Prisma.Sql).text;
        statements.push(text);
        if (text.includes('FROM payments')) return [{ id: 'settlement-1' }];
        return f.query(first, ...values);
      },
    ),
    payments: {
      findFirst: jest.fn(async () => ({
        amount: new Prisma.Decimal('2.00'),
        currency: 'KES',
        status: 'paid',
      })),
    },
    alumni_contribution_families: {
      findFirst: jest.fn(async () => ({ id: 'family-1' })),
    },
    refunds: { findMany: jest.fn(async () => []) },
    payment_reversals: { findMany: jest.fn(async () => []) },
    restricted_funds: {
      findFirst: jest.fn(async () => ({
        governance_version_id: v.id,
        status: 'ACTIVE',
        currency: 'KES',
        purpose_ref: fund.purpose_ref,
        version: v.version,
      })),
    },
    alumni_fund_allocations: {
      findFirst: jest.fn(async ({ where }: { where: { id?: string } }) =>
        where.id ? original : null,
      ),
      aggregate: jest.fn(
        async ({ where }: { where: { corrects_id?: string } }) => ({
          _sum: { amount_minor: where.corrects_id ? 0n : 100n },
        }),
      ),
      create,
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(ledger),
  };
  const deps = {
    prisma: ledger,
    audit: { logAwait: jest.fn(async () => undefined) },
  };
  const bursar = {
    ...actor,
    capabilities: new Set(['finance.fund.allocate', 'finance.fund.correct']),
  };
  return {
    f,
    d,
    v,
    create,
    statements,
    allocate: (intent: string) =>
      allocateToRestrictedFund(deps as never, bursar as never, {
        intent_id: intent,
        settlement_id: 'settlement-1',
        contribution_family_id: 'family-1',
        fund_id: 'fund-1',
        fund_version: '1',
        purpose_ref: fund.purpose_ref,
        currency: 'KES',
        amount_minor: '50',
      }),
    correct: (delta: string) =>
      correctFundAllocation(
        deps as never,
        bursar as never,
        'allocation-original',
        { intent_id: `correct-${delta}`, delta_minor: delta, reason: 'r-1' },
      ),
    retire: () =>
      f.service.publish(
        actor,
        f.input(d.id, { event_kind: 'RETIRE', expected_previous_id: v.id }),
        now,
      ),
  };
}
const unavailable = {
  response: { code: 'FINANCE.GOVERNANCE.NOT_AVAILABLE' },
};

describe('FR-035 a retired governed fund takes no money', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(now));
  afterEach(() => jest.useRealTimers());

  it('refuses a raising correction after retirement and allows a lowering one', async () => {
    const w = await governedFund();
    await expect(w.correct('1')).resolves.toMatchObject({ amount_minor: '1' });
    await w.retire();
    await expect(w.correct('2')).rejects.toMatchObject(unavailable);
    await expect(w.correct('-2')).resolves.toMatchObject({
      amount_minor: '-2',
    });
    expect(w.create).toHaveBeenCalledTimes(2);
  });

  it('locks the school record before it asks whether the publication is current', async () => {
    const w = await governedFund();
    for (const act of [() => w.allocate('a-1'), () => w.correct('1')]) {
      w.statements.length = 0;
      await act();
      const lock = w.statements.findIndex(
        (sql) =>
          sql.includes('FROM public.organizations') &&
          sql.includes('tenant_id = ') &&
          sql.includes('FOR SHARE'),
      );
      const read = w.statements.findIndex((sql) =>
        sql.includes('finance_governance_versions'),
      );
      expect(lock).toBeGreaterThanOrEqual(0);
      expect(read).toBeGreaterThan(lock);
    }
  });
});

const conflict = {
  response: { code: 'FINANCE.GOVERNANCE.VERSION_CONFLICT' },
};

describe('FR-035 a fund is published once', () => {
  const later = new Date(now.getTime() + 3_600_000).toISOString();
  async function published() {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('FUND', fund, 'fund-1');
    const v = await f.service.publish(actor, f.input(d.id), now);
    return { f, d, v };
  }

  it('refuses to publish a live fund again, from the same draft or a new one', async () => {
    const { f, d, v } = await published();
    const redraft = await f.draft('FUND', fund, 'fund-1');
    for (const draftId of [d.id, redraft.id])
      await expect(
        f.service.publish(
          actor,
          f.input(draftId, { expected_previous_id: v.id }),
          now,
        ),
      ).rejects.toMatchObject(conflict);
    expect(f.execute).toHaveBeenCalledTimes(1);
  });

  it('refuses a second subject with the content of a live fund', async () => {
    const { f } = await published();
    const twin = await f.draft('FUND', fund, 'fund-2');
    await expect(
      f.service.publish(actor, f.input(twin.id), now),
    ).rejects.toMatchObject(conflict);
    expect(f.execute).toHaveBeenCalledTimes(1);
  });

  it('counts a fund as live until its retirement takes effect, then creates a new fund', async () => {
    const { f, d, v } = await published();
    const retired = await f.service.publish(
      actor,
      f.input(d.id, {
        event_kind: 'RETIRE',
        expected_previous_id: v.id,
        effective_from: later,
      }),
      now,
    );
    const twin = await f.draft('FUND', fund, 'fund-2');
    await expect(
      f.service.publish(actor, f.input(twin.id), now),
    ).rejects.toMatchObject(conflict);
    await expect(
      f.service.publish(
        actor,
        f.input(d.id, { expected_previous_id: retired.id }),
        now,
      ),
    ).rejects.toMatchObject(conflict);
    const again = await f.service.publish(
      actor,
      f.input(d.id, {
        expected_previous_id: retired.id,
        effective_from: later,
      }),
      now,
    );
    expect(again.fund_id).not.toBe(v.fund_id);
  });
});

describe('FR-035 a version dated ahead does not freeze the record', () => {
  const ahead = {
    effective_from: new Date(now.getTime() + 3_600_000).toISOString(),
  };
  const current = (f: ReturnType<typeof fixture>, id: string) =>
    governedPublicationCurrent(
      f.db as never,
      actor.tenantId,
      actor.organizationId,
      id,
      now,
    );

  it('replaces a version that has not taken effect yet', async () => {
    const f = fixture();
    const d = await f.draft('FUND_POLICY', { rules: [fund] });
    const pending = await f.service.publish(actor, f.input(d.id, ahead), now);
    const replacement = await f.service.publish(
      actor,
      f.input(d.id, { expected_previous_id: pending.id }),
      now,
    );
    expect(replacement).toMatchObject({
      supersedes_id: pending.id,
      version: 2,
    });
  });

  it('retires the fund now although a later retirement is already dated ahead', async () => {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('FUND', fund, 'fund-1');
    const v = await f.service.publish(actor, f.input(d.id), now);
    const mistyped = await f.service.publish(
      actor,
      f.input(d.id, {
        ...ahead,
        event_kind: 'RETIRE',
        expected_previous_id: v.id,
      }),
      now,
    );
    expect(await current(f, v.id)).toBe(true);
    const retired = await f.service.publish(
      actor,
      f.input(d.id, {
        event_kind: 'RETIRE',
        expected_previous_id: mistyped.id,
      }),
      now,
    );
    expect(retired).toMatchObject({
      fund_id: v.fund_id,
      policy_version_id: v.policy_version_id,
    });
    expect(await current(f, v.id)).toBe(false);
  });

  it('retires the version in force although another one is dated ahead', async () => {
    const f = fixture();
    const p = await f.draft('PROVIDER_POLICY', { rules: [provider] });
    await f.service.publish(actor, f.input(p.id), now);
    const first = await f.draft('PROVIDER', provider, 'provider-1');
    const v = await f.service.publish(actor, f.input(first.id), now);
    const second = await f.draft('PROVIDER', provider, 'provider-1');
    const pending = await f.service.publish(
      actor,
      f.input(second.id, { ...ahead, expected_previous_id: v.id }),
      now,
    );
    const other = await f.draft('PROVIDER', provider, 'provider-1');
    await expect(
      f.service.publish(
        actor,
        f.input(other.id, {
          event_kind: 'RETIRE',
          expected_previous_id: pending.id,
        }),
        now,
      ),
    ).rejects.toMatchObject(conflict);
    await f.service.publish(
      actor,
      f.input(first.id, {
        event_kind: 'RETIRE',
        expected_previous_id: pending.id,
      }),
      now,
    );
    expect(await current(f, v.id)).toBe(false);
  });
});

describe('FR-035 governed money is in a currency the ledger can hold', () => {
  const contents = (currency: string) =>
    [
      ['FUND', { ...fund, currency }],
      ['FUND_POLICY', { rules: [{ ...fund, currency }] }],
      ['PROVIDER', { ...provider, currency }],
    ] as const;

  it.each(['ZZZ', 'KWD', 'TND', 'BHD', 'LYD', 'JPY'])(
    'refuses %s in fund and provider content',
    (currency) => {
      for (const [family, content] of contents(currency))
        expect(() => validateGovernanceContent(family, content)).toThrow(
          expect.objectContaining({
            response: { code: 'FINANCE.GOVERNANCE.INVALID' },
          }),
        );
    },
  );

  it('keeps zero and two decimal ledger currencies', () => {
    for (const currency of ['KES', 'UGX', 'RWF'])
      for (const [family, content] of contents(currency))
        validateGovernanceContent(family, content);
  });
});

describe('FR-035 the grant and every scoped read state their predicates', () => {
  const show = (value: unknown) =>
    value instanceof Date ? value.toISOString() : String(value);
  const render = (first: unknown, rest: unknown[]) => {
    const sql = Array.isArray(first)
      ? Prisma.sql(first as TemplateStringsArray, ...rest)
      : (first as Prisma.Sql);
    return sql.text
      .replace(/\$(\d+)/g, (_m, n) => `<${show(sql.values[n - 1])}>`)
      .replace(/\s+/g, ' ');
  };
  const tenant = 'tenant_id = <tenant-1>::uuid';
  const school = 'organization_id = <school-1>::uuid';
  const own = `${tenant} AND ${school}`;

  it('grants by the exact operation, school, subject, window and issuer', async () => {
    const f = fixture();
    await requireGovernanceGrant(
      f.db as never,
      { ...actor, mfaVerified: false },
      'FUND',
      'publish',
      now,
    );
    const at = `<${now.toISOString()}>`;
    const [first, ...rest] = f.query.mock.calls[0];
    const sql = render(first, rest);
    for (const predicate of [
      'JOIN public.organizations o ON o.id = g.organization_id AND o.tenant_id = g.tenant_id',
      `WHERE g.${tenant} AND g.organization_id = <school-1>::uuid AND g.principal_id = <approver-1>::uuid`,
      "AND g.scope_kind = 'SCHOOL' AND g.role IS NULL",
      "AND g.status = 'ACTIVE' AND g.granted_by <> g.principal_id",
      'AND g.operations @> ARRAY[<finance.governance.fund.publish>]::text[]',
      'AND cardinality(g.purposes) = 0 AND cardinality(g.forbidden_purposes) = 0',
      "AND (g.mfa_condition = 'NONE' OR (g.mfa_condition = 'REQUIRED' AND <false>))",
      `AND g.effective_from <= ${at} AND (g.effective_to IS NULL OR g.effective_to > ${at})`,
      "AND o.type = 'school' AND o.is_active AND o.archived_at IS NULL",
      `FROM public.access_grant_revocations r WHERE r.${tenant} AND r.grant_id = g.id`,
      `WHERE issuer.${tenant} AND issuer.organization_id = <school-1>::uuid AND issuer.principal_id = g.granted_by`,
      "AND issuer.scope_kind = 'SCHOOL' AND issuer.role = 'school_administrator' AND issuer.status = 'ACTIVE'",
      `AND issuer.effective_from <= ${at} AND (issuer.effective_to IS NULL OR issuer.effective_to > ${at})`,
      `FROM public.access_grant_revocations ir WHERE ir.${tenant} AND ir.grant_id = issuer.id`,
    ])
      expect(sql).toContain(predicate);
  });

  it('looks for a live twin fund in this school and lists by the grant of that school', async () => {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('FUND', fund, 'fund-1');
    f.query.mockClear();
    await f.service.publish(actor, f.input(d.id), now);
    const at = `<${now.toISOString()}>`;
    const twin = f.query.mock.calls
      .map(([first, ...rest]) => render(first, rest))
      .find((sql) => sql.includes('SELECT p.id FROM'));
    for (const predicate of [
      `WHERE p.${tenant} AND p.${school}`,
      "AND p.family = 'FUND' AND p.subject_ref <> <fund-1>",
      "AND p.event_kind = 'PUBLISH'",
      `AND p.content = <${JSON.stringify(fund)}>::jsonb`,
      `AND p.effective_to > ${at}`,
      `AND n.version > p.version AND n.effective_from <= ${at})`,
    ])
      expect(twin).toContain(predicate);
    const visible = readableDraftSql(
      actor.tenantId,
      { userId: actor.userId, mfaVerified: true, impersonated: false },
      now,
    );
    expect(render(visible, [])).toContain(
      'AND g.organization_id = d.organization_id',
    );
    const borrowed = readableDraftSql(
      actor.tenantId,
      { userId: actor.userId, mfaVerified: true, impersonated: true },
      now,
    );
    expect(borrowed.sql).toBe('AND FALSE');
  });

  it('keeps tenant, school and creator in every draft and version read', async () => {
    const f = fixture();
    const d = await f.draft('FUND_POLICY', { rules: [fund] });
    const input = f.input(d.id);
    const v = await f.service.publish(actor, input, now);
    await governedPublicationCurrent(
      f.db as never,
      actor.tenantId,
      actor.organizationId,
      v.id,
      now,
    );
    const sent = f.query.mock.calls
      .map(([first, ...rest]) => render(first, rest))
      .join('\n');
    for (const predicate of [
      // the school lock
      `FROM public.organizations WHERE ${tenant} AND id = <school-1>::uuid AND type = 'school' AND is_active AND archived_at IS NULL FOR UPDATE`,
      // draft replay, draft read, publication replay
      `FROM public.finance_governance_drafts WHERE ${own} AND created_by = <drafter-1>::uuid AND intent_id = <intent-1>::uuid`,
      `FROM public.finance_governance_drafts WHERE ${own} AND id = <${d.id}>::uuid`,
      `FROM public.finance_governance_versions WHERE ${own} AND created_by = <approver-1>::uuid AND intent_id = <${input.intent_id}>::uuid`,
      // latest version and version in force
      `WHERE ${own} AND family = <FUND_POLICY> AND subject_ref = <policy> ORDER BY version DESC LIMIT 1`,
      `WHERE ${own} AND family = <FUND_POLICY> AND subject_ref = <policy> AND effective_from <= <${now.toISOString()}> ORDER BY version DESC LIMIT 1`,
      // the version asked about
      `FROM public.finance_governance_versions WHERE ${own} AND id = <${v.id}>::uuid`,
    ])
      expect(sent).toContain(predicate);
  });
});

describe('FR-035 each governance guard refuses on its own', () => {
  const invalid = { response: { code: 'FINANCE.GOVERNANCE.INVALID' } };
  const published = async () => {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    const policy = await f.service.publish(actor, f.input(p.id), now);
    const d = await f.draft('FUND', fund, 'fund-1');
    const v = await f.service.publish(actor, f.input(d.id), now);
    return { f, p, policy, d, v };
  };
  const current = (f: ReturnType<typeof fixture>, id: string, at: Date = now) =>
    governedPublicationCurrent(
      f.db as never,
      actor.tenantId,
      actor.organizationId,
      id,
      at,
    );

  it('stores no draft with unknown fields, a blank subject or an unknown family', async () => {
    const f = fixture();
    await expect(
      f.draft('FUND_POLICY', { rules: [fund], extra: 'x' }),
    ).rejects.toMatchObject(invalid);
    await expect(f.draft('FUND', fund, '   ')).rejects.toMatchObject(invalid);
    expect(() => validateGovernanceContent('OTHER' as never, provider)).toThrow(
      expect.objectContaining(invalid),
    );
    expect(f.drafts).toHaveLength(0);
  });

  it('lets a policy permit only content with exactly its keys', () => {
    const policy = {
      content: { rules: [{ ...fund, extra: 'x' }] },
    } as GovernanceVersion;
    expect(policyAllows(policy, fund)).toBe(false);
  });

  it('retires only a published version that carries its policy', async () => {
    const { f, d, v } = await published();
    const retire = (expected: string) =>
      f.service.publish(
        actor,
        f.input(d.id, {
          event_kind: 'RETIRE',
          expected_previous_id: expected,
        }),
        now,
      );
    const stored = f.versions.find((row) => row.id === v.id) as Row;
    const policyId = stored.policy_version_id;
    stored.policy_version_id = null;
    await expect(retire(v.id)).rejects.toMatchObject(conflict);
    stored.policy_version_id = policyId;
    const retired = await retire(v.id);
    await expect(retire(retired.id)).rejects.toMatchObject(conflict);
  });

  it('never treats a retirement as current', async () => {
    const { f, d, v } = await published();
    const retired = await f.service.publish(
      actor,
      f.input(d.id, { event_kind: 'RETIRE', expected_previous_id: v.id }),
      now,
    );
    expect(await current(f, retired.id)).toBe(false);
  });

  it('refuses money for a superseded fund while a newer one is live', async () => {
    const { f, d, v } = await published();
    const retired = await f.service.publish(
      actor,
      f.input(d.id, { event_kind: 'RETIRE', expected_previous_id: v.id }),
      now,
    );
    const again = await f.service.publish(
      actor,
      f.input(d.id, { expected_previous_id: retired.id }),
      now,
    );
    expect(await current(f, again.id)).toBe(true);
    expect(await current(f, v.id)).toBe(false);
  });

  it('uses the policy in force at the effective time, not a later one', async () => {
    const f = fixture();
    const p = await f.draft('FUND_POLICY', { rules: [fund] });
    const policy = await f.service.publish(actor, f.input(p.id), now);
    const narrower = await f.draft('FUND_POLICY', {
      rules: [{ ...fund, purpose_ref: 'school-purpose-2' }],
    });
    await f.service.publish(
      actor,
      f.input(narrower.id, {
        expected_previous_id: policy.id,
        effective_from: new Date(now.getTime() + 3_600_000).toISOString(),
      }),
      now,
    );
    const d = await f.draft('FUND', fund, 'fund-1');
    await expect(
      f.service.publish(actor, f.input(d.id), now),
    ).resolves.toMatchObject({ policy_version_id: policy.id });
  });

  it('lists with a tenant, a school scope, a tenant cursor and at most 100', async () => {
    const statements: Prisma.Sql[] = [];
    const db = {
      $queryRaw: jest.fn(async (sql: Prisma.Sql) => {
        statements.push(sql);
        return [];
      }),
    };
    const reader = {
      userId: actor.userId,
      mfaVerified: true,
      impersonated: false,
    };
    const list = (query: { limit?: number; after?: string }) => {
      statements.length = 0;
      return listGovernanceDrafts(
        db as never,
        actor.tenantId,
        { tenantWide: false, organizationIds: [actor.organizationId] },
        query,
        reader,
        now,
      );
    };
    const after = Buffer.from(
      JSON.stringify({ version: 2, id: 'cursor-1' }),
    ).toString('base64url');
    // INV-VERIFY-202: a catalogued list read states its paging mode.
    await expect(list({ limit: 500, after })).resolves.toMatchObject({
      pagination: 'LIVE_KEYSET',
    });
    const rows = statements[1].text
      .replace(
        /\$(\d+)/g,
        (_m, n) => `<${String(statements[1].values[n - 1])}>`,
      )
      .replace(/\s+/g, ' ');
    expect(rows).toContain(
      'WHERE d.tenant_id = <tenant-1>::uuid AND d.organization_id IN (<school-1>::uuid)',
    );
    expect(rows).toContain(
      'WHERE c.tenant_id = <tenant-1>::uuid AND c.id = <cursor-1>::uuid',
    );
    expect(rows).toContain('LIMIT <101>');
    await expect(
      listGovernanceDrafts(db as never, 't', undefined, {}, reader),
    ).rejects.toMatchObject({ status: 403 });
  });
});
