import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSecurityRoundDto, RoundQueryDto } from './dto/security-ops.dto';
import {
  resolveTenantTimezone,
  tenantDayStartUtc,
} from '../common/tenant-timezone.util';
import {
  assertRoundOwnership,
  buildRoundUpdateData,
} from './security-round-ownership.guard';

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

  async create(data: CreateSecurityRoundDto, userId: string, roles?: string[]) {
    const tenantId = await this.getUserTenant(userId);

    const payload = {
      checkpoint: data.checkpoint,
      status: data.status ?? 'clear',
      notes: data.notes ?? null,
      officer_id: userId,
    };

    // Idempotent offline replay: upsert on the client-supplied id, scoped to
    // the tenant on update so a guessed id can't overwrite another tenant.
    // R78: the tenant scope alone is NOT enough — every officer can read
    // every round id from GET /rounds, so per-record ownership is enforced
    // here exactly as the offline sync runner already enforces it, and the
    // update writes ONLY the supplied fields (never officer_id) so a replay
    // cannot re-own a patrol or blank an 'issue' round's evidence.
    const existing = await this.prisma.security_rounds.findFirst({
      where: { id: data.id, tenant_id: tenantId },
      select: { id: true, officer_id: true },
    });
    if (existing) {
      assertRoundOwnership(existing, userId, roles);
      return this.prisma.security_rounds.update({
        where: { id: existing.id },
        data: { ...buildRoundUpdateData(data), updated_at: new Date() },
      });
    }
    try {
      return await this.prisma.security_rounds.create({
        data: { id: data.id, tenant_id: tenantId, ...payload },
      });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        const winner = await this.prisma.security_rounds.findFirst({
          where: { id: data.id, tenant_id: tenantId, officer_id: userId },
        });
        if (winner) return winner;
      }
      throw error;
    }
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
