import { payrollDigest } from './payroll-digest';
import { writeLedgerAndVersions } from './payroll-ledger-persist.helper';
import { writeRunState } from './payroll-run-persist.helper';
import type { StoredPayrollRun } from './payroll-run-context';
import type { PayrollRuleSet } from './payroll-policy';

const vault = { seal: (value: string) => `sealed:${value}` };
const STAFF1 = 'e1111111-1111-4111-8111-111111111111';

function ruleSet(overrides: Partial<PayrollRuleSet> = {}): PayrollRuleSet {
  return {
    id: 'rs-1',
    organizationId: 'org-1',
    countryCode: 'ZA',
    currency: 'ZAR',
    status: 'APPROVED',
    effectiveFrom: '2026-01-01',
    effectiveTo: null,
    provenanceRef: null,
    rounding: null,
    coveredKinds: ['EARNING'],
    rules: [],
    ...overrides,
  };
}

function run(overrides: Partial<StoredPayrollRun> = {}): StoredPayrollRun {
  const rs = overrides.ruleSet ?? ruleSet();
  return {
    id: 'run-1',
    tenantId: 'tenant-a',
    organizationId: 'org-1',
    countryCode: 'ZA',
    currency: 'ZAR',
    preparerId: 'prep-1',
    snapshot: {
      runId: 'run-1',
      version: 1,
      parentRunId: null,
      periodStart: '2026-01-01',
      periodEnd: '2026-01-31',
      members: [],
      cohortDigest: 'cohort-1',
    },
    members: [
      {
        employeeId: STAFF1,
        employmentVersionId: 'ev-1',
        compensationVersionId: 'cv-1',
        inputsDigest: 'in-1',
        userId: null,
        base: { amount: '100.00', currency: 'ZAR' },
        adjustments: [{ id: 'adj-1', amount: '1.50', currency: 'ZAR' }],
      },
    ],
    ruleSet: rs,
    status: 'DRAFT',
    calculation: null,
    approvals: [],
    ledgers: [],
    exports: [],
    ...overrides,
  } as StoredPayrollRun;
}

function models() {
  const calls: Array<{ model: string; op: string; data: unknown }> = [];
  const api: Record<string, Record<string, jest.Mock>> = {};
  for (const name of [
    'payroll_runs',
    'payroll_rule_sets',
    'payroll_run_grants',
    'staff',
    'payroll_cohort_members',
    'payroll_cohort_inputs',
    'payroll_calculations',
    'payroll_lines',
    'payroll_approvals',
    'payroll_approval_invalidations',
    'payroll_exports',
    'payroll_instructions',
    'payroll_instruction_facts',
    'payroll_settlements',
    'payroll_returns',
    'payroll_reconciliations',
    'payroll_correction_approvals',
    'payroll_corrections',
  ]) {
    api[name] = {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        calls.push({ model: name, op: 'create', data });
        return { id: (data.id as string) ?? `${name}-row` };
      }),
      createMany: jest.fn(async ({ data }: { data: unknown }) => {
        calls.push({ model: name, op: 'many', data });
        return { count: Array.isArray(data) ? data.length : 0 };
      }),
      findFirst: jest.fn(async () =>
        name === 'staff' ? { id: STAFF1 } : null,
      ),
      updateMany: jest.fn(async () => ({ count: 1 })),
    };
  }
  return { db: api as never, calls, api };
}

