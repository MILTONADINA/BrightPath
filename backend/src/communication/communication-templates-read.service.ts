import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  organizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  CommunicationPageQuery,
  listCommunicationTemplatePage,
} from './communication-list-pagination.helper';

export interface CommunicationTemplateResponse {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  template_name: string;
  template_type: string;
  subject_template: string | null;
  body_template: string;
  variables: Record<string, string> | null;
  default_channels: string[];
  requires_approval: boolean;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Read side for communication templates. Resolves the caller's tenant from the
 * JWT tenant snapshot and returns templates scoped to that tenant in the shape
 * the portal expects. The optional snapshot argument is supplied by the
 * controller from the already-verified request; falling back to a mutable
 * profile lookup is retained only for direct legacy service callers.
 */
@Injectable()
export class CommunicationTemplatesReadService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not found or no tenant assigned');
    }
    return profile.tenant_id;
  }

  async list(
    userId: string,
    query: CommunicationPageQuery = {},
    tenantSnapshot?: string,
    organizationScope?: ActorOrganizationScope,
  ) {
    const tenantId = tenantSnapshot || (await this.resolveTenant(userId));
    if (!tenantId) throw new ForbiddenException('Missing tenant context');
    if (!organizationScope) {
      throw new ForbiddenException('Communication template scope is required');
    }
    const page = await listCommunicationTemplatePage(
      this.prisma,
      tenantId,
      query,
      organizationScope.tenantWide
        ? undefined
        : organizationRecordScopeWhere(organizationScope),
    );
    return { ...page, data: page.data.map((row) => this.toResponse(row)) };
  }

  private toResponse(
    row: Record<string, unknown>,
  ): CommunicationTemplateResponse {
    const channels = row['default_channels'];
    return {
      id: row['id'] as string,
      tenant_id: row['tenant_id'] as string,
      organization_id: (row['organization_id'] as string) ?? null,
      template_name: row['template_name'] as string,
      template_type: row['template_type'] as string,
      subject_template: (row['subject_template'] as string) ?? null,
      body_template: row['body_template'] as string,
      variables: (row['variables'] as Record<string, string> | null) ?? null,
      default_channels: Array.isArray(channels) ? (channels as string[]) : [],
      requires_approval: (row['requires_approval'] as boolean) ?? false,
      is_active: (row['is_active'] as boolean) ?? true,
      created_by: (row['created_by'] as string) ?? null,
      created_at: this.toIso(row['created_at']),
      updated_at: this.toIso(row['updated_at']),
    };
  }

  private toIso(value: unknown): string {
    return value instanceof Date
      ? value.toISOString()
      : ((value as string) ?? new Date(0).toISOString());
  }
}
