import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Historical per-tenant usage time-series for the owner billing view. Reads the
 * tenant_usage_snapshots table (one row per snapshot_date) and returns the 6
 * most-recent snapshots for the caller's tenant. tenant_id is from the JWT.
 */
@Injectable()
export class BillingUsageHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async history(userId: string) {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!u?.tenant_id) {
      throw new ForbiddenException('User not associated with a tenant');
    }

    return this.prisma.tenant_usage_snapshots.findMany({
      where: { tenant_id: u.tenant_id },
      orderBy: { snapshot_date: 'desc' },
      take: 6,
    });
  }
}
