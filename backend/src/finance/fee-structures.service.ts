import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertFeeStructureFksInTenant } from './fee-structure-fk-guard';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { FinanceUpdateFeeStructureDto } from './dto/update-fee-structure.dto';

@Injectable()
export class FeeStructuresService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, dto: FinanceCreateFeeStructureDto) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    await assertFeeStructureFksInTenant(this.prisma, user.tenant_id, {
      academic_year_id: dto.academic_year_id,
      grade_level_id: dto.grade_level_id,
    });

    // R85 idempotency: a double-submit must not mint a second billable fee for
    // the same (tenant, academic year, grade level, name, category) natural key.
    // Return the prior row instead of inserting a duplicate.
    const existing = await this.prisma.fee_structures.findFirst({
      where: {
        tenant_id: user.tenant_id,
        academic_year_id: dto.academic_year_id,
        grade_level_id: dto.grade_level_id ?? null,
        name: dto.name,
        category: dto.category,
      },
    });
    if (existing) {
      // Already live + active -> true idempotent no-op, return as-is.
      if (existing.is_active && existing.deleted_at == null) return existing;
      // Ghost row from a prior remove() (is_active:false / soft-deleted): the
      // dedup key matched a row that findAll() hides. Returning it unchanged
      // would silently no-op the re-create — the fee never reappears. Instead,
      // reactivate and refresh it so the billing config recovers.
      return this.prisma.fee_structures.update({
        where: { id: existing.id, tenant_id: user.tenant_id },
        data: {
          name: dto.name,
          category: dto.category,
          amount: dto.amount,
          billing_frequency: dto.billing_frequency,
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id ?? null,
          is_mandatory: dto.is_mandatory ?? true,
          is_active: dto.is_active ?? true,
          deleted_at: null,
        },
      });
    }

    // R55-sib: explicit allowlist of the real fee_structures columns (no raw
    // DTO spread). A phantom DTO field now fails tsc here rather than 500ing in
    // Prisma at runtime.
    return this.prisma.fee_structures.create({
      data: {
        tenant_id: user.tenant_id,
        name: dto.name,
        category: dto.category,
        amount: dto.amount,
        billing_frequency: dto.billing_frequency,
        academic_year_id: dto.academic_year_id,
        grade_level_id: dto.grade_level_id ?? null,
        is_mandatory: dto.is_mandatory ?? true,
        is_active: dto.is_active ?? true,
      },
    });
  }

  async findAll(
    userId: string,
    academicYearId?: string,
    gradeLevelId?: string,
  ) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return [];
    }

    // R105: keep all three fee_structures readers identical (financial-fees +
    // finance-invoice-ops both filter deleted_at) — defense-in-depth parity.
    const where: Prisma.fee_structuresWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };

    if (academicYearId) {
      where.academic_year_id = academicYearId;
    }

    if (gradeLevelId) {
      where.OR = [{ grade_level_id: gradeLevelId }, { grade_level_id: null }];
    }

    // Default to active only? Frontend does .eq('is_active', true).
    where.is_active = true;

    return this.prisma.fee_structures.findMany({
      where,
      take: 100,
      orderBy: { created_at: 'desc' },
      include: {
        grade_levels: true,
      },
    });
  }

  async findOne(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      return null;
    }

    return this.prisma.fee_structures.findFirst({
      where: { id, tenant_id: user.tenant_id, deleted_at: null },
      include: {
        grade_levels: true,
      },
    });
  }

  async update(userId: string, id: string, dto: FinanceUpdateFeeStructureDto) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    await assertFeeStructureFksInTenant(this.prisma, user.tenant_id, {
      academic_year_id: dto.academic_year_id,
      grade_level_id: dto.grade_level_id,
    });

    // R55-sib: explicit allowlist of the real fee_structures columns — only set
    // fields actually present in the PATCH. The prior raw `data` write let any
    // phantom DTO field (e.g. the dropped `currency`/`description`) reach Prisma
    // and 500. Drift now fails tsc here.
    const updateData: Prisma.fee_structuresUncheckedUpdateInput = {};
    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.category !== undefined) updateData.category = dto.category;
    if (dto.amount !== undefined) updateData.amount = dto.amount;
    if (dto.billing_frequency !== undefined)
      updateData.billing_frequency = dto.billing_frequency;
    if (dto.is_mandatory !== undefined)
      updateData.is_mandatory = dto.is_mandatory;
    if (dto.is_active !== undefined) updateData.is_active = dto.is_active;
    if (dto.academic_year_id !== undefined)
      updateData.academic_year_id = dto.academic_year_id;
    if (dto.grade_level_id !== undefined)
      updateData.grade_level_id = dto.grade_level_id;

    return this.prisma.fee_structures.update({
      where: { id, tenant_id: user.tenant_id },
      data: updateData,
    });
  }

  async remove(userId: string, id: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }

    return this.prisma.fee_structures.update({
      where: { id, tenant_id: user.tenant_id },
      data: { is_active: false },
    });
  }
}
