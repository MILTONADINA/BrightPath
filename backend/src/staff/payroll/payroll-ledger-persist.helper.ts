import { computeHeadroom } from './payroll-corrections';
import { payrollIntentConflict, payrollStoreIntegrity } from './payroll-errors';
import type { PaymentFact, PaymentLedger } from './payroll-payment';
import {
  exactNumeric,
  type PayrollAuditEntry,
  type PayrollDb,
} from './payroll-run-hydrate.helper';
import type { StoredPayrollRun } from './payroll-run-context';

/**
 * Append-only persistence for payment instructions, their ordered fact ledger,
 * reconciliations and linked correction versions (FR-007, FR-016, FR-017,
 * FR-019, FR-021). Each ledger fact keeps its position (ledger_ordinal), so the
 * order-sensitive state fold replays identically after a restart.
 */
export async function writeLedgerAndVersions(
  db: PayrollDb,
  next: StoredPayrollRun,
  prev: StoredPayrollRun | null,
  calculationId: string | null,
  audit: PayrollAuditEntry[],
): Promise<void> {
  await writeLedgers(db, next, prev, audit);
  await writeReconciliations(db, next, prev, audit);
  await writeVersions(db, next, prev, calculationId, audit);
}

function scopeOf(run: StoredPayrollRun) {
  return { tenant_id: run.tenantId, organization_id: run.organizationId };
}

async function writeLedgers(
  db: PayrollDb,
  next: StoredPayrollRun,
  prev: StoredPayrollRun | null,
  audit: PayrollAuditEntry[],
): Promise<void> {
  const before = new Map(
    (prev?.ledgers ?? []).map((l) => [l.instruction.id, l]),
  );
  if (before.size > next.ledgers.length) throw payrollStoreIntegrity();
  let created = 0;
  let appended = 0;
  for (const [index, ledger] of next.ledgers.entries()) {
    const old = before.get(ledger.instruction.id);
    if (!old) {
      await createInstruction(db, next, ledger, index);
      created += 1;
    } else if (old.instruction.effectId !== ledger.instruction.effectId) {
      throw payrollStoreIntegrity();
    }
    const known = old?.facts ?? [];
    if (known.length > ledger.facts.length) throw payrollStoreIntegrity();
    for (const [ordinal, fact] of ledger.facts.entries()) {
      if (ordinal < known.length) {
        if (known[ordinal].id !== fact.id) throw payrollStoreIntegrity();
        continue;
      }
      await appendFact(db, next, fact, ordinal);
      appended += 1;
    }
  }
  if (created > 0) {
    audit.push({
      action: 'payroll.instruction.initiated',
      details: { created, batchIntentId: next.initiationIntentId ?? null },
    });
  }
  if (appended > 0) {
    audit.push({
      action: 'payroll.payment_fact.recorded',
      details: { appended },
    });
  }
}

async function createInstruction(
  db: PayrollDb,
  run: StoredPayrollRun,
  ledger: PaymentLedger,
  ordinal: number,
): Promise<void> {
  const batch = run.initiationIntentId;
  const amount = exactNumeric(ledger.instruction.amount);
  if (!batch || amount === null) throw payrollStoreIntegrity();
  await db.payroll_instructions.create({
    data: {
      ...scopeOf(run),
      id: ledger.instruction.id,
      run_id: run.id,
      employee_id: ledger.instruction.employeeId,
      ordinal,
      // One intent per employee instruction, derived from the run's batch intent (FR-016).
      intent_id: `${batch}:${ledger.instruction.employeeId}`,
      batch_intent_id: batch,
      effect_id: ledger.instruction.effectId,
      amount,
      amount_text: ledger.instruction.amount,
      currency: ledger.instruction.currency,
      correction_version: 0,
    },
  });
}

