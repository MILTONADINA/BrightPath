import { Prisma } from '@prisma/client';
import { payrollDigest } from './payroll-digest';
import {
  payrollConcurrentUpdate,
  payrollRuleSetVersionConflict,
  payrollStoreIntegrity,
} from './payroll-errors';
import type { PayrollPayeeVault } from './payroll-payee-vault';
import {
  dateOnly,
  exactNumeric,
  type PayrollAuditEntry,
  type PayrollDb,
  type PayrollRunRows,
} from './payroll-run-hydrate.helper';
import type { StoredPayrollRun } from './payroll-run-context';
import { writeLedgerAndVersions } from './payroll-ledger-persist.helper';
import { resolvePayrollStaff } from './payroll-staff-scope.helper';

type Row = Record<string, any>;

/**
 * Append one run's new facts inside the caller's transaction. Existing rows are
 * never updated: the run row changes only by compare-and-set on revision, and
 * every fact is an insert. A prior fact missing from, or reordered in, the next
 * state is an integrity failure, never an overwrite. Returns the new revision
 * and the audit entries the caller writes in the same transaction.
 */
export async function writeRunState(
  db: PayrollDb,
  next: StoredPayrollRun,
  prevRows: PayrollRunRows | null,
  prev: StoredPayrollRun | null,
  actorId: string,
  vault: PayrollPayeeVault,
): Promise<{ revision: number; audit: PayrollAuditEntry[] }> {
  const audit: PayrollAuditEntry[] = [];
  const scope = {
    tenant_id: next.tenantId,
    organization_id: next.organizationId,
  };
  let revision: number;
  if (!prev || !prevRows) {
    if (next.revision !== undefined) throw payrollConcurrentUpdate();
    await createRunRoot(db, next);
    revision = 0;
    audit.push({
      action: 'payroll.run.frozen',
      details: {
        version: next.snapshot.version,
        parentRunId: next.snapshot.parentRunId,
        cohortDigest: next.snapshot.cohortDigest,
        memberCount: next.members.length,
      },
    });
  } else {
    if (next.revision !== prevRows.run.revision) {
      throw payrollConcurrentUpdate();
    }
    // Run-level compare-and-set: a concurrent writer moved the revision first.
    const moved = await db.payroll_runs.updateMany({
      where: { ...scope, id: next.id, revision: next.revision },
      data: {
        status: next.status,
        revision: next.revision + 1,
        initiation_intent_id: next.initiationIntentId ?? null,
        updated_at: new Date(),
      },
    });
    if (moved.count !== 1) throw payrollConcurrentUpdate();
    revision = next.revision + 1;
    if (prev.status !== next.status) {
      audit.push({
        action: 'payroll.run.status_changed',
        details: { from: prev.status, to: next.status },
      });
    }
  }
  const calculationId = await writeCalculation(
    db,
    next,
    prevRows,
    prev,
    actorId,
    audit,
  );
  await writeApprovals(db, next, prevRows, prev, audit);
  await writeExports(db, next, prev, actorId, vault, audit);
  await writeLedgerAndVersions(db, next, prev, calculationId, audit);
  return { revision, audit };
}

async function ensureRuleSet(
  db: PayrollDb,
  run: StoredPayrollRun,
): Promise<string> {
  const rs = run.ruleSet;
  const document = JSON.parse(JSON.stringify(rs)) as Prisma.InputJsonValue;
  const digest = payrollDigest(rs);
  // NULL is a tenant-wide rule set, matched by an explicit IS NULL predicate.
  const organizationId = rs.organizationId ?? null;
  const found = await db.payroll_rule_sets.findFirst({
    where: {
      tenant_id: run.tenantId,
      organization_id: organizationId,
      country_code: rs.countryCode,
      version: rs.id,
    },
  });
  if (found) {
    if (found.content_digest !== digest) throw payrollRuleSetVersionConflict();
    return found.id;
  }
  const created = await db.payroll_rule_sets.create({
    data: {
      tenant_id: run.tenantId,
      organization_id: organizationId,
      country_code: rs.countryCode,
      currency: rs.currency,
      version: rs.id,
      effective_from: dateOnly(rs.effectiveFrom),
      effective_to: rs.effectiveTo ? dateOnly(rs.effectiveTo) : null,
      provenance_ref: rs.provenanceRef ?? null,
      rounding_policy: rs.rounding
        ? `${rs.rounding.mode}:${rs.rounding.minorUnits}`
        : null,
      status: rs.status,
      document,
      content_digest: digest,
    },
  });
  return created.id;
}

