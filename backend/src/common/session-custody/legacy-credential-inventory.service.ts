import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildLegacyInventoryReceipt,
  type ColumnPrivilegeFact,
  type LegacyColumnFact,
  type LegacyCredentialColumn,
} from './legacy-credential.helper';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';

export const LEGACY_INVENTORY_CLAIM = 'LEGACY_CREDENTIAL_INVENTORY';

/**
 * BPA-SESSION-CUSTODY - operator-run redacted inventory (FR-007, US-34.3).
 *
 * Runbook entry point ("Redacted legacy credential inventory"); NOT exposed as
 * an HTTP route (spec API Requirements). Every query is static SQL that returns
 * only presence booleans, privilege facts and counts; no statement selects a
 * column value, so a value never leaves the database process. Re-running with
 * the same run id converges on one receipt row.
 */
@Injectable()
export class LegacyCredentialInventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: CustodyEvidenceReceiptService,
  ) {}

  async run(input: { runId?: string; canaries?: readonly string[] } = {}) {
    const runId = input.runId ?? randomUUID();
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
    const row = await this.receipts.record({
      runId,
      claim: LEGACY_INVENTORY_CLAIM,
      status: 'RECORDED',
      evidenceIds: [],
      evidenceDigest: digest,
    });
    return { receipt, digest, receiptId: row.id };
  }

  /** Static per-column count; only reached when the column is present. */
  private async count(column: LegacyCredentialColumn): Promise<number> {
    const rows =
      column === 'password_hash'
        ? await this.prisma.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM public.users WHERE password_hash IS NOT NULL`
        : await this.prisma.$queryRaw<Array<{ n: bigint }>>`
            SELECT count(*) AS n FROM public.users WHERE two_factor_secret IS NOT NULL`;
    return Number(rows[0]?.n ?? 0);
  }
}
