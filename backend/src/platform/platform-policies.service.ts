import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformPoliciesService {
  constructor(private prisma: PrismaService) {}

  /** Resolve the caller's organization from their JWT tenant. All policy
   *  reads AND writes are scoped to this org so a tenant admin can never reach
   *  another organization's policy templates (was an IDOR on update/delete and
   *  a cross-org create via body-supplied organization_id). */
  private async orgIdForTenant(tenantId: string): Promise<string | null> {
    if (!tenantId) return null;
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    return org?.id ?? null;
  }

  async getPolicies(tenantId: string) {
    const orgId = await this.orgIdForTenant(tenantId);
    if (!orgId) return [];

    return this.prisma.policy_templates.findMany({
      where: { organization_id: orgId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createPolicy(
    tenantId: string,
    userId: string,
    data: {
      organization_id?: string;
      template_type: string;
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    },
  ) {
    // Derive the org from the caller's tenant; never trust a body-supplied
    // organization_id (would let an admin create policies in another org).
    const orgId = await this.orgIdForTenant(tenantId);
    if (!orgId) return { error: 'Organization not found for tenant' };

    return this.prisma.policy_templates.create({
      data: {
        organization_id: orgId,
        policy_type: data.template_type,
        policy_key: data.name,
        policy_value: {
          name: data.name,
          description: data.description,
          ...data.template_data,
          created_by: userId,
        },
        is_active: true,
      },
    });
  }

  async updatePolicy(
    id: string,
    tenantId: string,
    data: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
  ) {
    const orgId = await this.orgIdForTenant(tenantId);
    if (!orgId) return { error: 'Policy not found' };

    // Tenant-scope the lookup: a caller may only mutate policies in their org.
    const existing = await this.prisma.policy_templates.findFirst({
      where: { id, organization_id: orgId },
    });
    if (!existing) {
      return { error: 'Policy not found' };
    }

    const currentValue =
      (existing.policy_value as Record<string, unknown>) ?? {};

    return this.prisma.policy_templates.update({
      where: { id: existing.id },
      data: {
        policy_key: data.name ?? existing.policy_key,
        policy_value: {
          ...currentValue,
          name: data.name ?? String((currentValue.name as string) ?? ''),
          description:
            data.description ??
            String((currentValue.description as string) ?? ''),
          ...(data.template_data ?? {}),
        },
        updated_at: new Date(),
      },
    });
  }

  async deletePolicy(id: string, tenantId: string) {
    const orgId = await this.orgIdForTenant(tenantId);
    if (!orgId) return { error: 'Policy not found' };

    // Atomic, org-scoped delete — a foreign id matches 0 rows (no IDOR).
    const res = await this.prisma.policy_templates.deleteMany({
      where: { id, organization_id: orgId },
    });
    if (res.count === 0) return { error: 'Policy not found' };
    return { success: true };
  }
}