/** Members already frozen in the predecessor of a linked version (D29-NOPAYEE-003). */
async function predecessorMemberIds(
  db: PayrollDb,
  run: StoredPayrollRun,
): Promise<Set<string>> {
  const parentId = run.snapshot.parentRunId;
  if (!parentId) return new Set();
  const rows = await db.payroll_cohort_members.findMany({
    where: {
      tenant_id: run.tenantId,
      organization_id: run.organizationId,
      run_id: parentId,
      employee_id: { in: run.members.map((m) => m.employeeId) },
    },
    select: { employee_id: true },
    take: run.members.length,
  });
  return new Set(rows.map((r) => r.employee_id));
}

async function createRunRoot(
  db: PayrollDb,
  run: StoredPayrollRun,
): Promise<void> {
  const scope = {
    tenant_id: run.tenantId,
    organization_id: run.organizationId,
  };
  // Validate the entire cohort before any effect; the caller owns the transaction.
  const frozen = await predecessorMemberIds(db, run);
  for (const member of run.members) {
    if (frozen.has(member.employeeId)) continue;
    const staffId = await resolvePayrollStaff(db, run, member.employeeId);
    // Hashing must already have used the stored spelling, never the caller's.
    if (member.employeeId !== staffId) throw payrollStoreIntegrity();
  }
  const ruleSetId = await ensureRuleSet(db, run);
  const s = run.snapshot;
  await db.payroll_runs.create({
    data: {
      ...scope,
      id: run.id,
      period_start: dateOnly(s.periodStart),
      period_end: dateOnly(s.periodEnd),
      version: s.version,
      parent_run_id: s.parentRunId,
      status: run.status,
      country_code: run.countryCode,
      currency: run.currency,
      currency_set: [run.currency],
      preparer_id: run.preparerId,
      separation_required: run.separationRequired ?? true,
      rule_set_id: ruleSetId,
      cohort_digest: s.cohortDigest,
      snapshot_digest: payrollDigest({
        runId: s.runId,
        version: s.version,
        parentRunId: s.parentRunId,
        periodStart: s.periodStart,
        periodEnd: s.periodEnd,
        cohortDigest: s.cohortDigest,
      }),
      member_count: run.members.length,
      initiation_intent_id: run.initiationIntentId ?? null,
      revision: 0,
    },
  });
  const grants = Object.entries(run.grants).flatMap(([principalId, caps]) =>
    [...new Set(caps)].map((capability) => ({
      ...scope,
      run_id: run.id,
      principal_id: principalId,
      capability,
    })),
  );
  if (grants.length) await db.payroll_run_grants.createMany({ data: grants });
  for (const [index, m] of run.members.entries()) {
    await db.payroll_cohort_members.create({
      data: {
        ...scope,
        run_id: run.id,
        employee_id: m.employeeId,
        input_ordinal: index,
        employment_version_id: m.employmentVersionId,
        compensation_version_id: m.compensationVersionId,
        inputs_digest: m.inputsDigest,
        user_id: m.userId ?? null,
      },
    });
    const inputs = [
      { kind: 'BASE', ref: undefined as unknown, ...m.base },
      ...m.adjustments.map((a) => ({
        kind: 'ADJUSTMENT',
        ref: a.id,
        ...a,
      })),
    ].map((input, ordinal) => {
      const row: Row = {
        ...scope,
        run_id: run.id,
        employee_id: m.employeeId,
        ordinal,
        input_kind: input.kind,
        input_ref: typeof input.ref === 'string' ? input.ref : null,
        amount: exactNumeric(input.amount),
      };
      // Absent stays SQL NULL; present values are kept exactly (FR-013).
      if (input.amount !== undefined) row.amount_raw = input.amount;
      if (input.currency !== undefined) row.currency_raw = input.currency;
      return row;
    });
    await db.payroll_cohort_inputs.createMany({
      data: inputs as Prisma.payroll_cohort_inputsCreateManyInput[],
    });
  }
}

async function writeCalculation(
  db: PayrollDb,
  next: StoredPayrollRun,
  prevRows: PayrollRunRows | null,
  prev: StoredPayrollRun | null,
  actorId: string,
  audit: PayrollAuditEntry[],
): Promise<string | null> {
  const before = prev?.calculation ?? null;
  const known = prevRows?.calculation?.id ?? null;
  if (!next.calculation) {
    if (before) throw payrollStoreIntegrity();
    return known;
  }
  if (before && before.contentDigest === next.calculation.contentDigest) {
    return known;
  }
  const c = next.calculation;
  const scope = {
    tenant_id: next.tenantId,
    organization_id: next.organizationId,
  };
  const ruleSetId = prevRows?.run.rule_set_id ?? null;
  if (!ruleSetId) throw payrollStoreIntegrity();
  const created = await db.payroll_calculations.create({
    data: {
      ...scope,
      run_id: next.id,
      version: (prevRows?.calculationCount ?? 0) + 1,
      content_digest: c.contentDigest,
      cohort_digest: c.cohortDigest,
      cohort_version: c.cohortVersion,
      rule_set_id: ruleSetId,
      rule_set_ref: c.ruleSetId,
      provenance_ref: c.provenanceRef,
      currency: c.currency,
      minor_units: c.policy.minorUnits,
      rounding_mode: c.policy.roundingMode,
      effective_from: dateOnly(c.policy.effectiveFrom),
      effective_to: c.policy.effectiveTo
        ? dateOnly(c.policy.effectiveTo)
        : null,
      created_by: actorId,
    },
  });
  await db.payroll_lines.createMany({
    data: c.lines.map((l, ordinal) => {
      const amount = exactNumeric(l.amount);
      if (amount === null) throw payrollStoreIntegrity();
      return {
        ...scope,
        calculation_id: created.id,
        ordinal,
        employee_id: l.employeeId,
        kind: l.kind,
        amount,
        amount_text: l.amount,
        currency: l.currency,
        rule_id: l.ruleId,
        source_ref: l.sourceRef,
      };
    }),
  });
  audit.push({
    action: 'payroll.calculation.recorded',
    details: { contentDigest: c.contentDigest, lineCount: c.lines.length },
  });
  return created.id;
}

