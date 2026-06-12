import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCommunicationTemplateDto,
  SetupDefaultTemplatesDto,
} from './dto/comm-templates.dto';

/**
 * Seeds default communication templates during onboarding. Idempotent: a
 * template whose template_name already exists for the tenant is skipped, so
 * re-running setup never duplicates. Tenant-scoped on top of RLS.
 */
@Injectable()
export class CommunicationTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async setupDefaults(
    tenantId: string,
    userId: string,
    dto: SetupDefaultTemplatesDto,
  ) {
    const existing = await this.prisma.communication_templates.findMany({
      where: { tenant_id: tenantId },
      select: { template_name: true },
      take: 500,
    });
    const taken = new Set(existing.map((t) => t.template_name));

    const toCreate = dto.templates.filter((t) => !taken.has(t.name));
    for (const t of toCreate) {
      const data: Prisma.communication_templatesUncheckedCreateInput = {
        tenant_id: tenantId,
        template_name: t.name,
        template_type: t.category,
        subject_template: t.subject ?? null,
        body_template: t.body,
        variables: t.variables,
        default_channels: t.channel,
        requires_approval: false,
        is_active: t.is_active ?? true,
        created_by: userId || null,
      };
      await this.prisma.communication_templates.create({ data });
    }

    return {
      created: toCreate.length,
      skipped: dto.templates.length - toCreate.length,
    };
  }

  /**
   * Creates a single template for the caller's tenant. tenant_id and created_by
   * come from the JWT (never the client). Rejects a duplicate template_name
   * within the tenant so the list keeps stable names.
   */
  async create(
    tenantId: string,
    userId: string,
    dto: CreateCommunicationTemplateDto,
  ) {
    const clash = await this.prisma.communication_templates.findFirst({
      where: { tenant_id: tenantId, template_name: dto.template_name },
      select: { id: true },
    });
    if (clash) {
      throw new ConflictException('A template with this name already exists');
    }

    const data: Prisma.communication_templatesUncheckedCreateInput = {
      tenant_id: tenantId,
      template_name: dto.template_name,
      template_type: dto.template_type,
      subject_template: dto.subject_template ?? null,
      body_template: dto.body_template,
      variables: dto.variables ?? [],
      default_channels: dto.default_channels,
      requires_approval: dto.requires_approval ?? false,
      is_active: dto.is_active ?? true,
      created_by: userId || null,
    };
    return this.prisma.communication_templates.create({ data });
  }
}
