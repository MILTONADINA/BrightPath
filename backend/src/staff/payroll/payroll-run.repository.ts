import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  payrollCursorArgs,
  payrollIdCursor,
  payrollPkCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';
import { mapPayrollUniqueViolation } from './payroll-errors';
import type { PayrollPayeeVault } from './payroll-payee-vault';
import { holdPayrollPeriod, readOverlappingRuns } from './payroll-period';
import type { PayrollReadScope, StoredPayrollRun } from './payroll-run-context';
import {
  hydrateRun,
  loadRunRows,
  type PayrollAuditEntry,
  type PayrollDb,
} from './payroll-run-hydrate.helper';
import { writeRunState } from './payroll-run-persist.helper';
import { resolvePayrollMembers } from './payroll-staff-scope.helper';

/** One row of the runs list: identity, state and digests; no money, no payee data. */
export interface PayrollRunListRow {
  runId: string;
  organizationId: string;
  periodStart: string;
  periodEnd: string;
  version: number;
  parentRunId: string | null;
  status: string;
  cohortDigest: string;
  calculationDigest: string | null;
  memberCount: number;
  currency: string;
  seq: bigint;
}

/** A check the writing transaction makes before it records anything. */
export type PayrollWriteCheck = (tx: Prisma.TransactionClient) => Promise<void>;

/**
 * Prisma-backed payroll run repository. The backend connects as service_role,
 * which bypasses RLS, so every query below names tenant_id and the leaf
 * organization_id (a list of explicit leaves, never a wildcard). A run fact and
 * its audit receipt are written in one interactive transaction.
 */
