import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetCapability } from './asset-capability.helper';
import {
  checkDisposalRestore,
  type DisposedVerifyMismatch,
} from './asset-disposal-restore-check.helper';
import {
  compareProjection,
  RECONCILE_MAX_ITEMS,
  RECONCILE_PAGE_SIZE,
  readProjectionPage,
  readReconcileScopes,
  readTenantScopes,
  type ReconcileScope,
} from './asset-stock-reconciliation.helper';
import {
  recordProjectionRebuildSeconds,
  recordStockEquationMismatch,
} from './asset-stock-signals.helper';

export interface StockReconciliationResult {
  operation_id: string;
  items_checked: number;
  mismatches: number;
  seconds: number;
  /** False when the run stopped at RECONCILE_MAX_ITEMS before finishing. */
  complete: boolean;
  /** FR-012: completed disposals the current asset row contradicts. */
  disposed_verify?: DisposedVerifyMismatch[];
}

interface Tally {
  operationId: string;
  checked: number;
  mismatches: number;
}

/**
 * FR-009/FR-011 reconciliation job. For every store item it recomputes the
 * projection (signed ON_HAND ledger sum) and compares it with the stored
 * `current_quantity`. Any difference emits `stock_equation_mismatch` (page on
 * any; runbook "Stock projection mismatch"). The job only detects: it never
 * rewrites a mismatched projection, because the runbook requires the item's
 * movements to be frozen, the ledger replayed and an authorized correction
 * appended. The run duration is recorded as `projection_rebuild_seconds`.
 */
@Injectable()
export class AssetStockReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Internal job entry: every (tenant, school leaf) pair, bounded. */
  async reconcileAll(): Promise<StockReconciliationResult> {
    return this.run(async (tally) => {
      let after: ReconcileScope | null = null;
      for (;;) {
        const scopes = await readReconcileScopes(this.prisma, after);
        for (const scope of scopes) {
          if (!(await this.reconcileScope(scope, tally))) return false;
        }
        if (scopes.length < RECONCILE_PAGE_SIZE) return true;
        after = scopes[scopes.length - 1];
      }
    });
  }

  /**
   * Admin trigger: only the caller's tenant and the school leaves in which
   * they hold `asset.stock.projection.reconcile` (deny-by-default grant).
   */
  async reconcileForActor(userId: string): Promise<StockReconciliationResult> {
    const ctx = await resolveAssetCapability(
      this.prisma,
      userId,
      'asset.stock.projection.reconcile',
    );
    const orgIds = ctx.scope.tenantWide ? null : ctx.scope.organizationIds;
    const result = await this.run(async (tally) => {
      const scopes = await readTenantScopes(this.prisma, ctx.tenantId, orgIds);
      for (const scope of scopes) {
        if (!(await this.reconcileScope(scope, tally))) return false;
      }
      return scopes.length < RECONCILE_PAGE_SIZE;
    });
    // Read-only: a resurrected disposed asset is flagged, never made available.
    const restore = await checkDisposalRestore(
      this.prisma,
      ctx.tenantId,
      orgIds,
    );
    return {
      ...result,
      complete: result.complete && restore.complete,
      disposed_verify: restore.mismatches,
    };
  }

  private async run(
    work: (tally: Tally) => Promise<boolean>,
  ): Promise<StockReconciliationResult> {
    const tally: Tally = {
      operationId: randomUUID(),
      checked: 0,
      mismatches: 0,
    };
    const started = process.hrtime.bigint();
    const complete = await work(tally);
    const seconds = Number(process.hrtime.bigint() - started) / 1e9; // justified: elapsed nanoseconds to seconds for a duration metric, never money.
    recordProjectionRebuildSeconds(
      tally.operationId,
      seconds,
      tally.checked,
      tally.mismatches,
    );
    return {
      operation_id: tally.operationId,
      items_checked: tally.checked,
      mismatches: tally.mismatches,
      seconds,
      complete,
    };
  }

  /** Returns false when the item ceiling stopped the scan of this scope. */
  private async reconcileScope(
    scope: ReconcileScope,
    tally: Tally,
  ): Promise<boolean> {
    let afterId: string | null = null;
    for (;;) {
      if (tally.checked >= RECONCILE_MAX_ITEMS) return false;
      const rows = await readProjectionPage(
        this.prisma,
        scope.tenant_id,
        scope.organization_id,
        afterId,
      );
      for (const row of rows) {
        tally.checked += 1;
        const direction = compareProjection(row);
        if (direction) {
          tally.mismatches += 1;
          recordStockEquationMismatch(tally.operationId, row.id, direction);
        }
      }
      if (rows.length < RECONCILE_PAGE_SIZE) return true;
      afterId = rows[rows.length - 1].id;
    }
  }
}
