import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TenantOnboardingQueryDto } from './dto/tenant-onboarding-query.dto';

const STALLED_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  created_at: string;
  completed_steps: string[];
  total_steps: number;
  completion_percent: number;
  status: 'complete' | 'in_progress' | 'stalled';
  last_activity_at: string;
}

export interface TenantOnboardingPage {
  items: TenantOnboarding[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export async function loadTenantOnboardingPage(
  prisma: PrismaService,
  query: TenantOnboardingQueryDto = new TenantOnboardingQueryDto(),
  now = new Date(),
): Promise<TenantOnboardingPage> {
  const limit = query.limit ?? 50;
  let where: Prisma.tenantsWhereInput | undefined;

  if (query.cursor) {
    const cursor = await prisma.tenants.findUnique({
      where: { id: query.cursor },
      select: { id: true, created_at: true },
    });
    if (!cursor) throw new BadRequestException('Invalid onboarding cursor');
    where = {
      OR: [
        { created_at: { lt: cursor.created_at } },
        { created_at: cursor.created_at, id: { lt: cursor.id } },
      ],
    };
  }

  const [rows, total] = await Promise.all([
    prisma.tenants.findMany({
      where,
      select: {
        id: true,
        name: true,
        created_at: true,
        onboarding_state: {
          where: { persona: 'school_admin' },
          orderBy: { last_updated_at: 'desc' },
          take: 1,
          select: {
            completed_steps: true,
            total_steps: true,
            completed_at: true,
            last_updated_at: true,
            started_at: true,
          },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    }),
    prisma.tenants.count(),
  ]);

  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);
  const items = pageRows.map((tenant) => {
    const state = tenant.onboarding_state[0];
    const totalSteps = Math.max(1, state?.total_steps ?? 11);
    const completedSteps = [...new Set(state?.completed_steps ?? [])];
    const complete = Boolean(state?.completed_at);
    const completionPercent = complete
      ? 100
      : Math.min(99, Math.floor((completedSteps.length / totalSteps) * 100));
    const activity =
      state?.completed_at ??
      state?.last_updated_at ??
      state?.started_at ??
      tenant.created_at;
    const status = complete
      ? 'complete'
      : now.getTime() - activity.getTime() >= STALLED_AFTER_MS
        ? 'stalled'
        : 'in_progress';

    return {
      tenant_id: tenant.id,
      tenant_name: tenant.name,
      created_at: tenant.created_at.toISOString(),
      completed_steps: completedSteps,
      total_steps: totalSteps,
      completion_percent: completionPercent,
      status,
      last_activity_at: activity.toISOString(),
    } satisfies TenantOnboarding;
  });

  return {
    items,
    total,
    hasMore,
    nextCursor: hasMore ? (items.at(-1)?.tenant_id ?? null) : null,
  };
}
