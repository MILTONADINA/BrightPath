import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  intentDigest,
  requireScopeSchool,
  resolveJourneyScope,
  scopeWhere,
  writeJourneyAudit,
} from './asj-context.helper';
import {
  assertClassActivatedFor,
  type ClassDependentOperation,
} from './asj-class-activation.helper';
import type { AssetJourneyClassActivationDto } from './dto/asj-reports.dto';

type ActivationReader = Pick<
  Prisma.TransactionClient,
  'asset_class_activation_inputs'
>;

/** Latest input set for a class in a leaf, then the FR-011 gate. */
export async function requireActivatedClass(
  db: ActivationReader,
  where: { tenant_id: string; organization_id: string },
  assetCategoryId: string,
  operation: ClassDependentOperation,
) {
  const row = await db.asset_class_activation_inputs.findFirst({
    where: { ...where, asset_category_id: assetCategoryId },
    orderBy: { version: 'desc' },
  });
  assertClassActivatedFor(row, operation);
  return row!;
}

/** FR-011: records a versioned class activation input set. */
@Injectable()
export class AssetJourneyClassActivationService {
  constructor(private readonly prisma: PrismaService) {}

  async record(actorId: string, dto: AssetJourneyClassActivationDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.class.activate',
      dto.organizationId,
    );
    await requireScopeSchool(this.prisma, scope);
    const where = scopeWhere(scope);
    const digest = intentDigest({ ...dto });
    const replay = await this.prisma.asset_class_activation_inputs.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const category = await this.prisma.asset_categories.findFirst({
      where: { id: dto.assetCategoryId, tenant_id: scope.tenantId },
      select: { id: true },
    });
    if (!category)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    return this.prisma.$transaction(async (tx) => {
      const latest = await tx.asset_class_activation_inputs.findFirst({
        where: { ...where, asset_category_id: dto.assetCategoryId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const row = await tx.asset_class_activation_inputs.create({
        data: {
          ...where,
          asset_category_id: dto.assetCategoryId,
          version: (latest?.version ?? 0) + 1,
          device_network: dto.deviceNetwork,
          part_lead_time_days: dto.partLeadTimeDays,
          maintenance_lead_time_days: dto.maintenanceLeadTimeDays,
          power_environment: dto.powerEnvironment,
          scanner_available: dto.scannerAvailable,
          local_unit: dto.localUnit,
          local_currency: dto.localCurrency,
          procurement_accounting_ref: dto.procurementAccountingRef,
          specialist_safety_ref: dto.specialistSafetyRef,
          recorded_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'asset.class.activation.recorded',
        'asset_category',
        dto.assetCategoryId,
        {
          version: row.version,
        },
      );
      return row;
    });
  }
}