describe('writeRunState uncovered branches', () => {
  it('refuses a revision on the first insert', async () => {
    const { db } = models();
    await expect(
      writeRunState(
        db,
        run({ revision: 0 }),
        null,
        null,
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.RUN.CONCURRENT_UPDATE' });
  });

  it('refuses a member whose spelling is not the stored one before any write', async () => {
    const { db, calls } = models();
    const [member] = run().members;
    await expect(
      writeRunState(
        db,
        run({
          members: [{ ...member, employeeId: STAFF1.toUpperCase() }],
        }),
        null,
        null,
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    expect(calls).toEqual([]);
  });

  it('creates a run on the stored rule set, raw inputs and a frozen audit', async () => {
    const { db, calls, api } = models();
    const next = run({
      ruleSet: ruleSet({
        organizationId: null,
        effectiveTo: '2026-12-31',
        provenanceRef: 'prov-1',
        rounding: { mode: 'HALF_EVEN', minorUnits: 2 },
      }),
      initiationIntentId: 'idem-test-1',
      separationRequired: false,
      members: [
        {
          employeeId: STAFF1,
          employmentVersionId: 'ev-1',
          compensationVersionId: 'cv-1',
          inputsDigest: 'in-1',
          userId: 'user-1',
          base: { amount: '10.00' },
          adjustments: [{ id: 'adj-1', amount: 'nope' }],
        } as StoredPayrollRun['members'][number],
      ],
    });
    api.payroll_rule_sets.findFirst.mockResolvedValueOnce({
      id: 'existing-rs',
      content_digest: payrollDigest(next.ruleSet),
    });
    const saved = await writeRunState(
      db,
      next,
      null,
      null,
      'actor-1',
      vault as never,
    );
    expect(saved.revision).toBe(0);
    expect(saved.audit[0]).toMatchObject({ action: 'payroll.run.frozen' });
    // D29-STORED-FIGURES: a run never writes a rule set.
    expect(api.payroll_rule_sets.create).not.toHaveBeenCalled();
    expect(api.payroll_runs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ rule_set_id: 'existing-rs' }),
      }),
    );
    // D29-APPROVER: a run stores no per-run authority.
    expect(api.payroll_run_grants.createMany).not.toHaveBeenCalled();
    const inputs = calls.find((c) => c.model === 'payroll_cohort_inputs');
    const rows = inputs?.data as Array<Record<string, unknown>>;
    expect(rows[0].amount_raw).toBe('10.00');
    expect(rows[0].currency_raw).toBeUndefined();
    expect(rows[1].input_ref).toBe('adj-1');
    expect(api.payroll_runs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organization_id: 'org-1',
          separation_required: false,
          initiation_intent_id: 'idem-test-1',
        }),
      }),
    );
  });

  it('reuses a rule set when the digest matches and refuses a changed document', async () => {
    const { db, api } = models();
    const rs = ruleSet();
    api.payroll_rule_sets.findFirst.mockResolvedValueOnce({
      id: 'existing-rs',
      content_digest: payrollDigest(rs),
    });
    const saved = await writeRunState(
      db,
      run(),
      null,
      null,
      'actor-1',
      vault as never,
    );
    expect(saved.revision).toBe(0);
    expect(api.payroll_rule_sets.create).not.toHaveBeenCalled();
    expect(api.payroll_runs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ rule_set_id: 'existing-rs' }),
      }),
    );

    api.payroll_rule_sets.findFirst.mockResolvedValueOnce({
      id: 'existing-rs',
      content_digest: 'other',
    });
    await expect(
      writeRunState(db, run(), null, null, 'actor-1', vault as never),
    ).rejects.toMatchObject({ code: 'PAYROLL.RULE_SET.VERSION_CONFLICT' });

    // Nothing stored for the school or the tenant: the run is not written.
    await expect(
      writeRunState(db, run(), null, null, 'actor-1', vault as never),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
  });

  it('compare-and-sets status and refuses a stale or lost revision', async () => {
    const { db, api } = models();
    const prev = run({ revision: 2, status: 'DRAFT' });
    const prevRows = {
      run: { revision: 2, rule_set_id: 'rs-row' },
      calculation: null,
    } as never;
    const next = run({ revision: 2, status: 'CALCULATED' });
    const saved = await writeRunState(
      db,
      next,
      prevRows,
      prev,
      'actor-1',
      vault as never,
    );
    expect(saved.revision).toBe(3);
    expect(saved.audit.map((a) => a.action)).toContain(
      'payroll.run.status_changed',
    );
    expect(api.payroll_runs.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          id: 'run-1',
          revision: 2,
        }),
      }),
    );

    const same = run({ revision: 2, status: 'DRAFT' });
    const quiet = await writeRunState(
      db,
      same,
      prevRows,
      prev,
      'actor-1',
      vault as never,
    );
    expect(
      quiet.audit.find((a) => a.action === 'payroll.run.status_changed'),
    ).toBeUndefined();

    await expect(
      writeRunState(
        db,
        run({ revision: 1 }),
        prevRows,
        prev,
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.RUN.CONCURRENT_UPDATE' });

    api.payroll_runs.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      writeRunState(db, next, prevRows, prev, 'actor-1', vault as never),
    ).rejects.toMatchObject({ code: 'PAYROLL.RUN.CONCURRENT_UPDATE' });
  });

  it('refuses a dropped calculation, a missing rule set, and a non-numeric line', async () => {
    const { db } = models();
    const prev = run({
      revision: 1,
      calculation: {
        cohortDigest: 'c',
        cohortVersion: 1,
        ruleSetId: 'rs-1',
        provenanceRef: 'p',
        currency: 'ZAR',
        policy: {
          minorUnits: 2,
          roundingMode: 'HALF_UP',
          effectiveFrom: '2026-01-01',
          effectiveTo: null,
        },
        lines: [],
        contentDigest: 'dig-1',
      },
    });
    const prevRows = {
      run: { revision: 1, rule_set_id: 'rs-row' },
      calculation: { id: 'calc-1' },
      calculationCount: 1,
    } as never;
    await expect(
      writeRunState(
        db,
        run({ revision: 1, calculation: null }),
        prevRows,
        prev,
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });

    const calc = {
      ...prev.calculation!,
      contentDigest: 'dig-2',
      policy: { ...prev.calculation!.policy, effectiveTo: '2026-02-01' },
      lines: [
        {
          employeeId: 'emp-1',
          kind: 'EARNING',
          amount: 'bad',
          currency: 'ZAR',
          ruleId: 'r',
          sourceRef: 's',
        },
      ],
    };
    await expect(
      writeRunState(
        db,
        run({ revision: 1, calculation: calc }),
        {
          run: { revision: 1 },
          calculation: null,
          calculationCount: 0,
        } as never,
        run({ revision: 1, calculation: null }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });

    const ok = await writeRunState(
      db,
      run({ revision: 1, calculation: prev.calculation }),
      prevRows,
      prev,
      'actor-1',
      vault as never,
    );
    expect(
      ok.audit.find((a) => a.action === 'payroll.calculation.recorded'),
    ).toBeUndefined();
  });

  it('records a new calculation and guards approval and export append-only rules', async () => {
    const { db, api } = models();
    const calc = {
      cohortDigest: 'c',
      cohortVersion: 1,
      ruleSetId: 'rs-1',
      provenanceRef: 'prov',
      currency: 'ZAR',
      policy: {
        minorUnits: 2,
        roundingMode: 'HALF_EVEN' as const,
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      lines: [
        {
          employeeId: 'emp-1',
          kind: 'EARNING' as const,
          amount: '100.00',
          currency: 'ZAR',
          ruleId: 'rule-1',
          sourceRef: 'base',
        },
      ],
      contentDigest: 'dig-new',
    };
    const approval = {
      runId: 'run-1',
      runVersion: 1,
      approverId: 'appr-1',
      cohortDigest: 'c',
      calculationDigest: 'dig-new',
      approvedAt: '2026-02-01T00:00:00.000Z',
      status: 'APPROVED' as const,
      invalidatedReason: null,
    };
    const exported = {
      exportId: 'exp-1',
      runId: 'run-1',
      runVersion: 1,
      purpose: 'BANK',
      currency: 'ZAR',
      employeeCount: 1,
      contentDigest: 'exp-dig',
      bytes: 'file-bytes',
      intentId: 'idem-test-1',
      createdBy: 'maker-1',
    };
    const prevRows = {
      run: { revision: 1, rule_set_id: 'rs-row', separation_required: true },
      calculation: null,
      calculationCount: 0,
      approvals: [],
    } as never;
    const saved = await writeRunState(
      db,
      run({
        revision: 1,
        status: 'DRAFT',
        calculation: calc,
        approvals: [approval],
        exports: [exported],
      }),
      prevRows,
      run({ revision: 1 }),
      'actor-1',
      vault as never,
    );
    expect(saved.audit.map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'payroll.calculation.recorded',
        'payroll.approval.recorded',
        'payroll.export.generated',
      ]),
    );
    expect(api.payroll_exports.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          created_by: 'maker-1',
          sealed_content: 'sealed:file-bytes',
        }),
      }),
    );

    const rows = {
      ...prevRows,
      calculation: { id: 'calc-row' },
      approvals: [{ id: 'appr-row' }],
    };
    const invalidated = {
      ...approval,
      status: 'INVALIDATED' as const,
      invalidatedReason: null,
    };
    const again = await writeRunState(
      db,
      run({
        revision: 1,
        calculation: calc,
        approvals: [invalidated],
        exports: [exported],
      }),
      rows,
      run({
        revision: 1,
        calculation: calc,
        approvals: [approval],
        exports: [exported],
      }),
      'actor-1',
      vault as never,
    );
    expect(again.audit.map((a) => a.action)).toContain(
      'payroll.approval.invalidated',
    );
    expect(api.payroll_approval_invalidations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          reason: 'SOURCE_CHANGED',
          approval_id: 'appr-row',
        }),
      }),
    );

    const unchanged = await writeRunState(
      db,
      run({
        revision: 1,
        calculation: calc,
        approvals: [approval],
        exports: [exported],
      }),
      rows,
      run({
        revision: 1,
        calculation: calc,
        approvals: [approval],
        exports: [exported],
      }),
      'actor-1',
      vault as never,
    );
    expect(
      unchanged.audit.find((a) => a.action === 'payroll.approval.recorded'),
    ).toBeUndefined();
  });

  it('refuses approval and export integrity failures', async () => {
    const { db } = models();
    const baseRows = {
      run: { revision: 1, rule_set_id: 'rs-row' },
      calculation: null,
      approvals: [{}],
    } as never;
    const approval = {
      runId: 'run-1',
      runVersion: 1,
      approverId: 'appr-1',
      cohortDigest: 'c',
      calculationDigest: 'd',
      approvedAt: '2026-02-01T00:00:00.000Z',
      status: 'APPROVED' as const,
      invalidatedReason: null,
    };
    const other = { ...approval, approverId: 'appr-2' };
    const cases: Array<[StoredPayrollRun, StoredPayrollRun]> = [
      [
        run({ revision: 1, approvals: [] }),
        run({ revision: 1, approvals: [approval] }),
      ],
      [
        run({ revision: 1, approvals: [other] }),
        run({ revision: 1, approvals: [approval] }),
      ],
      [
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        run({ revision: 1, approvals: [approval] }),
      ],
      [
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        run({ revision: 1, approvals: [approval] }),
      ],
      [
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        run({ revision: 1, approvals: [approval] }),
      ],
    ];
    await expect(
      writeRunState(
        db,
        cases[0][0],
        baseRows,
        cases[0][1],
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeRunState(
        db,
        cases[1][0],
        baseRows,
        cases[1][1],
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeRunState(
        db,
        run({ revision: 1, approvals: [{ ...approval, status: 'APPROVED' }] }),
        { ...baseRows, approvals: [{ id: 'appr-row' }] },
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeRunState(
        db,
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        baseRows,
        run({ revision: 1, approvals: [approval] }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeRunState(
        db,
        run({
          revision: 1,
          approvals: [{ ...approval, status: 'INVALIDATED' }],
        }),
        { run: { revision: 1, rule_set_id: 'rs-row' }, approvals: [] } as never,
        run({ revision: 1, approvals: [approval] }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });

    const exported = {
      exportId: 'exp-1',
      runId: 'run-1',
      runVersion: 1,
      purpose: 'BANK',
      currency: 'ZAR',
      employeeCount: 1,
      contentDigest: 'd',
      bytes: 'b',
    };
    await expect(
      writeRunState(
        db,
        run({ revision: 1, exports: [] }),
        baseRows,
        run({ revision: 1, exports: [exported] }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeRunState(
        db,
        run({ revision: 1, exports: [{ ...exported, exportId: 'exp-2' }] }),
        baseRows,
        run({ revision: 1, exports: [exported] }),
        'actor-1',
        vault as never,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
  });
});

describe('writeLedgerAndVersions uncovered branches', () => {
  const instruction = {
    id: 'ins-1',
    effectId: 'effect-1',
    employeeId: 'emp-1',
    amount: '10.00',
    currency: 'ZAR',
  };
  const fact = {
    id: 'fact-1',
    kind: 'ACCEPTANCE' as const,
    instructionId: 'ins-1',
    employeeId: 'emp-1',
    amount: '10.00',
    currency: 'ZAR',
    evidence: null,
  };

  it('appends instructions, facts, settlements, returns and reconciliations', async () => {
    const { db, api } = models();
    const ledger = {
      instruction,
      facts: [
        fact,
        {
          ...fact,
          id: 'fact-2',
          kind: 'SETTLEMENT' as const,
          evidence: {
            authenticated: true,
            environment: 'SANDBOX' as const,
            evidenceRef: 'ev-1',
          },
        },
        { ...fact, id: 'fact-3', kind: 'RETURN' as const, evidence: null },
      ],
    };
    const next = run({
      initiationIntentId: 'idem-test-1',
      ledgers: [ledger],
      reconciliations: [
        {
          reconciliationId: 'rec-1',
          instructionId: 'ins-1',
          outcome: 'SETTLED',
          providerEvidenceId: 'pev-1',
          recordedBy: 'actor-1',
        },
      ],
    });
    const audit: { action: string }[] = [];
    await writeLedgerAndVersions(db, next, null, 'calc-1', audit);
    expect(audit.map((a) => a.action)).toEqual(
      expect.arrayContaining([
        'payroll.instruction.initiated',
        'payroll.payment_fact.recorded',
        'payroll.reconciliation.recorded',
      ]),
    );
    expect(api.payroll_instructions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-a',
          organization_id: 'org-1',
          intent_id: 'idem-test-1:emp-1',
        }),
      }),
    );
    expect(api.payroll_settlements.create).toHaveBeenCalled();
    expect(api.payroll_returns.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ evidence_ref: '' }),
      }),
    );

    const replayAudit: { action: string }[] = [];
    await writeLedgerAndVersions(db, next, next, 'calc-1', replayAudit);
    expect(
      replayAudit.find((a) => a.action === 'payroll.instruction.initiated'),
    ).toBeUndefined();
  });

  it('refuses ledger, fact and instruction integrity failures', async () => {
    const { db } = models();
    const ledger = { instruction, facts: [fact] };
    const next = run({ initiationIntentId: 'idem-test-1', ledgers: [ledger] });
    const audit: never[] = [];
    await expect(
      writeLedgerAndVersions(db, run({ ledgers: [] }), next, null, audit),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({
          initiationIntentId: 'idem-test-1',
          ledgers: [
            {
              instruction: { ...instruction, effectId: 'other' },
              facts: [fact],
            },
          ],
        }),
        next,
        null,
        audit,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({
          initiationIntentId: 'idem-test-1',
          ledgers: [{ instruction, facts: [] }],
        }),
        next,
        null,
        audit,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({
          initiationIntentId: 'idem-test-1',
          ledgers: [{ instruction, facts: [{ ...fact, id: 'other' }] }],
        }),
        next,
        null,
        audit,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({
          ledgers: [
            { instruction: { ...instruction, amount: 'nope' }, facts: [] },
          ],
        }),
        null,
        null,
        audit,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
  });

  it('appends and approves correction versions, and refuses bad transitions', async () => {
    const { db, api } = models();
    const pending = {
      runId: 'run-b',
      version: 2,
      parentRunId: 'run-1',
      approvedNet: '10.00',
      currency: 'ZAR',
      correctionId: 'cor-1',
      requestDigest: 'req-1',
      status: 'PENDING' as const,
      preparerId: 'prep-1',
    };
    const audit: { action: string; details: Record<string, unknown> }[] = [];
    await writeLedgerAndVersions(
      db,
      run({
        versions: [pending],
        correctionKinds: { 'cor-1': 'OFF_CYCLE' },
        ledgers: [],
      }),
      null,
      'calc-1',
      audit,
    );
    expect(audit[0]).toMatchObject({ action: 'payroll.correction.appended' });
    expect(api.payroll_corrections.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          kind: 'OFF_CYCLE',
          parent_calculation_id: 'calc-1',
          request_digest: 'req-1',
          initial_status: 'PENDING',
        }),
      }),
    );

    const approved = {
      ...pending,
      status: 'APPROVED' as const,
      approverId: 'appr-1',
    };
    const audit2: { action: string }[] = [];
    await writeLedgerAndVersions(
      db,
      run({ versions: [approved] }),
      run({ versions: [pending] }),
      null,
      audit2,
    );
    expect(audit2.map((a) => a.action)).toContain(
      'payroll.correction.approved',
    );

    const same: { action: string }[] = [];
    await writeLedgerAndVersions(
      db,
      run({ versions: [pending] }),
      run({ versions: [pending] }),
      null,
      same,
    );
    expect(same).toEqual([]);

    const audit3: never[] = [];
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [] }),
        run({ versions: [pending] }),
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [{ ...pending, correctionId: 'cor-2' }] }),
        run({ versions: [pending] }),
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [pending] }),
        run({ versions: [{ ...pending, status: 'APPROVED' }] }),
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [{ ...pending, status: 'APPROVED' }] }),
        run({ versions: [{ ...pending, status: 'APPROVED' }] }),
        null,
        audit3,
      ),
    ).resolves.toBeUndefined();
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [{ ...approved, approverId: undefined }] }),
        run({ versions: [pending] }),
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [{ ...pending, correctionId: null }] }),
        null,
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.INTENT.CONFLICT' });
    await expect(
      writeLedgerAndVersions(
        db,
        run({ versions: [{ ...pending, approvedNet: 'nope' }] }),
        null,
        null,
        audit3,
      ),
    ).rejects.toMatchObject({ code: 'PAYROLL.STORE.INTEGRITY_FAILED' });
  });
});
