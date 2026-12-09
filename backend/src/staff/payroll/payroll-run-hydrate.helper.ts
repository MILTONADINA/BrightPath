import { Prisma } from '@prisma/client';
import type { PayrollApproval } from './payroll-approval';
import type {
  PayrollCalculationResult,
  PayrollLine,
  PayrollLineKind,
} from './payroll-calculation';
import { freezeCohort } from './payroll-cohort';
import type { PayrollRunVersion } from './payroll-corrections';
import { payrollDigest, sha256Text } from './payroll-digest';
import type { PayrollRunStatus } from './payroll-documents';
import type {
  PaymentFact,
  PaymentFactKind,
  PaymentLedger,
  ProviderEvidence,
} from './payroll-payment';
import type { PayrollPayeeVault } from './payroll-payee-vault';
import type { PayrollRuleSet } from './payroll-policy';
import {
  payrollCursorArgs,
  payrollIdCursor,
  payrollPkCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';
import { payrollStoreIntegrity } from './payroll-errors';
import { payeeNotFound } from './payroll-payee-scope.helper';
import type {
  PayrollRunMember,
  StoredBankExport,
  StoredPayrollRun,
  StoredReconciliation,
} from './payroll-run-context';

/** Prisma client or interactive transaction client; payroll uses delegates only. */
export type PayrollDb = Prisma.TransactionClient;

/** The exact tenant and leaf school a run row belongs to; both predicate every read. */
export interface PayrollRowScope {
  tenantId: string;
  organizationId: string;
}

const EXACT_DECIMAL = /^-?(0|[1-9]\d{0,15})(\.\d{1,4})?$/;

/** The numeric column value for an exact decimal text, or null when it does not parse. */
export function exactNumeric(text: unknown): string | null {
  return typeof text === 'string' && EXACT_DECIMAL.test(text) ? text : null;
}

/** One audit receipt written in the same transaction as the facts it describes. */
export interface PayrollAuditEntry {
  action: string;
  details: Record<string, unknown>;
}

export function isoDate(
  value: Date | string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  return (value instanceof Date ? value : new Date(value))
    .toISOString()
    .slice(0, 10);
}

export function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

/** Load every row of one run, each query carrying tenant_id and organization_id. */
export async function loadRunRows(
  db: PayrollDb,
  scope: PayrollRowScope,
  runId: string,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    run_id: runId,
  };
  const run = await db.payroll_runs.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      id: runId,
    },
  });
  if (!run) return null;
  const [
    grants,
    members,
    inputs,
    calculations,
    approvals,
    invalidations,
    exportsRows,
    instructions,
    facts,
    reconciliations,
    corrections,
    correctionApprovals,
  ] = await Promise.all([
    readAllPayrollRows(
      'payroll run grants',
      (take, c) =>
        db.payroll_run_grants.findMany({
          where,
          orderBy: [{ principal_id: 'asc' }, { capability: 'asc' }],
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'principal_id',
        'capability',
      ]),
    ),
    readAllPayrollRows(
      'payroll cohort members',
      (take, c) =>
        db.payroll_cohort_members.findMany({
          where,
          orderBy: { input_ordinal: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'employee_id',
      ]),
    ),
    readAllPayrollRows(
      'payroll cohort inputs',
      (take, c) =>
        db.payroll_cohort_inputs.findMany({
          where,
          orderBy: [{ ordinal: 'asc' }, { employee_id: 'asc' }],
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'employee_id',
        'ordinal',
      ]),
    ),
    readAllPayrollRows(
      'payroll calculations',
      (take, c) =>
        db.payroll_calculations.findMany({
          where,
          orderBy: { version: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    ),
    readAllPayrollRows(
      'payroll approvals',
      (take, c) =>
        db.payroll_approvals.findMany({
          where,
          orderBy: { ordinal: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    ),
    readAllPayrollRows(
      'payroll approval invalidations',
      (take, c) =>
        db.payroll_approval_invalidations.findMany({
          where,
          orderBy: { approval_id: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor(['tenant_id', 'organization_id', 'approval_id']),
    ),
    readAllPayrollRows(
      'payroll exports',
      (take, c) =>
        db.payroll_exports.findMany({
          where,
          orderBy: { ordinal: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    ),
    readAllPayrollRows(
      'payroll instructions',
      (take, c) =>
        db.payroll_instructions.findMany({
          where,
          orderBy: { ordinal: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor(['tenant_id', 'organization_id', 'id']),
    ),
    readAllPayrollRows(
      'payroll instruction facts',
      (take, c) =>
        db.payroll_instruction_facts.findMany({
          where,
          orderBy: [{ ledger_ordinal: 'asc' }, { instruction_id: 'asc' }],
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'instruction_id',
        'ledger_ordinal',
      ]),
    ),
    readAllPayrollRows(
      'payroll reconciliations',
      (take, c) =>
        db.payroll_reconciliations.findMany({
          where,
          orderBy: { reconciliation_id: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'reconciliation_id',
      ]),
    ),
    readAllPayrollRows(
      'payroll corrections',
      (take, c) =>
        db.payroll_corrections.findMany({
          where,
          orderBy: { ordinal: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'correction_id',
      ]),
    ),
    readAllPayrollRows(
      'payroll correction approvals',
      (take, c) =>
        db.payroll_correction_approvals.findMany({
          where,
          orderBy: { correction_id: 'asc' },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollPkCursor([
        'tenant_id',
        'organization_id',
        'run_id',
        'correction_id',
      ]),
    ),
  ]);
  const latest = calculations[calculations.length - 1] ?? null;
  const lines = latest
    ? await readAllPayrollRows(
        'payroll lines',
        (take, c) =>
          db.payroll_lines.findMany({
            where: {
              tenant_id: scope.tenantId,
              organization_id: scope.organizationId,
              calculation_id: latest.id,
            },
            orderBy: { ordinal: 'asc' },
            take,
            ...payrollCursorArgs(c),
          }),
        payrollPkCursor([
          'tenant_id',
          'organization_id',
          'calculation_id',
          'ordinal',
        ]),
      )
    : [];
  const payeeIds = members.map((m) => m.payee_account_id);
  const payees = payeeIds.length
    ? await db.payroll_payee_accounts.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          id: { in: payeeIds },
        },
        // exact bound: one account per id, ids come from the complete member set
        take: payeeIds.length,
      })
    : [];
  const ruleSet = await loadRuleSet(db, scope, run.rule_set_id);
  return {
    run,
    ruleSet,
    grants,
    members,
    inputs,
    calculation: latest,
    calculationCount: calculations.length,
    lines,
    approvals,
    invalidations,
    exportsRows,
    instructions,
    facts,
    reconciliations,
    corrections,
    correctionApprovals,
    payees,
  };
}

export type PayrollRunRows = NonNullable<
  Awaited<ReturnType<typeof loadRunRows>>
>;

/** A school rule set first, then a tenant-wide one by an explicit IS NULL predicate. */
async function loadRuleSet(db: PayrollDb, scope: PayrollRowScope, id: string) {
  const school = await db.payroll_rule_sets.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      id,
    },
  });
  if (school) return school;
  return db.payroll_rule_sets.findFirst({
    where: { tenant_id: scope.tenantId, organization_id: null, id },
  });
}

/** Rebuild the aggregate and re-verify every content address before use. */
export function hydrateRun(
  rows: PayrollRunRows,
  vault: PayrollPayeeVault,
): StoredPayrollRun {
  const { run } = rows;
  if (!rows.ruleSet) throw payrollStoreIntegrity();
  const ruleSet = rows.ruleSet.document as unknown as PayrollRuleSet;
  if (payrollDigest(ruleSet) !== rows.ruleSet.content_digest) {
    throw payrollStoreIntegrity();
  }
  const members = hydrateMembers(rows);
  const frozen = freezeCohort({
    runId: run.id,
    version: run.version,
    parentRunId: run.parent_run_id ?? null,
    periodStart: isoDate(run.period_start) as string,
    periodEnd: isoDate(run.period_end) as string,
    members,
  });
  if (!frozen.ok || frozen.snapshot.cohortDigest !== run.cohort_digest) {
    throw payrollStoreIntegrity();
  }
  const grants: Record<string, string[]> = {};
  for (const g of rows.grants) {
    (grants[g.principal_id] ??= []).push(g.capability);
  }
  return {
    id: run.id,
    tenantId: run.tenant_id,
    organizationId: run.organization_id,
    countryCode: run.country_code,
    currency: run.currency,
    preparerId: run.preparer_id,
    snapshot: frozen.snapshot,
    members,
    ruleSet,
    grants,
    status: run.status as PayrollRunStatus,
    calculation: hydrateCalculation(rows),
    approvals: hydrateApprovals(rows),
    ledgers: hydrateLedgers(rows),
    exports: hydrateExports(rows, vault),
    initiationIntentId: run.initiation_intent_id ?? null,
    versions: hydrateVersions(rows),
    correctionKinds: Object.fromEntries(
      rows.corrections.flatMap((c) =>
        c.kind ? [[c.correction_id, c.kind] as const] : [],
      ),
    ),
    reconciliations: rows.reconciliations.map((r): StoredReconciliation => ({
      reconciliationId: r.reconciliation_id,
      instructionId: r.instruction_id,
      outcome: r.outcome as StoredReconciliation['outcome'],
      providerEvidenceId: r.provider_evidence_id,
      recordedBy: r.recorded_by,
    })),
    separationRequired: run.separation_required,
    revision: run.revision,
  };
}

function hydrateMembers(rows: PayrollRunRows): PayrollRunMember[] {
  const payees = new Map(rows.payees.map((p) => [p.id, p]));
  return rows.members.map((m) => {
    const own = rows.inputs.filter((i) => i.employee_id === m.employee_id);
    const base = own.find((i) => i.input_kind === 'BASE');
    const payee = payees.get(m.payee_account_id);
    if (
      !payee ||
      payee.tenant_id !== rows.run.tenant_id ||
      payee.organization_id !== rows.run.organization_id ||
      payee.employee_id !== m.employee_id
    )
      throw payeeNotFound();
    if (!base || !payee.encrypted_account) throw payrollStoreIntegrity();
    return {
      employeeId: m.employee_id,
      employmentVersionId: m.employment_version_id,
      compensationVersionId: m.compensation_version_id,
      payeeAccountId: payee.id,
      inputsDigest: m.inputs_digest,
      userId: m.user_id ?? null,
      base: { amount: raw(base.amount_raw), currency: raw(base.currency_raw) },
      adjustments: own
        .filter((i) => i.input_kind === 'ADJUSTMENT')
        .map((i) => ({
          id: raw(i.input_ref),
          amount: raw(i.amount_raw),
          currency: raw(i.currency_raw),
        })),
    };
  });
}

/**
 * SQL NULL (absent) becomes undefined, so the canonical digest omits the key.
 * The column keeps the submitted value verbatim and re-enters the member field
 * it was frozen from; freezeCohort re-derives the cohort digest from it below.
 */
function raw(value: Prisma.JsonValue | null): string {
  return (value === null ? undefined : value) as string;
}

function hydrateCalculation(
  rows: PayrollRunRows,
): PayrollCalculationResult | null {
  const c = rows.calculation;
  if (!c) return null;
  const lines: PayrollLine[] = rows.lines.map((l) => ({
    employeeId: l.employee_id,
    kind: l.kind as PayrollLineKind,
    amount: l.amount_text,
    currency: l.currency,
    ruleId: l.rule_id ?? null,
    sourceRef: l.source_ref,
  }));
  const body = {
    cohortDigest: c.cohort_digest,
    cohortVersion: c.cohort_version ?? null,
    ruleSetId: c.rule_set_ref,
    provenanceRef: c.provenance_ref,
    currency: c.currency,
    policy: {
      minorUnits: c.minor_units,
      roundingMode: c.rounding_mode,
      effectiveFrom: isoDate(c.effective_from) as string,
      effectiveTo: isoDate(c.effective_to),
    },
    lines,
  };
  if (payrollDigest(body) !== c.content_digest) throw payrollStoreIntegrity();
  return deepFreeze({
    ...body,
    contentDigest: c.content_digest,
  }) as PayrollCalculationResult;
}

function hydrateApprovals(rows: PayrollRunRows): PayrollApproval[] {
  const invalidated = new Map(
    rows.invalidations.map((i) => [i.approval_id, i.reason]),
  );
  return rows.approvals.map((a) =>
    Object.freeze({
      runId: a.run_id,
      runVersion: a.run_version,
      approverId: a.approver_id,
      cohortDigest: a.cohort_digest,
      calculationDigest: a.calculation_digest,
      approvedAt: new Date(a.approved_at).toISOString(),
      status: invalidated.has(a.id) ? 'INVALIDATED' : 'APPROVED',
      invalidatedReason: invalidated.has(a.id) ? 'SOURCE_CHANGED' : null,
    } as PayrollApproval),
  );
}

function hydrateLedgers(rows: PayrollRunRows): PaymentLedger[] {
  return rows.instructions.map((i) => {
    const facts: PaymentFact[] = rows.facts
      .filter((f) => f.instruction_id === i.id)
      .map((f) => ({
        id: f.fact_id,
        kind: f.kind as PaymentFactKind,
        instructionId: f.instruction_id,
        employeeId: f.employee_id,
        amount: f.amount_text,
        currency: f.currency,
        evidence:
          f.evidence_authenticated === null ||
          f.evidence_authenticated === undefined
            ? null
            : {
                authenticated: f.evidence_authenticated,
                environment:
                  f.evidence_environment as ProviderEvidence['environment'],
                evidenceRef: f.evidence_ref as string,
              },
      }));
    return Object.freeze({
      instruction: Object.freeze({
        id: i.id,
        effectId: i.effect_id,
        employeeId: i.employee_id,
        amount: i.amount_text,
        currency: i.currency,
      }),
      facts: Object.freeze(facts),
    });
  });
}

function hydrateExports(
  rows: PayrollRunRows,
  vault: PayrollPayeeVault,
): StoredBankExport[] {
  return rows.exportsRows.map((e) => {
    const bytes = vault.open(e.sealed_content);
    if (sha256Text(bytes) !== e.content_digest) throw payrollStoreIntegrity();
    return {
      exportId: e.id,
      runId: e.run_id,
      runVersion: e.run_version,
      purpose: e.purpose,
      currency: e.currency,
      employeeCount: e.employee_count,
      contentDigest: e.content_digest,
      bytes,
      intentId: e.intent_id ?? null,
      createdBy: e.created_by,
    };
  });
}

function hydrateVersions(rows: PayrollRunRows): PayrollRunVersion[] {
  const approvers = new Map(
    rows.correctionApprovals.map((a) => [a.correction_id, a.approver_id]),
  );
  return rows.corrections.map((c) => {
    const approverId = approvers.get(c.correction_id);
    const version: Record<string, unknown> = {
      runId: c.version_ref,
      version: c.version,
      parentRunId: c.parent_version_ref ?? null,
      approvedNet: c.approved_net_text,
      currency: c.currency,
      correctionId: c.correction_id,
      status: approverId ? 'APPROVED' : c.initial_status,
    };
    if (c.request_digest) version.requestDigest = c.request_digest;
    if (c.preparer_id) version.preparerId = c.preparer_id;
    if (approverId) version.approverId = approverId;
    return Object.freeze(version) as unknown as PayrollRunVersion;
  });
}
