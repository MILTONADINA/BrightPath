import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import {
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  assertCanCreateHousehold,
  assertHouseholdCovered,
  listHouseholdsForScope,
  type HouseholdRow,
} from './finance-household-scope.helper';
import { financeForbidden } from './finance-refusal';

/**
 * Fee households CRUD. The portal's Household shape differs from the DB columns
 * (primary_contact_phone/email/address ↔ primary_phone/billing_email/
 * primary_address) so both directions are mapped here. Tenant from the JWT.
 */
@Injectable()
export class FinanceHouseholdsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private toDto(h: HouseholdRow) {
    return {
      id: h.id,
      tenant_id: h.tenant_id,
      name: h.name ?? '',
      primary_contact_name: null,
      primary_contact_phone: h.primary_phone ?? undefined,
      primary_contact_email: h.billing_email ?? undefined,
      address: h.primary_address ?? undefined,
      created_at: h.created_at,
    };
  }

  private toRow(dto: CreateHouseholdDto | UpdateHouseholdDto) {
    const row: Record<string, unknown> = {};
    if (dto.name !== undefined) row.name = dto.name;
    if (dto.primary_contact_phone !== undefined)
      row.primary_phone = dto.primary_contact_phone;
    if (dto.primary_contact_email !== undefined)
      row.billing_email = dto.primary_contact_email;
    if (dto.address !== undefined) row.primary_address = dto.address;
    return row;
  }

  async list(
    userId: string,
    query: PaginationQueryDto = {},
    organizationScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
    const { rows, total } = await listHouseholdsForScope(
      this.prisma,
      t,
      organizationScope,
      limit,
      decodeCreatedAtCursor(query.after),
    );
    return toCursorPage(
      rows.map((r) => this.toDto(r)),
      limit,
      total,
    );
  }

  async create(
    userId: string,
    dto: CreateHouseholdDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    assertCanCreateHousehold(organizationScope);
    const row = await this.prisma.households.create({
      data: { tenant_id: t, ...this.toRow(dto) },
    });
    return this.toDto(row);
  }

  async update(
    userId: string,
    id: string,
    dto: UpdateHouseholdDto,
    organizationScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    const row = await this.prisma.$transaction(async (tx) => {
      await assertHouseholdCovered(tx, t, id, organizationScope);
      const { count } = await tx.households.updateMany({
        where: { id, tenant_id: t },
        data: { ...this.toRow(dto), updated_at: new Date() },
      });
      if (count === 0) throw new NotFoundException('Household not found');
      return tx.households.findFirst({ where: { id, tenant_id: t } });
    });
    if (!row) throw new NotFoundException('Household not found');
    return this.toDto(row);
  }
}
