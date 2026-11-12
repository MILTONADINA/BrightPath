import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildLegacyInventoryReceipt,
  CLIENT_ROLES,
  legacyColumnGauge,
  type ColumnPrivilegeFact,
  type LegacyColumnFact,
  type LegacyCredentialColumn,
} from './legacy-credential.helper';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { assertCustodyOperator } from './session-custody-operator.helper';
import { setLegacyColumnsPresent } from './session-custody-metrics.helper';
import { SESSION_CUSTODY_CAPABILITIES } from '../capabilities/session-custody.capabilities';

const CAP = SESSION_CUSTODY_CAPABILITIES.LEGACY_INVENTORY_RUN;

export const LEGACY_INVENTORY_CLAIM = 'LEGACY_CREDENTIAL_INVENTORY';

/**
 * BPA-SESSION-CUSTODY - operator-run redacted inventory (FR-007, US-34.3).
 *
 * Runbook entry point ("Redacted legacy credential inventory"); NOT exposed as
 * an HTTP route (spec API Requirements). Every query is static SQL that returns
 * only presence booleans, privilege facts and counts; no statement selects a
 * column value, so a value never leaves the database process. Re-running with
 * the same run id converges on one receipt row.
 *
 * The operator's authority is rechecked live at every step boundary (start,
 * count, record); a revoked operator stops the run at the next boundary and
 * nothing further is written. The receipt and its LEGACY_INVENTORY_RUN audit
 * event (actor, digest, counts and the threat assessment, never a value)
 * commit in one transaction; the legacy_credential_columns_present gauge is
 * set from the same facts.
 */
@Injectable()
export class LegacyCredentialInventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: CustodyEvidenceReceiptService,
  ) {}

  async run(input: {
    operatorId: string;
    runId?: string;
    canaries?: readonly string[];
  }) {
    const runId = input.runId ?? randomUUID();
    const recheck = (step: string) =>
      assertCustodyOperator(this.prisma, input.operatorId, CAP, step);
    await recheck('inventory.start');
    const present = await this.prisma.$queryRaw<Array<{ column_name: string }>>`
      SELECT column_name::text AS column_name
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name IN ('password_hash', 'two_factor_secret')`;
    const presentSet = new Set(present.map((r) => r.column_name));
    const privileges = await this.prisma.$queryRaw<
      Array<{ column_name: string; grantee: string; privilege_type: string }>
    >`
      SELECT column_name::text AS column_name, grantee::text AS grantee,
             privilege_type::text AS privilege_type
      FROM information_schema.column_privileges
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name IN ('password_hash', 'two_factor_secret')`;
    const rls = await this.prisma.$queryRaw<Array<{ enabled: boolean }>>`
      SELECT relrowsecurity AS enabled FROM pg_class
      WHERE oid = 'public.users'::regclass`;
    await recheck('inventory.count');
    const facts: LegacyColumnFact[] = [];
    for (const column of ['password_hash', 'two_factor_secret'] as const) {
      const isPresent = presentSet.has(column);
      facts.push({
        column,
        present: isPresent,
        nonNullCount: isPresent ? await this.count(column) : null,
        privileges: privileges
          .filter((p) => p.column_name === column)
          .map(
            (p): ColumnPrivilegeFact => ({
              grantee: p.grantee,
              privilege: p.privilege_type,
            }),
          ),
      });
    }
    const { receipt, digest } = buildLegacyInventoryReceipt({
      runId,
      now: new Date(),
      tableRlsEnabled: rls[0]?.enabled === true,
      facts,
      canaries: input.canaries,
    });
    setLegacyColumnsPresent(legacyColumnGauge(facts));
    await recheck('inventory.record');
    const row = await this.receipts.record(
      {
        runId,
        claim: LEGACY_INVENTORY_CLAIM,
        status: 'RECORDED',
        evidenceIds: [],
        evidenceDigest: digest,
      },
      {
        eventType: 'LEGACY_INVENTORY_RUN',
        actorId: input.operatorId,
        facts: {
          columns_present: receipt.columns.filter((c) => c.present).length,
          non_null_total: receipt.columns.reduce(
            (n, c) => n + (c.non_null_count ?? 0),
            0,
          ),
          table_rls_enabled: receipt.table_rls_enabled,
          threat_assessment: receipt.threat.assessment,
          client_reachable_columns: [...receipt.threat.client_reachable_columns],
          client_roles_checked: [...CLIENT_ROLES],
          rls_bypass_roles: [...receipt.threat.rls_bypass_roles],
        },
      },
    );
    return { receipt, digest, receiptId: row.id };
  }

  /** Static per-column count; only reached when the column is present. */
  private count(column: LegacyCredentialColumn): Promise<number> {
    return countLegacyCredentialColumn(this.prisma, column);
  }
}

/**
 * FR-007/FR-009: the only static non-null count over a retired column. Other
 * inventories (feature 05 credential-material) delegate here instead of naming
 * the retired fields themselves. Never selects a value.
 */
export async function countLegacyCredentialColumn(
  db: Pick<PrismaService, '$queryRaw'>,
  column: LegacyCredentialColumn,
): Promise<number> {
  const rows =
    column === 'password_hash'
      ? await db.$queryRaw<Array<{ n: bigint | number }>>`
          SELECT count(*)::int AS n FROM public.users WHERE password_hash IS NOT NULL`
      : await db.$queryRaw<Array<{ n: bigint | number }>>`
          SELECT count(*)::int AS n FROM public.users WHERE two_factor_secret IS NOT NULL`;
  return Number(rows[0]?.n ?? 0);
}
