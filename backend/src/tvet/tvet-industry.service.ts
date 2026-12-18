import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  readTvetCursor,
  tvetCursorPage,
  tvetPageLimit,
  TvetPageQuery,
} from './tvet-catalog-pagination.helper';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import {
  optionalPlacementOrganizationWhere,
  TvetOrganizationCaller,
} from './tvet-organization-scope.helper';
import { serializeIndustryPartner } from './tvet-industry-serialize.helper';

@Injectable()
export class TvetIndustryService {
  constructor(private prisma: PrismaService) {}

  // Pass all scalar columns through (so the principal/liaison dashboards get
  // current_attachments, partnership_type, website, rating) and normalize the
  // Decimal rating to a JSON number instead of a Prisma.Decimal string.
  async getPartners(tenantId: string, page?: TvetPageQuery) {
    const limit = tvetPageLimit(page);
    const where: Prisma.industry_partnersWhereInput = {
      tenant_id: tenantId,
      is_active: true,
    };
    const cursor = readTvetCursor(page?.after, 'partners');
    if (cursor) where.AND = [{ OR: [
      { company_name: { gt: cursor.name } },
      { company_name: cursor.name, id: { gt: cursor.id } },
    ] }]; // prettier-ignore
    const partners = await this.prisma.industry_partners.findMany({
      where,
      orderBy: [{ company_name: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const rows = partners.map(serializeIndustryPartner);
    return tvetCursorPage(rows, limit, 'partners', (row) => ({
      name: row.company_name,
      id: row.id,
    }));
  }

  // Liaison dashboard "Placements" tab. Tenant comes from the JWT; the portal
  // table reads placement.students.{first_name,last_name} and
  // placement.industry_partners.company_name, so include those relations.
  async getPlacements(
    tenantId: string,
    status?: string,
    page?: TvetPageQuery,
    caller?: TvetOrganizationCaller,
  ) {
    const limit = tvetPageLimit(page);
    const where: Prisma.attachment_placementsWhereInput = {
      tenant_id: tenantId,
      ...(status ? { status } : {}),
      ...optionalPlacementOrganizationWhere(caller),
    };
    const cursor = readTvetCursor(page?.after, 'placements');
    if (cursor) {
      const startDate = new Date(cursor.startDate);
      where.AND = [{ OR: [
        { start_date: { lt: startDate } },
        { start_date: startDate, id: { lt: cursor.id } },
      ] }]; // prettier-ignore
    }
    const rows = await this.prisma.attachment_placements.findMany({
      where,
      select: {
        id: true,
        status: true,
        start_date: true,
        end_date: true,
        created_at: true,
        students: { select: { id: true, first_name: true, last_name: true } },
        industry_partners: { select: { id: true, company_name: true } },
      },
      orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    return tvetCursorPage(rows, limit, 'placements', (row) => ({
      startDate: row.start_date.toISOString(),
      id: row.id,
    }));
  }

  async getPartnerById(id: string, tenantId: string) {
    const partner = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!partner)
      throw new NotFoundException(`Partner with ID ${id} not found`);
    return serializeIndustryPartner(partner);
  }

  async createPartner(
    tenantId: string,
    data: {
      company_name: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
    },
  ) {
    const partner = await this.prisma.industry_partners.create({
      data: {
        tenant_id: tenantId,
        company_name: data.company_name.trim(),
        industry_sector: data.industry_sector?.trim() || null,
        contact_person: data.contact_person?.trim() || null,
        contact_email: data.contact_email?.trim() || null,
        contact_phone: data.contact_phone?.trim() || null,
        city: data.city?.trim() || null,
        max_attachment_slots: data.max_attachment_slots || 5,
        is_active: true,
      },
    });
    return serializeIndustryPartner(partner);
  }

  async updatePartner(
    id: string,
    tenantId: string,
    data: {
      company_name?: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
      is_active?: boolean;
    },
  ) {
    const existing = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException(`Partner with ID ${id} not found`);
    const updated = await this.prisma.industry_partners.update({
      where: { id: existing.id, tenant_id: tenantId },
      data: {
        ...(data.company_name && { company_name: data.company_name.trim() }),
        ...(data.industry_sector !== undefined && {
          industry_sector: data.industry_sector?.trim() || null,
        }),
        ...(data.contact_person !== undefined && {
          contact_person: data.contact_person?.trim() || null,
        }),
        ...(data.contact_email !== undefined && {
          contact_email: data.contact_email?.trim() || null,
        }),
        ...(data.contact_phone !== undefined && {
          contact_phone: data.contact_phone?.trim() || null,
        }),
        ...(data.city !== undefined && { city: data.city?.trim() || null }),
        ...(data.max_attachment_slots !== undefined && {
          max_attachment_slots: data.max_attachment_slots,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
    });
    return serializeIndustryPartner(updated);
  }

  async deletePartner(id: string, tenantId: string) {
    return deleteParentWithLockedGuard(
      this.prisma,
      'industry_partners',
      id,
      tenantId,
      () => new NotFoundException(`Partner with ID ${id} not found`),
      async (tx) => {
        const placementCount = await tx.attachment_placements.count({
          where: { partner_id: id, tenant_id: tenantId },
        });
        if (placementCount > 0) {
          throw new BadRequestException(
            `Cannot delete partner with ${placementCount} active placements.`,
          );
        }
        await tx.industry_partners.deleteMany({
          where: { id, tenant_id: tenantId },
        });
        return { success: true, message: 'Partner deleted successfully' };
      },
    );
  }
}
