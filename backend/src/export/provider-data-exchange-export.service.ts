import { Injectable } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  declareExportCompleteness,
  deriveExportColumns,
} from '../common/graph-provider-data-exchange-policy-helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeCreateExportSnapshotDto } from './dto/provider-data-exchange.dto';
import {
  PROVIDER_DATA_EXCHANGE_EXPORT_POLICY,
  assertSameIntent,
  canonicalJson,
  isUniqueViolation,
  writeExchangeAudit,
} from './provider-data-exchange.helper';
import {
  ExportDenial,
  SNAPSHOT_SELECT,
  checkRecipientForPurpose,
  countExportRows,
  snapshotDigest,
  toSnapshotView,
} from './provider-data-exchange-export.helper';

/**
 * FR-004 / FR-006 / US-74.2: a manual export (CSV, email, upload) is an
 * external disclosure. A snapshot needs the `export.generate` capability, a
 * purpose with an approved column allowlist, a recipient verified for that
 * purpose and unexpired, an explicit irreversibility acknowledgment and an
 * approved expiry. Every refusal records a payload-free denial audit fact. A
 * replayed intent returns the original snapshot, never a second disclosure.
 */
@Injectable()
export class ProviderDataExchangeExportService {
  constructor(private readonly prisma: PrismaService) {}

  async createSnapshot(
    actorId: string,
    tenantId: string,
    roles: string[],
    dto: ProviderDataExchangeCreateExportSnapshotDto,
  ) {
    assertProviderDataExchangeCapability(roles, CAP.EXPORT_GENERATE);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const presented = snapshotDigest(dto);
    const replay = async () => {
      const prior = await this.prisma.export_snapshots.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: SNAPSHOT_SELECT,
      });
      if (!prior) return null;
      assertSameIntent(snapshotDigest(prior), presented);
      return toSnapshotView(prior);
    };
    const replayed = await replay();
    if (replayed) return replayed;

    const deny = async (denial: ExportDenial): Promise<never> => {
      await writeExchangeAudit(this.prisma, {
        tenantId,
        organizationId,
        actorId,
        action: 'export.refused',
        resourceType: 'export_snapshot',
        resourceId: null,
        outcome: 'denied',
        facts: {
          dataset: dto.dataset,
          purpose: dto.purpose,
          recipient_id: dto.recipient_id,
          code: denial.code,
        },
      });
      throw new DomainException(denial.code, denial.message);
    };

    if (dto.acknowledge_irreversible !== true) {
      return deny({
        code: ErrorCode.EXPORT_IRREVERSIBILITY_NOT_ACKNOWLEDGED,
        message:
          'Bytes already delivered cannot be recalled; acknowledge before generating',
      });
    }
    const now = new Date();
    const recipientDenial = await checkRecipientForPurpose(
      this.prisma,
      scope,
      dto.recipient_id,
      dto.purpose,
      now,
    );
    if (recipientDenial) return deny(recipientDenial);

    const columns = deriveExportColumns({
      purpose: dto.purpose,
      allowlistByPurpose:
        PROVIDER_DATA_EXCHANGE_EXPORT_POLICY.allowlistByDataset[dto.dataset],
      requestedColumns: dto.columns ?? [],
    });
    if (!columns.allowed) {
      return deny({ code: columns.code, message: columns.reason });
    }
    const ttl = PROVIDER_DATA_EXCHANGE_EXPORT_POLICY.snapshotTtlMs;
    if (ttl === null) {
      return deny({
        code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
        message: 'No approved snapshot expiry exists (OWNER-EXPORT-001)',
      });
    }
    const { rowCount, totalAvailable } = await countExportRows(
      this.prisma,
      scope,
      dto.dataset,
    );
    const completeness = declareExportCompleteness({
      rowCount,
      totalAvailable,
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.export_snapshots.create({
          data: {
            ...scope,
            intent_id: dto.intent_id,
            dataset: dto.dataset,
            purpose: dto.purpose,
            recipient_id: dto.recipient_id,
            columns: columns.value,
            row_count: completeness.rowCount,
            is_partial: completeness.isPartial,
            partial_reason: completeness.partialReason ?? null,
            expires_at: new Date(now.getTime() + ttl),
            acknowledged_at: now,
            created_by: actorId,
          },
          select: SNAPSHOT_SELECT,
        });
        await writeExchangeAudit(tx, {
          tenantId,
          organizationId,
          actorId,
          action: 'export.generated',
          resourceType: 'export_snapshot',
          resourceId: row.id,
          outcome: 'success',
          facts: {
            dataset: dto.dataset,
            purpose: dto.purpose,
            recipient_id: dto.recipient_id,
            row_count: completeness.rowCount,
            is_partial: completeness.isPartial,
            columns: canonicalJson(columns.value),
          },
        });
        return toSnapshotView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await replay();
      if (!winner) throw error;
      return winner;
    }
  }
}
