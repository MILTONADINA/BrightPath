import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { sanitizeStoredRichContent } from '../common/rich-content-allowlist.helper';
import {
  CreateCommunicationTemplateDto,
  SetupDefaultTemplatesDto,
} from './dto/comm-templates.dto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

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
    organizationId: string | null,
    dto: SetupDefaultTemplatesDto,
  ) {
    let created = 0;
    for (const template of dto.templates) {
      const didCreate = await withNaturalKeyLock(
        this.prisma,
        'communication-template',
        [tenantId, organizationId ?? 'tenant-wide', template.name],
        async (tx) => {
          const existing = await tx.communication_templates.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: organizationId,
              template_name: template.name,
            },
            select: { id: true },
          });
          if (existing) return false;
          const data: Prisma.communication_templatesUncheckedCreateInput = {
            tenant_id: tenantId,
            organization_id: organizationId,
            template_name: template.name,
            template_type: template.category,
            subject_template: template.subject ?? null,
            body_template: sanitizeStoredRichContent(template.body),
            variables: template.variables,
            default_channels: template.channel,
            requires_approval: false,
            is_active: template.is_active ?? true,
            created_by: userId || null,
          };
          await tx.communication_templates.create({ data });
          return true;
        },
      );
      if (didCreate) created += 1;
    }
    return { created, skipped: dto.templates.length - created };
  }

  /**
   * Creates a single template for the caller's tenant. tenant_id and created_by
   * come from the JWT (never the client). Rejects a duplicate template_name
   * within the tenant so the list keeps stable names.
   */
  async create(
    tenantId: string,
    userId: string,
    organizationId: string | null,
    dto: CreateCommunicationTemplateDto,
  ) {
    return withNaturalKeyLock(
      this.prisma,
      'communication-template',
      [tenantId, organizationId ?? 'tenant-wide', dto.template_name],
      async (tx) => {
        const clash = await tx.communication_templates.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            template_name: dto.template_name,
          },
          select: { id: true },
        });
        if (clash) {
          throw new ConflictException(
            'A template with this name already exists',
          );
        }
        const data: Prisma.communication_templatesUncheckedCreateInput = {
          tenant_id: tenantId,
          organization_id: organizationId,
          template_name: dto.template_name,
          template_type: dto.template_type,
          subject_template: dto.subject_template ?? null,
          body_template: sanitizeStoredRichContent(dto.body_template),
          variables: dto.variables ?? [],
          default_channels: dto.default_channels,
          requires_approval: dto.requires_approval ?? false,
          is_active: dto.is_active ?? true,
          created_by: userId || null,
        };
        return tx.communication_templates.create({ data });
      },
    );
  }
}
