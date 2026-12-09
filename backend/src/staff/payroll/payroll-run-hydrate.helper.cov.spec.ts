import { freezeCohort } from './payroll-cohort';
import { payrollDigest, sha256Text } from './payroll-digest';
import {
  dateOnly,
  exactNumeric,
  hydrateRun,
  isoDate,
} from './payroll-run-hydrate.helper';

const vault = {
  open: (sealed: string) => sealed.replace('sealed:', ''),
} as never;

const RULESET_DOC = { id: 'rs-1', note: 'fixture' };
const PERIOD_START = new Date('2026-10-01T00:00:00.000Z');
const PERIOD_END = new Date('2026-10-31T00:00:00.000Z');

function cohortDigest() {
  const frozen = freezeCohort({
    runId: 'run-1',
    version: 1,
    parentRunId: null,
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    members: [
      {
        employeeId: 'emp-1',
        employmentVersionId: 'ev-1',
        compensationVersionId: 'cv-1',
        payeeAccountId: 'pa-1',
        inputsDigest: 'digest-a',
        userId: null,
        base: { amount: '100.00', currency: 'KES' },
        adjustments: [{ id: 'adj-1', amount: '5.00', currency: undefined }],
      } as never,
    ],
  });
  if (!frozen.ok) throw new Error('fixture');
  return frozen.snapshot.cohortDigest;
}

function baseRows(): any {
  return {
    run: {
      id: 'run-1',
      version: 1,
      parent_run_id: null,
      period_start: PERIOD_START,
      period_end: PERIOD_END,
      cohort_digest: cohortDigest(),
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      country_code: 'KE',
      currency: 'KES',
      preparer_id: 'prep-1',
      status: 'DRAFT',
      initiation_intent_id: undefined,
      separation_required: true,
      revision: 3,
    },
    ruleSet: {
      document: RULESET_DOC,
      content_digest: payrollDigest(RULESET_DOC),
    },
    members: [
      {
        employee_id: 'emp-1',
        employment_version_id: 'ev-1',
        compensation_version_id: 'cv-1',
        payee_account_id: 'pa-1',
        inputs_digest: 'digest-a',
        user_id: null,
      },
    ],
    payees: [
      {
        id: 'pa-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        employee_id: 'emp-1',
        encrypted_account: 'sealed:acct-plain',
      },
    ],
    inputs: [
      {
        employee_id: 'emp-1',
        input_kind: 'BASE',
        amount_raw: '100.00',
        currency_raw: 'KES',
      },
      {
        employee_id: 'emp-1',
        input_kind: 'ADJUSTMENT',
        input_ref: 'adj-1',
        amount_raw: '5.00',
        currency_raw: null,
      },
      {
        employee_id: 'emp-2',
        input_kind: 'BASE',
        amount_raw: '1',
        currency_raw: 'KES',
      },
    ],
    grants: [
      { principal_id: 'p1', capability: 'payroll.approve' },
      { principal_id: 'p1', capability: 'payroll.prepare' },
    ],
    calculation: null,
    lines: [],
    approvals: [],
    invalidations: [],
    instructions: [],
    facts: [],
    exportsRows: [],
    corrections: [],
    correctionApprovals: [],
    reconciliations: [],
  };
}

