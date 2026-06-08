import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';

type Row = {
  id: string;
  tenant_id: string;
  name: string | null;
  primary_address: string | null;
  primary_phone: string | null;
  billing_email: string | null;
  created_at: Date | null;
};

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

  private toDto(h: Row) {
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

  async list(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.households.findMany({
      where: { tenant_id: t },
      take: 1000,
      orderBy: { created_at: 'desc' },
    });
    return rows.map((r) => this.toDto(r as Row));
  }

  async create(userId: string, dto: CreateHouseholdDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const row = await this.prisma.households.create({
      data: { tenant_id: t, ...this.toRow(dto) },
    });
    return this.toDto(row);
  }

  async update(userId: string, id: string, dto: UpdateHouseholdDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const { count } = await this.prisma.households.updateMany({
      where: { id, tenant_id: t },
      data: { ...this.toRow(dto), updated_at: new Date() },
    });
    if (count === 0) throw new NotFoundException('Household not found');
    const row = await this.prisma.households.findFirst({
      where: { id, tenant_id: t },
    });
    return this.toDto(row as Row);
  }
}