async function appendFact(
  db: PayrollDb,
  run: StoredPayrollRun,
  fact: PaymentFact,
  ordinal: number,
): Promise<void> {
  const scope = scopeOf(run);
  await db.payroll_instruction_facts.create({
    data: {
      ...scope,
      instruction_id: fact.instructionId,
      ledger_ordinal: ordinal,
      fact_id: fact.id,
      run_id: run.id,
      employee_id: fact.employeeId,
      kind: fact.kind,
      amount: exactNumeric(fact.amount),
      amount_text: fact.amount,
      currency: fact.currency,
      evidence_authenticated: fact.evidence?.authenticated ?? null,
      evidence_environment: fact.evidence?.environment ?? null,
      evidence_ref: fact.evidence?.evidenceRef ?? null,
    },
  });
  if (fact.kind !== 'SETTLEMENT' && fact.kind !== 'RETURN') return;
  const typed = {
    ...scope,
    instruction_id: fact.instructionId,
    fact_id: fact.id,
    run_id: run.id,
    employee_id: fact.employeeId,
    amount: exactNumeric(fact.amount),
    amount_text: fact.amount,
    currency: fact.currency,
    evidence_ref: fact.evidence?.evidenceRef ?? '',
  };
  if (fact.kind === 'SETTLEMENT') {
    await db.payroll_settlements.create({ data: typed });
  } else {
    await db.payroll_returns.create({ data: typed });
  }
}

async function writeReconciliations(
  db: PayrollDb,
  next: StoredPayrollRun,
  prev: StoredPayrollRun | null,
  audit: PayrollAuditEntry[],
): Promise<void> {
  const known = new Set(
    (prev?.reconciliations ?? []).map((r) => r.reconciliationId),
  );
  for (const r of next.reconciliations ?? []) {
    if (known.has(r.reconciliationId)) continue;
    await db.payroll_reconciliations.create({
      data: {
        ...scopeOf(next),
        run_id: next.id,
        reconciliation_id: r.reconciliationId,
        instruction_id: r.instructionId,
        outcome: r.outcome,
        provider_evidence_id: r.providerEvidenceId,
        recorded_by: r.recordedBy,
      },
    });
    audit.push({
      action: 'payroll.reconciliation.recorded',
      details: {
        reconciliationId: r.reconciliationId,
        instructionId: r.instructionId,
        outcome: r.outcome,
      },
    });
  }
}

async function writeVersions(
  db: PayrollDb,
  next: StoredPayrollRun,
  prev: StoredPayrollRun | null,
  calculationId: string | null,
  audit: PayrollAuditEntry[],
): Promise<void> {
  const before = prev?.versions ?? [];
  const versions = next.versions ?? [];
  if (before.length > versions.length) throw payrollStoreIntegrity();
  for (const [index, version] of versions.entries()) {
    const old = before[index];
    if (old) {
      if (old.correctionId !== version.correctionId) {
        throw payrollStoreIntegrity();
      }
      if (old.status === version.status) continue;
      if (old.status !== 'PENDING' || version.status !== 'APPROVED') {
        throw payrollStoreIntegrity();
      }
      if (!version.approverId || !version.correctionId) {
        throw payrollStoreIntegrity();
      }
      await db.payroll_correction_approvals.create({
        data: {
          ...scopeOf(next),
          run_id: next.id,
          correction_id: version.correctionId,
          approver_id: version.approverId,
        },
      });
      audit.push({
        action: 'payroll.correction.approved',
        details: { correctionId: version.correctionId },
      });
      continue;
    }
    if (!version.correctionId) throw payrollIntentConflict();
    const approvedNet = exactNumeric(version.approvedNet);
    if (approvedNet === null) throw payrollStoreIntegrity();
    const headroom = computeHeadroom({
      approvedNet: version.approvedNet,
      currency: version.currency,
      ledgers: next.ledgers,
    });
    await db.payroll_corrections.create({
      data: {
        ...scopeOf(next),
        run_id: next.id,
        correction_id: version.correctionId,
        ordinal: index,
        version_ref: version.runId,
        version: version.version,
        parent_version_ref: version.parentRunId,
        parent_calculation_id: calculationId,
        kind: next.correctionKinds?.[version.correctionId] ?? null,
        approved_net: approvedNet,
        approved_net_text: version.approvedNet,
        currency: version.currency,
        headroom_remaining: exactNumeric(headroom.remaining),
        request_digest: version.requestDigest ?? null,
        initial_status: version.status ?? 'APPROVED',
        preparer_id: version.preparerId ?? null,
      },
    });
    audit.push({
      action: 'payroll.correction.appended',
      details: {
        correctionId: version.correctionId,
        version: version.version,
        parentVersion: version.parentRunId,
      },
    });
  }
}
