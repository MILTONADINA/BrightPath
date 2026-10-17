import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

@Injectable()
export class PlatformPoliciesService {
  constructor(private prisma: PrismaService) {}

  private requireScope(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
  ): ActorOrganizationScope {
    if (!tenantId || !scope) {
      throw new ForbiddenException('Policy organization scope is unavailable');
    }
    return scope;
  }

  private async assertTarget(
    reader: Pick<PrismaService, 'organizations'>,
    tenantId: string,
    scope: ActorOrganizationScope,
    organizationId: string | null,
  ): Promise<string> {
    assertScopeCoversOrganization(scope, organizationId, 'that policy school');
    const organization = await reader.organizations.findFirst({
      where: { id: organizationId!, tenant_id: tenantId },
      select: { id: true },
    });
    if (!organization) {
      throw new ForbiddenException('Policy organization is unavailable');
    }
    return organization.id;
  }

  async getPolicies(tenantId: string, actorScope?: ActorOrganizationScope) {
    const scope = this.requireScope(tenantId, actorScope);
    return this.prisma.policy_templates.findMany({
      where: {
        organizations: { is: { tenant_id: tenantId } },
        ...(scope.tenantWide
          ? {}
          : { organization_id: { in: scope.organizationIds } }),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createPolicy(
    tenantId: string,
    userId: string,
    data: {
      organization_id: string;
      template_type: string;
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    },
    actorScope?: ActorOrganizationScope,
  ) {
    const scope = this.requireScope(tenantId, actorScope);
    const orgId = await this.assertTarget(
      this.prisma,
      tenantId,
      scope,
      data.organization_id,
    );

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
    actorScope?: ActorOrganizationScope,
  ) {
    const scope = this.requireScope(tenantId, actorScope);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.policy_templates.findFirst({
        where: {
          id,
          organizations: { is: { tenant_id: tenantId } },
        },
      });
      if (!existing) return { error: 'Policy not found' };
      const orgId = await this.assertTarget(
        tx,
        tenantId,
        scope,
        existing.organization_id,
      );
      const currentValue =
        (existing.policy_value as Record<string, unknown>) ?? {};
      return tx.policy_templates.update({
        where: { id: existing.id, organization_id: orgId },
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
    });
  }

  async deletePolicy(
    id: string,
    tenantId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const scope = this.requireScope(tenantId, actorScope);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.policy_templates.findFirst({
        where: { id, organizations: { is: { tenant_id: tenantId } } },
        select: { organization_id: true },
      });
      if (!existing) return { error: 'Policy not found' };
      const orgId = await this.assertTarget(
        tx,
        tenantId,
        scope,
        existing.organization_id,
      );
      const res = await tx.policy_templates.deleteMany({
        where: { id, organization_id: orgId },
      });
      if (res.count === 0) return { error: 'Policy not found' };
      return { success: true };
    });
  }
}