describe('hydrateRun', () => {
  it('rebuilds a minimal verified run from rows', () => {
    const run = hydrateRun(baseRows(), vault);

    expect(run).toMatchObject({
      id: 'run-1',
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      countryCode: 'KE',
      currency: 'KES',
      preparerId: 'prep-1',
      status: 'DRAFT',
      calculation: null,
      initiationIntentId: null,
      separationRequired: true,
      revision: 3,
      approvals: [],
      exports: [],
      versions: [],
    });
    expect(run.members[0].payeeAccountId).toBe('pa-1');
    expect(run.members[0].userId).toBeNull();
    expect(run.members[0].base).toEqual({ amount: '100.00', currency: 'KES' });
    expect(run.members[0].adjustments).toEqual([
      { id: 'adj-1', amount: '5.00', currency: undefined },
    ]);
    expect(run.grants).toEqual({ p1: ['payroll.approve', 'payroll.prepare'] });
    expect(run.ruleSet).toEqual(RULESET_DOC);
  });

  it('refuses a missing rule set, a tampered rule set or a tampered cohort', () => {
    const missing = baseRows();
    missing.ruleSet = null;
    expect(() => hydrateRun(missing, vault)).toThrow();

    const tamperedRules = baseRows();
    tamperedRules.ruleSet.content_digest = 'tampered';
    expect(() => hydrateRun(tamperedRules, vault)).toThrow();

    const tamperedCohort = baseRows();
    tamperedCohort.run.cohort_digest = 'tampered';
    expect(() => hydrateRun(tamperedCohort, vault)).toThrow();

    const emptyCohort = baseRows();
    emptyCohort.members = [];
    expect(() => hydrateRun(emptyCohort, vault)).toThrow();
  });

  it('refuses a member without a base input or a sealed payee', () => {
    const noBase = baseRows();
    noBase.inputs = [];
    expect(() => hydrateRun(noBase, vault)).toThrow();

    const noPayee = baseRows();
    noPayee.payees = [];
    expect(() => hydrateRun(noPayee, vault)).toThrow();
  });

  it('hydrates and verifies the calculation, approvals, ledgers, exports, versions and reconciliations', () => {
    const rows = baseRows();
    const body = {
      cohortDigest: rows.run.cohort_digest,
      cohortVersion: null,
      ruleSetId: 'rs-1',
      provenanceRef: 'prov-1',
      currency: 'KES',
      policy: {
        minorUnits: 2,
        roundingMode: 'HALF_UP',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
      },
      lines: [
        {
          employeeId: 'emp-1',
          kind: 'BASE',
          amount: '100.00',
          currency: 'KES',
          ruleId: null,
          sourceRef: 'src-1',
        },
      ],
    };
    rows.calculation = {
      cohort_digest: rows.run.cohort_digest,
      cohort_version: undefined,
      rule_set_ref: 'rs-1',
      provenance_ref: 'prov-1',
      currency: 'KES',
      minor_units: 2,
      rounding_mode: 'HALF_UP',
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
      effective_to: null,
      content_digest: payrollDigest(body),
    };
    rows.lines = [
      {
        employee_id: 'emp-1',
        kind: 'BASE',
        amount_text: '100.00',
        currency: 'KES',
        rule_id: undefined,
        source_ref: 'src-1',
      },
    ];
    rows.approvals = [
      {
        id: 'ap-1',
        run_id: 'run-1',
        run_version: 1,
        approver_id: 'appr-1',
        cohort_digest: 'c',
        calculation_digest: 'k',
        approved_at: new Date('2026-11-01T08:00:00.000Z'),
      },
      {
        id: 'ap-2',
        run_id: 'run-1',
        run_version: 1,
        approver_id: 'appr-2',
        cohort_digest: 'c',
        calculation_digest: 'k',
        approved_at: '2026-11-02T08:00:00.000Z',
      },
    ];
    rows.invalidations = [{ approval_id: 'ap-2', reason: 'whatever' }];
    rows.instructions = [
      {
        id: 'ins-1',
        effect_id: 'eff-1',
        employee_id: 'emp-1',
        amount_text: '100.00',
        currency: 'KES',
      },
    ];
    rows.facts = [
      {
        fact_id: 'f-1',
        kind: 'SETTLED',
        instruction_id: 'ins-1',
        employee_id: 'emp-1',
        amount_text: '100.00',
        currency: 'KES',
        evidence_authenticated: true,
        evidence_environment: 'live',
        evidence_ref: 'ev-1',
      },
      {
        fact_id: 'f-2',
        kind: 'SUBMITTED',
        instruction_id: 'ins-1',
        employee_id: 'emp-1',
        amount_text: '100.00',
        currency: 'KES',
        evidence_authenticated: null,
      },
      {
        fact_id: 'f-3',
        kind: 'SUBMITTED',
        instruction_id: 'ins-1',
        employee_id: 'emp-1',
        amount_text: '100.00',
        currency: 'KES',
      },
      {
        fact_id: 'f-x',
        kind: 'SUBMITTED',
        instruction_id: 'ins-other',
        employee_id: 'emp-1',
        amount_text: '1',
        currency: 'KES',
        evidence_authenticated: false,
      },
    ];
    const bytes = 'bank-file-body';
    rows.exportsRows = [
      {
        id: 'exp-1',
        run_id: 'run-1',
        run_version: 1,
        purpose: 'BANK',
        currency: 'KES',
        employee_count: 1,
        content_digest: sha256Text(bytes),
        sealed_content: `sealed:${bytes}`,
        intent_id: undefined,
        created_by: 'prep-1',
      },
    ];
    rows.corrections = [
      {
        correction_id: 'cor-1',
        version_ref: 'run-2',
        version: 2,
        parent_version_ref: 'run-1',
        approved_net_text: '90.00',
        currency: 'KES',
        initial_status: 'PENDING',
        kind: 'REVERSAL',
        request_digest: 'rd',
        preparer_id: 'prep-1',
      },
      {
        correction_id: 'cor-2',
        version_ref: 'run-3',
        version: 3,
        approved_net_text: '80.00',
        currency: 'KES',
        initial_status: 'PENDING',
      },
    ];
    rows.correctionApprovals = [
      { correction_id: 'cor-1', approver_id: 'appr-1' },
    ];
    rows.reconciliations = [
      {
        reconciliation_id: 'rec-1',
        instruction_id: 'ins-1',
        outcome: 'MATCHED',
        provider_evidence_id: 'pe-1',
        recorded_by: 'prep-1',
      },
    ];

    const run = hydrateRun(rows, vault);

    expect(run.calculation).toMatchObject({
      contentDigest: payrollDigest(body),
      currency: 'KES',
    });
    expect(run.calculation?.lines).toHaveLength(1);
    expect(run.calculation?.policy.effectiveTo).toBeNull();
    expect(run.approvals.map((a) => [a.status, a.invalidatedReason])).toEqual([
      ['APPROVED', null],
      ['INVALIDATED', 'SOURCE_CHANGED'],
    ]);
    expect(run.approvals[1].approvedAt).toBe('2026-11-02T08:00:00.000Z');
    expect(run.ledgers).toHaveLength(1);
    expect(run.ledgers[0].facts.map((f) => f.evidence)).toEqual([
      { authenticated: true, environment: 'live', evidenceRef: 'ev-1' },
      null,
      null,
    ]);
    expect(run.exports[0]).toMatchObject({
      exportId: 'exp-1',
      bytes,
      intentId: null,
      contentDigest: sha256Text(bytes),
    });
    expect(run.versions).toEqual([
      expect.objectContaining({
        runId: 'run-2',
        status: 'APPROVED',
        approverId: 'appr-1',
        requestDigest: 'rd',
        preparerId: 'prep-1',
      }),
      expect.objectContaining({
        runId: 'run-3',
        status: 'PENDING',
        parentRunId: null,
      }),
    ]);
    expect(run.versions[1]).not.toHaveProperty('approverId');
    expect(run.correctionKinds).toEqual({ 'cor-1': 'REVERSAL' });
    expect(run.reconciliations).toEqual([
      {
        reconciliationId: 'rec-1',
        instructionId: 'ins-1',
        outcome: 'MATCHED',
        providerEvidenceId: 'pe-1',
        recordedBy: 'prep-1',
      },
    ]);
  });

  it('refuses a tampered calculation digest or tampered export bytes', () => {
    const tamperedCalc = baseRows();
    tamperedCalc.calculation = {
      cohort_digest: tamperedCalc.run.cohort_digest,
      rule_set_ref: 'rs-1',
      provenance_ref: 'p',
      currency: 'KES',
      minor_units: 2,
      rounding_mode: 'HALF_UP',
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
      effective_to: null,
      content_digest: 'tampered',
    };
    expect(() => hydrateRun(tamperedCalc, vault)).toThrow();

    const tamperedExport = baseRows();
    tamperedExport.exportsRows = [
      {
        id: 'e',
        run_id: 'run-1',
        run_version: 1,
        content_digest: 'wrong',
        sealed_content: 'sealed:abc',
      },
    ];
    expect(() => hydrateRun(tamperedExport, vault)).toThrow();
  });
});

describe('payroll row primitives', () => {
  it('accepts only exact decimal text', () => {
    expect(exactNumeric('12.3400')).toBe('12.3400');
    expect(exactNumeric('-0')).toBe('-0');
    expect(exactNumeric('1.23456')).toBeNull();
    expect(exactNumeric('01')).toBeNull();
    expect(exactNumeric(12)).toBeNull();
  });

  it('formats dates to ISO day text and passes null through', () => {
    expect(isoDate(new Date('2026-10-05T23:30:00.000Z'))).toBe('2026-10-05');
    expect(isoDate('2026-10-06T00:00:00.000Z')).toBe('2026-10-06');
    expect(isoDate(null)).toBeNull();
    expect(isoDate(undefined)).toBeNull();
  });

  it('parses a day string as midnight UTC', () => {
    expect(dateOnly('2026-10-05').toISOString()).toBe(
      '2026-10-05T00:00:00.000Z',
    );
  });
});
