import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  intentDigest,
  requireScopeSchool,
  resolveJourneyScope,
  scopeWhere,
  writeJourneyAudit,
  type JourneyScope,
} from './asj-context.helper';
import { isUniqueViolation } from './asj-handover.helper';
import { missingActivationInputs } from './asj-class-activation.helper';
import {
  assertScanBatchBounds,
  duplicateDecision,
  precheckItem,
  revalidateItem,
  SCAN_AUDIT,
  type ItemDecision,
  type ScanItem,
} from './asj-scan-intents.helper';
import type { AssetJourneyScanBatchDto } from './dto/asj-scan.dto';

/** FR-013 / US-58.6: typed offline scan intents with per-item results. */
@Injectable()
export class AssetJourneyScanIntentsService {
  constructor(private readonly prisma: PrismaService) {}

  async ingest(actorId: string, dto: AssetJourneyScanBatchDto) {
    assertScanBatchBounds(dto, dto.items?.length ?? 0);
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.scan.capture',
      dto.organizationId,
    );
    await requireScopeSchool(this.prisma, scope);
    const results: Array<ItemDecision & { deviceSequence: number }> = [];
    // Items are independent: an unsupported or conflicting item never blocks the rest.
    for (const item of dto.items) {
      const decision =
        precheckItem(item, actorId) ?? (await this.processItem(scope, item));
      results.push({ ...decision, deviceSequence: item.deviceSequence });
    }
    return { results };
  }

  private async processItem(
    scope: JourneyScope,
    item: ScanItem,
  ): Promise<ItemDecision> {
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...item });
    const existing = await this.prisma.asset_scan_intents.findFirst({
      where: {
        tenant_id: scope.tenantId,
        device_id: item.deviceId,
        device_sequence: BigInt(item.deviceSequence),
      },
      select: { request_digest: true },
    });
    if (existing) return duplicateDecision(existing.request_digest, digest);
    const matches = await this.prisma.assets.findMany({
      where: {
        ...where,
        ...(item.assetId
          ? { id: item.assetId }
          : {
              OR: [
                { barcode: item.identityHint },
                { asset_code: item.identityHint },
              ],
            }),
      },
      select: {
        id: true,
        custody_version: true,
        status: true,
        barcode: true,
        asset_category_id: true,
      },
      take: 2,
    });
    let scannerEnabled = false;
    if (matches.length === 1) {
      const inputs = await this.prisma.asset_class_activation_inputs.findFirst({
        where: { ...where, asset_category_id: matches[0].asset_category_id },
        orderBy: { version: 'desc' },
      });
      scannerEnabled =
        missingActivationInputs(inputs).length === 0 &&
        inputs?.scanner_available === true;
    }
    const decision = revalidateItem(item, matches, scannerEnabled);
    try {
      await this.prisma.$transaction(async (tx) => {
        const intent = await tx.asset_scan_intents.create({
          data: {
            ...where,
            device_id: item.deviceId,
            device_sequence: BigInt(item.deviceSequence),
            principal_id: scope.actorId,
            asset_id: matches.length === 1 ? matches[0].id : null,
            identity_hint: item.identityHint,
            base_version: item.baseVersion,
            quantity: new Prisma.Decimal(item.quantity),
            unit: item.unit,
            captured_at: new Date(item.capturedAt),
            request_digest: digest,
          },
        });
        await tx.asset_scan_results.create({
          data: {
            ...where,
            scan_intent_id: intent.id,
            result: decision.result,
            reason: decision.reason,
            current_version: decision.currentVersion ?? null,
          },
        });
        await writeJourneyAudit(
          tx,
          scope,
          SCAN_AUDIT[decision.result],
          'asset_scan_intent',
          intent.id,
          {
            result: decision.result,
          },
        );
      });
    } catch (error) {
      // A concurrent replay of the same (device, sequence) won the insert.
      if (isUniqueViolation(error)) {
        const winner = await this.prisma.asset_scan_intents.findFirst({
          where: {
            tenant_id: scope.tenantId,
            device_id: item.deviceId,
            device_sequence: BigInt(item.deviceSequence),
          },
          select: { request_digest: true },
        });
        if (winner) return duplicateDecision(winner.request_digest, digest);
      }
      throw error;
    }
    return decision;
  }
}
