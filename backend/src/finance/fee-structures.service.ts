import { Injectable, ForbiddenException } from '@nestjs/common';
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

@Injectable()
export class FeeStructuresService {
  constructor(private prisma: PrismaService) {}

  async create(
    userId: string,
    dto: FinanceCreateFeeStructureDto,
    scope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return createFinanceFeeStructureSerialized(
      this.prisma,
      user.tenant_id,
      dto,
      scope,
    );
  }

  async findAll(
    userId: string,
    academicYearId?: string,
    gradeLevelId?: string,
    page: FeeStructurePageRequest = {},
    scope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return emptyFeeStructurePage(page);
    }

    // R105: keep all three fee_structures readers identical (financial-fees +
    // finance-invoice-ops both filter deleted_at) — defense-in-depth parity.
    const where: Prisma.fee_structuresWhereInput = {
      tenant_id: user.tenant_id,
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

  async findOne(userId: string, id: string, scope?: ActorOrganizationScope) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return null;
    }

    return this.prisma.fee_structures.findFirst({
      where: {
        id,
        tenant_id: user.tenant_id,
        deleted_at: null,
        ...feeStructureReadScopeWhere(scope),
      },
      include: {
        grade_levels: true,
      },
    });
  }

  async update(
    userId: string,
    id: string,
    dto: FinanceUpdateFeeStructureDto,
    scope?: ActorOrganizationScope,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return updateFinanceFeeStructureSerialized(
      this.prisma,
      user.tenant_id,
      id,
      dto,
      scope,
    );
  }

  async remove(userId: string, id: string, scope?: ActorOrganizationScope) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return this.prisma.fee_structures.update({
      where: {
        id,
        tenant_id: user.tenant_id,
        AND: [feeStructureWriteScopeWhere(scope)],
      },
      data: { is_active: false },
    });
  }
}
