import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSecurityRoundDto, RoundQueryDto } from './dto/security-ops.dto';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';

/**
 * Patrol rounds service — the security officer's checkpoint log.
 *
 * tenant_id and officer_id are ALWAYS resolved from the JWT (profiles), never
 * trusted from the body. Creates are idempotent on a client-supplied id so an
 * offline submission replays without duplicating.
 */
@Injectable()
export class SecurityRoundsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getUserTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }
    return user.tenant_id;
  }

  async create(data: CreateSecurityRoundDto, userId: string) {
    const tenantId = await this.getUserTenant(userId);

    const payload = {
      checkpoint: data.checkpoint,
      status: data.status ?? 'clear',
      notes: data.notes ?? null,
      officer_id: userId,
    };

    if (data.id) {
      // Idempotent offline replay: upsert on the client-supplied id, scoped to
      // the tenant on update so a guessed id can't overwrite another tenant.
      const existing = await this.prisma.security_rounds.findFirst({
        where: { id: data.id, tenant_id: tenantId },
        select: { id: true },
      });
      if (existing) {
        return this.prisma.security_rounds.update({
          where: { id: data.id },
          data: { ...payload, updated_at: new Date() },
        });
      }
      return this.prisma.security_rounds.create({
        data: { id: data.id, tenant_id: tenantId, ...payload },
      });
    }

    return this.prisma.security_rounds.create({
      data: { tenant_id: tenantId, ...payload },
    });
  }

  async list(userId: string, query: RoundQueryDto) {
    const tenantId = await this.getUserTenant(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const where = { tenant_id: tenantId };
    const [data, total] = await Promise.all([
      this.prisma.security_rounds.findMany({
        where,
        orderBy: [{ round_time: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.security_rounds.count({ where }),
    ]);
    return { data, meta: { total, page, limit } };
  }

  async today(userId: string) {
    const tenantId = await this.getUserTenant(userId);
    // R75: round_time is Timestamptz; bound "today" at the tenant-local day
    // start (server is UTC on Vercel), so an EAT tenant near midnight doesn't
    // see the previous day's rounds off by one.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const start = tenantDayStartUtc(tz);
    return this.prisma.security_rounds.findMany({
      where: { tenant_id: tenantId, round_time: { gte: start } },
      orderBy: { round_time: 'desc' },
      take: 200,
    });
  }
}
