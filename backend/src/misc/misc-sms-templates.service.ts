import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateSmsTemplateDto,
  UpdateSmsTemplateDto,
} from './dto/misc-templates.dto';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';

/**
 * SMS templates (sms_templates). The model lacks variables/created_by/deleted_at,
 * so variables are surfaced as [] and delete flips is_active=false. Tenant from
 * caller's profile.
 */
@Injectable()
export class MiscSmsTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private present(row: {
    id: string;
    tenant_id: string;
    name: string;
    category: string | null;
    content: string;
    is_active: boolean | null;
    created_at: Date | null;
    updated_at: Date | null;
  }) {
    return {
      id: row.id,
      tenant_id: row.tenant_id,
      name: row.name,
      category: row.category ?? '',
      content: row.content,
      variables: [] as string[],
      is_active: row.is_active ?? true,
      created_at: row.created_at?.toISOString() ?? new Date().toISOString(),
      updated_at: row.updated_at?.toISOString() ?? new Date().toISOString(),
    };
  }

  async list(userId: string, category?: string) {
    const tenantId = await this.resolveTenant(userId);
    const rows = await this.prisma.sms_templates.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(category ? { category } : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return rows.map((r) => this.present(r));
  }

  async create(userId: string, dto: CreateSmsTemplateDto) {
    const tenantId = await this.resolveTenant(userId);
    const row = await this.prisma.sms_templates.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        category: dto.category ?? null,
        content: sanitizeStoredRichContent(dto.content), // feature-09 FR-025
        is_active: dto.is_active ?? true,
      },
    });
    return this.present(row);
  }

  async update(userId: string, id: string, dto: UpdateSmsTemplateDto) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.sms_templates.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('SMS template not found');
    }
    const row = await this.prisma.sms_templates.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.content !== undefined
          ? { content: sanitizeStoredRichContent(dto.content) }
          : {}),
        ...(dto.is_active !== undefined ? { is_active: dto.is_active } : {}),
        updated_at: new Date(),
      },
    });
    return this.present(row);
  }

  async remove(userId: string, id: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.sms_templates.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('SMS template not found');
    }
    await this.prisma.sms_templates.update({
      where: { id, tenant_id: tenantId },
      data: { is_active: false, updated_at: new Date() },
    });
    return { success: true };
  }
}
