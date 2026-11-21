import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateContractOverrideDto,
  UpdateContractOverrideDto,
} from './dto/misc-admin.dto';

type OverrideRow = {
  id: string;
  tenant_id: string;
  override_type: string;
  new_value: Prisma.JsonValue;
  expiry_date: Date | null;
  approved_by: string | null;
  created_at: Date | null;
  updated_at: Date | null;
};

/**
 * Per-tenant feature/limit overrides (contract_overrides). This is a
 * cross-tenant PLATFORM_ADMIN surface: the target tenant comes from the request
 * (dto.tenant_id on create, the declared tenantId target on update/remove), NOT
 * from the caller's profile, so a platform admin can manage overrides for any
 * paying customer. Backend Prisma bypasses RLS, so every by-id read/write is
 * predicated on `{ id, tenant_id }`: an id that belongs to another tenant is a
 * 404, never a 403. Authorization is enforced by @Roles(PLATFORM_ADMIN) on the
 * controller. The Prisma model has no soft-delete column, so removal is a hard
 * delete.
 */
@Injectable()
export class MiscContractOverridesService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertTenantExists(tenantId: string): Promise<void> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant) {
      throw new NotFoundException('Target tenant not found');
    }
  }

  private present(row: OverrideRow) {
    const v = (row.new_value ?? {}) as Record<string, unknown>;
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      feature_key: row.override_type,
      override_value: (v.override_value as number | null) ?? null,
      is_enabled: (v.is_enabled as boolean) ?? true,
      reason: (v.reason as string | null) ?? null,
      created_by: row.approved_by,
      expires_at: row.expiry_date?.toISOString() ?? null,
      created_at: row.created_at?.toISOString() ?? new Date().toISOString(),
      updated_at: row.updated_at?.toISOString() ?? new Date().toISOString(),
    };
  }

  async list(tenantId?: string) {
    const where: Prisma.contract_overridesWhereInput = tenantId
      ? { tenant_id: tenantId }
      : {};
    const rows = await this.prisma.contract_overrides.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 200,
    });
    return rows.map((r) => this.present(r));
  }

  async create(userId: string, dto: CreateContractOverrideDto) {
    await this.assertTenantExists(dto.tenant_id);
    const row = await this.prisma.contract_overrides.create({
      data: {
        tenant_id: dto.tenant_id,
        // Platform administrators need not be staff of the customer tenant.
        // approved_by is the profile-backed actor; staff_id is intentionally
        // null instead of writing an auth UUID into the staff(id) foreign key.
        staff_id: null,
        override_type: dto.feature_key,
        new_value: {
          feature_key: dto.feature_key,
          is_enabled: dto.is_enabled,
          override_value: dto.override_value ?? null,
          reason: dto.reason ?? null,
        },
        expiry_date: dto.expires_at ? new Date(dto.expires_at) : null,
        approved_by: userId,
      },
    });
    return this.present(row);
  }

  async update(
    _userId: string,
    id: string,
    tenantId: string,
    dto: UpdateContractOverrideDto,
  ) {
    const existing = await this.prisma.contract_overrides.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Contract override not found');
    }
    const prev = (existing.new_value ?? {}) as Record<string, unknown>;
    const merged = {
      feature_key:
        dto.feature_key ??
        (prev.feature_key as string) ??
        existing.override_type,
      is_enabled: dto.is_enabled ?? (prev.is_enabled as boolean) ?? true,
      override_value:
        dto.override_value !== undefined
          ? dto.override_value
          : ((prev.override_value as number | null) ?? null),
      reason:
        dto.reason !== undefined
          ? dto.reason
          : ((prev.reason as string | null) ?? null),
    };
    const row = await this.prisma.contract_overrides.update({
      where: { id, tenant_id: tenantId },
      data: {
        override_type: dto.feature_key ?? existing.override_type,
        new_value: merged,
        ...(dto.expires_at !== undefined
          ? { expiry_date: dto.expires_at ? new Date(dto.expires_at) : null }
          : {}),
        updated_at: new Date(),
      },
    });
    return this.present(row);
  }

  async remove(_userId: string, id: string, tenantId: string) {
    const existing = await this.prisma.contract_overrides.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Contract override not found');
    }
    await this.prisma.contract_overrides.delete({
      where: { id, tenant_id: tenantId },
    });
    return { success: true };
  }
}
