import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { createFinanceFeeStructureSerialized } from './fee-structure-create.helper';
import { updateFinanceFeeStructureSerialized } from './fee-structure-update.helper';
import {
  feeStructureReadScopeWhere,
  feeStructureWriteScopeWhere,
} from './fee-structure-organization-scope.helper';
import {
  emptyFeeStructurePage,
  FeeStructurePageRequest,
  listFeeStructurePage,
} from './fee-structure-list.helper';
import { assertFeeStructureGradePair } from './fee-structure-grade-pair.helper';
import { financeForbidden } from './finance-refusal';

@Injectable()
export class FeeStructuresService {
  constructor(private prisma: PrismaService) {}

  private async tenant(userId: string, authorizedTenantId?: string) {
    if (authorizedTenantId) return authorizedTenantId;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  async create(
    userId: string,
    dto: FinanceCreateFeeStructureDto,
    scope?: ActorOrganizationScope,
    authorizedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, authorizedTenantId);
    if (!tenantId) {
      throw financeForbidden('User does not have a tenant assigned');
    }

    return createFinanceFeeStructureSerialized(
      this.prisma,
      tenantId,
      dto,
      scope,
      userId,
    );
  }

  async findAll(
    userId: string,
    academicYearId?: string,
    gradeLevelId?: string,
    page: FeeStructurePageRequest = {},
    scope?: ActorOrganizationScope,
    authorizedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, authorizedTenantId);
    if (!tenantId) {
      return emptyFeeStructurePage(page);
    }

    // R105: keep all three fee_structures readers identical (financial-fees +
    // finance-invoice-ops both filter deleted_at) — defense-in-depth parity.
    const where: Prisma.fee_structuresWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      ...feeStructureReadScopeWhere(scope),
    };

    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    if (gradeLevelId) {
      where.OR = [{ grade_level_id: gradeLevelId }, { grade_level_id: null }];
    }

    // Default to active only? Frontend does .eq('is_active', true).
    where.is_active = true;

    return listFeeStructurePage(this.prisma, where, page);
  }

  async findOne(
    userId: string,
    id: string,
    scope?: ActorOrganizationScope,
    authorizedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, authorizedTenantId);
    if (!tenantId) {
      throw new NotFoundException('Fee structure not found');
    }

    const row = await this.prisma.fee_structures.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...feeStructureReadScopeWhere(scope),
      },
      include: {
        grade_levels: true,
      },
    });
    if (!row) throw new NotFoundException('Fee structure not found');
    assertFeeStructureGradePair(row);
    return row;
  }

  async update(
    userId: string,
    id: string,
    dto: FinanceUpdateFeeStructureDto,
    scope?: ActorOrganizationScope,
    authorizedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, authorizedTenantId);
    if (!tenantId) {
      throw financeForbidden('User does not have a tenant assigned');
    }

    return updateFinanceFeeStructureSerialized(
      this.prisma,
      tenantId,
      id,
      dto,
      scope,
      userId,
    );
  }

  async remove(
    userId: string,
    id: string,
    scope?: ActorOrganizationScope,
    authorizedTenantId?: string,
  ) {
    const tenantId = await this.tenant(userId, authorizedTenantId);
    if (!tenantId) {
      throw financeForbidden('User does not have a tenant assigned');
    }

    return this.prisma.fee_structures.update({
      where: {
        id,
        tenant_id: tenantId,
        AND: [feeStructureWriteScopeWhere(scope)],
      },
      data: { is_active: false },
    });
  }
}
