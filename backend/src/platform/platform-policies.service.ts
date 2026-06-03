import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformPoliciesService {
  constructor(private prisma: PrismaService) {}

  async getPolicies(tenantId: string) {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });

    if (!org) return [];

    return this.prisma.policy_templates.findMany({
      where: { organization_id: org.id },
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
  ) {
    return this.prisma.policy_templates.create({
      data: {
        organization_id: data.organization_id,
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
    data: Partial<{
      name: string;
      description: string;
      template_data: Record<string, unknown>;
    }>,
  ) {
    const existing = await this.prisma.policy_templates.findUnique({
      where: { id },
    });

    if (!existing) {
      return { error: 'Policy not found' };
    }

    const currentValue =
      (existing.policy_value as Record<string, unknown>) ?? {};

    return this.prisma.policy_templates.update({
      where: { id },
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

  async deletePolicy(id: string) {
    return this.prisma.policy_templates.delete({ where: { id } });
  }
}
