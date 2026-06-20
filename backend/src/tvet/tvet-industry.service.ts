import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TvetIndustryService {
  constructor(private prisma: PrismaService) {}

  async getPartners(tenantId: string) {
    const partners = await this.prisma.industry_partners.findMany({
      where: { tenant_id: tenantId, is_active: true },
      orderBy: { company_name: 'asc' },
      take: 100,
    });
    return partners.map((p) => ({
      id: p.id,
      company_name: p.company_name,
      industry_sector: p.industry_sector,
      contact_person: p.contact_person,
      contact_email: p.contact_email,
      contact_phone: p.contact_phone,
      city: p.city,
      country: p.country,
      is_active: p.is_active,
      max_attachment_slots: p.max_attachment_slots,
      created_at: p.created_at,
      updated_at: p.updated_at,
    }));
  }

  // Liaison dashboard "Placements" tab. Tenant comes from the JWT; the portal
  // table reads placement.students.{first_name,last_name} and
  // placement.industry_partners.company_name, so include those relations.
  async getPlacements(tenantId: string, status?: string) {
    return this.prisma.attachment_placements.findMany({
      where: {
        tenant_id: tenantId,
        ...(status ? { status } : {}),
      },
      select: {
        id: true,
        status: true,
        start_date: true,
        end_date: true,
        created_at: true,
        students: { select: { id: true, first_name: true, last_name: true } },
        industry_partners: { select: { id: true, company_name: true } },
      },
      orderBy: { start_date: 'desc' },
      take: 100,
    });
  }

  async getPartnerById(id: string, tenantId: string) {
    const partner = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!partner)
      throw new NotFoundException(`Partner with ID ${id} not found`);
    return {
      id: partner.id,
      company_name: partner.company_name,
      industry_sector: partner.industry_sector,
      contact_person: partner.contact_person,
      contact_email: partner.contact_email,
      contact_phone: partner.contact_phone,
      city: partner.city,
      country: partner.country,
      is_active: partner.is_active,
      max_attachment_slots: partner.max_attachment_slots,
      created_at: partner.created_at,
      updated_at: partner.updated_at,
    };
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
    return {
      id: partner.id,
      company_name: partner.company_name,
      industry_sector: partner.industry_sector,
      contact_person: partner.contact_person,
      contact_email: partner.contact_email,
      contact_phone: partner.contact_phone,
      city: partner.city,
      country: partner.country,
      is_active: partner.is_active,
      max_attachment_slots: partner.max_attachment_slots,
      created_at: partner.created_at,
      updated_at: partner.updated_at,
    };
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
      where: { id },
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
    return {
      id: updated.id,
      company_name: updated.company_name,
      industry_sector: updated.industry_sector,
      contact_person: updated.contact_person,
      contact_email: updated.contact_email,
      contact_phone: updated.contact_phone,
      city: updated.city,
      country: updated.country,
      is_active: updated.is_active,
      max_attachment_slots: updated.max_attachment_slots,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }

  async deletePartner(id: string, tenantId: string) {
    const existing = await this.prisma.industry_partners.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException(`Partner with ID ${id} not found`);
    const placementCount = await this.prisma.attachment_placements.count({
      where: { partner_id: id },
    });
    if (placementCount > 0)
      throw new BadRequestException(
        `Cannot delete partner with ${placementCount} active placements.`,
      );
    await this.prisma.industry_partners.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { success: true, message: 'Partner deleted successfully' };
  }
}