export class PayrollRunRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: PayrollPayeeVault,
  ) {}

  /**
   * Resolve database identity before any cohort digest or source comparison.
   * A run passed as the scope is the predecessor of the version being built:
   * its members are already frozen (D29-NOPAYEE-002, 003).
   */
  resolveMembers<T extends { employeeId: string }>(
    scope: {
      tenantId: string;
      organizationId: string;
      members?: readonly { employeeId: string; userId?: string | null }[];
    },
    members: T[],
  ): Promise<T[]> {
    const frozen = new Map(
      (scope.members ?? []).map((m) => [m.employeeId, m.userId ?? null]),
    );
    return resolvePayrollMembers(this.prisma, scope, members, frozen);
  }

  async find(
    scope: PayrollReadScope,
    runId: string,
  ): Promise<StoredPayrollRun | null> {
    const located = await this.prisma.payroll_runs.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: { in: [...scope.organizationIds] },
        id: runId,
      },
      select: { organization_id: true },
    });
    if (!located) return null;
    const rows = await loadRunRows(
      this.prisma,
      { tenantId: scope.tenantId, organizationId: located.organization_id },
      runId,
    );
    return rows ? hydrateRun(rows, this.vault) : null;
  }

  /** The other runs of the school whose period touches the run's period. */
  overlappingRuns(run: StoredPayrollRun) {
    return readOverlappingRuns(this.prisma, run);
  }

  /** Whether any instruction of the school already took this return id. */
  async hasReturn(run: StoredPayrollRun, returnId: string): Promise<boolean> {
    const fact = await this.prisma.payroll_instruction_facts.findFirst({
      where: {
        tenant_id: run.tenantId,
        organization_id: run.organizationId,
        fact_id: returnId,
        kind: 'RETURN',
      },
      select: { fact_id: true },
    });
    return fact !== null;
  }

  /** Append each run's new facts; all runs commit together or not at all. */
  async save(
    runs: StoredPayrollRun[],
    actorId: string,
    authorize?: PayrollWriteCheck,
  ): Promise<StoredPayrollRun[]> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await authorize?.(tx);
        const saved: StoredPayrollRun[] = [];
        for (const run of runs) {
          const scope = {
            tenantId: run.tenantId,
            organizationId: run.organizationId,
          };
          const prevRows = await loadRunRows(tx, scope, run.id);
          if (!prevRows) await holdPayrollPeriod(tx, run);
          const prev = prevRows ? hydrateRun(prevRows, this.vault) : null;
          const { revision, audit } = await writeRunState(
            tx,
            run,
            prevRows,
            prev,
            actorId,
            this.vault,
          );
          await writeAudit(tx, run, actorId, audit);
          saved.push({ ...run, revision });
        }
        return saved;
      });
    } catch (error) {
      throw mapPayrollUniqueViolation(error);
    }
  }

  /**
   * Receipt for a sensitive read (export retrieval, payslip read). It is
   * awaited before disclosure, so a read whose receipt cannot be retained
   * fails closed.
   */
  recordRead(
    run: PayrollAuditTarget,
    actorId: string,
    entry: PayrollAuditEntry,
  ): Promise<void> {
    return writeAudit(this.prisma, run, actorId, [entry]);
  }

  /**
   * `${runId}|${calculationDigest}` for every approval still current (never
   * invalidated) on the given runs: an approved-runs-only filter for payslip
   * lists that does not open any document.
   */
  async currentApprovalKeys(
    scope: PayrollReadScope,
    runIds: readonly string[],
  ): Promise<Set<string>> {
    if (runIds.length === 0) return new Set();
    const where = {
      tenant_id: scope.tenantId,
      organization_id: { in: [...scope.organizationIds] },
      run_id: { in: [...runIds] },
    };
    const [approvals, invalidations] = await Promise.all([
      readAllPayrollRows(
        'payroll approvals',
        (take, c) =>
          this.prisma.payroll_approvals.findMany({
            where,
            orderBy: { id: 'asc' },
            take,
            ...payrollCursorArgs(c),
          }),
        payrollIdCursor,
      ),
      readAllPayrollRows(
        'payroll approval invalidations',
        (take, c) =>
          this.prisma.payroll_approval_invalidations.findMany({
            where,
            orderBy: [{ organization_id: 'asc' }, { approval_id: 'asc' }],
            take,
            ...payrollCursorArgs(c),
          }),
        payrollPkCursor(['tenant_id', 'organization_id', 'approval_id']),
      ),
    ]);
    const revoked = new Set(invalidations.map((i) => i.approval_id));
    return new Set(
      approvals
        .filter((a) => !revoked.has(a.id))
        .map((a) => `${a.run_id}|${a.calculation_digest}`),
    );
  }

  /** Keyset page of runs (newest first) inside explicit leaf schools. */
  async listRuns(
    scope: PayrollReadScope,
    page: { before: bigint | null; limit: number },
  ): Promise<PayrollRunListRow[]> {
    const rows = await this.prisma.payroll_runs.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: { in: [...scope.organizationIds] },
        ...(page.before !== null ? { seq: { lt: page.before } } : {}),
      },
      orderBy: { seq: 'desc' },
      take: page.limit,
    });
    if (rows.length === 0) return [];
    const calculations = await readAllPayrollRows(
      'payroll calculations',
      (take, c) =>
        this.prisma.payroll_calculations.findMany({
          where: {
            tenant_id: scope.tenantId,
            organization_id: { in: [...scope.organizationIds] },
            run_id: { in: rows.map((r) => r.id) },
          },
          orderBy: [{ version: 'asc' }, { id: 'asc' }],
          select: { id: true, run_id: true, content_digest: true },
          take,
          ...payrollCursorArgs(c),
        }),
      payrollIdCursor,
    );
    const latest = new Map<string, string>();
    for (const c of calculations) latest.set(c.run_id, c.content_digest);
    return rows.map((r) => ({
      runId: r.id,
      organizationId: r.organization_id,
      periodStart: r.period_start.toISOString().slice(0, 10),
      periodEnd: r.period_end.toISOString().slice(0, 10),
      version: r.version,
      parentRunId: r.parent_run_id ?? null,
      status: r.status,
      cohortDigest: r.cohort_digest,
      calculationDigest: latest.get(r.id) ?? null,
      memberCount: r.member_count,
      currency: r.currency,
      seq: BigInt(r.seq),
    }));
  }
}

/** The run an audit receipt is about. */
export type PayrollAuditTarget = Pick<
  StoredPayrollRun,
  'id' | 'tenantId' | 'organizationId'
>;

/** Audit receipts carry identifiers and digests only, never amounts or payee data. */
async function writeAudit(
  db: PayrollDb,
  run: PayrollAuditTarget,
  actorId: string,
  entries: PayrollAuditEntry[],
): Promise<void> {
  for (const entry of entries) {
    await db.audit_logs.create({
      data: {
        tenant_id: run.tenantId,
        school_id: run.organizationId,
        user_id: null,
        action: entry.action,
        resource_type: 'payroll_run',
        resource_id: run.id,
        status: 'SUCCESS',
        changes: { actorPrincipalId: actorId, ...entry.details },
      },
    });
  }
}