const approvalKey = (a: StoredPayrollRun['approvals'][number]) =>
  [a.approverId, a.calculationDigest, a.cohortDigest, a.runVersion].join('|');

async function writeApprovals(
  db: PayrollDb,
  next: StoredPayrollRun,
  prevRows: PayrollRunRows | null,
  prev: StoredPayrollRun | null,
  audit: PayrollAuditEntry[],
): Promise<void> {
  const before = prev?.approvals ?? [];
  if (before.length > next.approvals.length) throw payrollStoreIntegrity();
  const scope = {
    tenant_id: next.tenantId,
    organization_id: next.organizationId,
  };
  const separation =
    prevRows?.run.separation_required ?? next.separationRequired ?? true;
  for (const [index, approval] of next.approvals.entries()) {
    const old = before[index];
    if (old) {
      if (approvalKey(old) !== approvalKey(approval)) {
        throw payrollStoreIntegrity();
      }
      if (old.status === approval.status) continue;
      if (old.status !== 'APPROVED' || approval.status !== 'INVALIDATED') {
        throw payrollStoreIntegrity();
      }
      const id = prevRows?.approvals[index]?.id;
      if (!id) throw payrollStoreIntegrity();
      // FR-002: invalidation is a new fact; the approval row is never edited.
      await db.payroll_approval_invalidations.create({
        data: {
          ...scope,
          approval_id: id,
          run_id: next.id,
          reason: approval.invalidatedReason ?? 'SOURCE_CHANGED',
        },
      });
      audit.push({
        action: 'payroll.approval.invalidated',
        details: {
          approverId: approval.approverId,
          calculationDigest: approval.calculationDigest,
        },
      });
      continue;
    }
    if (approval.status !== 'APPROVED') throw payrollStoreIntegrity();
    await db.payroll_approvals.create({
      data: {
        ...scope,
        run_id: next.id,
        run_version: approval.runVersion,
        ordinal: index,
        approver_id: approval.approverId,
        preparer_id: next.preparerId,
        separation_required: separation,
        cohort_digest: approval.cohortDigest,
        calculation_digest: approval.calculationDigest,
        approved_at: new Date(approval.approvedAt),
      },
    });
    audit.push({
      action: 'payroll.approval.recorded',
      details: {
        approverId: approval.approverId,
        cohortDigest: approval.cohortDigest,
        calculationDigest: approval.calculationDigest,
      },
    });
  }
}

async function writeExports(
  db: PayrollDb,
  next: StoredPayrollRun,
  prev: StoredPayrollRun | null,
  actorId: string,
  vault: PayrollPayeeVault,
  audit: PayrollAuditEntry[],
): Promise<void> {
  const before = prev?.exports ?? [];
  if (before.length > next.exports.length) throw payrollStoreIntegrity();
  for (const [index, record] of next.exports.entries()) {
    const old = before[index];
    if (old) {
      if (old.exportId !== record.exportId) throw payrollStoreIntegrity();
      continue;
    }
    await db.payroll_exports.create({
      data: {
        tenant_id: next.tenantId,
        organization_id: next.organizationId,
        id: record.exportId,
        run_id: next.id,
        run_version: record.runVersion,
        ordinal: index,
        intent_id: record.intentId ?? null,
        purpose: record.purpose,
        currency: record.currency,
        employee_count: record.employeeCount,
        content_digest: record.contentDigest,
        // FR-027: bank-file bytes hold per-person pay, so they are sealed at rest.
        sealed_content: vault.seal(record.bytes),
        file_ref: null,
        created_by: record.createdBy ?? actorId,
      },
    });
    audit.push({
      action: 'payroll.export.generated',
      details: {
        exportId: record.exportId,
        contentDigest: record.contentDigest,
        employeeCount: record.employeeCount,
      },
    });
  }
}
